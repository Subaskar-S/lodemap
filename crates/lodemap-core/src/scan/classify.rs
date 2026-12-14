//! Authority classification (ADR 0003) and well-known program ids.

use super::decode::{MULTISIG_LEN, decode_multisig};
use super::error::ScanError;
use crate::model::{Address, ControlStructure, Evidence, MultisigMember, Slot};
use crate::rpc::{Account, RpcClient};
use solana_pubkey::Pubkey;
use std::collections::HashMap;

/// System Program.
pub const SYSTEM_PROGRAM: &str = "11111111111111111111111111111111";
/// SPL Token program.
pub const TOKEN_PROGRAM: &str = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
/// Token-2022 program.
pub const TOKEN_2022_PROGRAM: &str = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
/// Stake program.
pub const STAKE_PROGRAM: &str = "Stake11111111111111111111111111111111111111";
/// BPF Loader Upgradeable (loader v3).
pub const BPF_LOADER_UPGRADEABLE: &str = "BPFLoaderUpgradeab1e11111111111111111111111";

/// True if `address` is the program written as `text`.
pub(super) fn is_program(address: &Address, text: &str) -> bool {
    text.parse::<Address>().is_ok_and(|known| &known == address)
}

/// True if the address is a valid Ed25519 curve point, so a private key can exist for it.
#[must_use]
pub fn is_on_curve(address: &Address) -> bool {
    Pubkey::new_from_array(*address.as_bytes()).is_on_curve()
}

/// Classifies a key by the curve check alone: on-curve is a direct key, off-curve a PDA.
pub(super) fn by_curve(address: &Address) -> ControlStructure {
    if is_on_curve(address) {
        ControlStructure::DirectKey
    } else {
        ControlStructure::Pda { unresolved: true }
    }
}

/// Classifies an authority from its on-chain account (ADR 0003). `None` means the account
/// does not exist. Returns the control structure and a note describing the basis.
pub(super) fn classify_account(
    key: &Address,
    account: Option<&Account>,
) -> (ControlStructure, String) {
    let Some(account) = account else {
        let note = if is_on_curve(key) {
            "account does not exist; address is on the Ed25519 curve"
        } else {
            "account does not exist; address is off the Ed25519 curve"
        };
        return (by_curve(key), note.to_owned());
    };
    if account.executable {
        return (ControlStructure::Program, "account is executable".to_owned());
    }
    if is_program(&account.owner, SYSTEM_PROGRAM) && account.data.is_empty() {
        let curve = if is_on_curve(key) { "on" } else { "off" };
        return (
            by_curve(key),
            format!("system-owned account with no data; address is {curve} the Ed25519 curve"),
        );
    }
    let token_owned =
        is_program(&account.owner, TOKEN_PROGRAM) || is_program(&account.owner, TOKEN_2022_PROGRAM);
    if token_owned
        && account.data.len() == MULTISIG_LEN
        && let Ok(multisig) = decode_multisig(&account.data)
    {
        let members = multisig
            .signers
            .iter()
            .map(|signer| MultisigMember { key: *signer, class: by_curve(signer).class() })
            .collect();
        let note = format!(
            "token multisig, {} of {} signers; signer classes use the curve check only",
            multisig.threshold,
            multisig.signers.len()
        );
        return (ControlStructure::SplMultisig { threshold: multisig.threshold, members }, note);
    }
    (
        ControlStructure::Unknown {
            reason: format!(
                "owned by {}, {} bytes of data, layout not recognised",
                account.owner,
                account.data.len()
            ),
        },
        "account layout is not recognised".to_owned(),
    )
}

/// Classifies authority accounts, reading each address from the network at most once.
pub(super) struct Classifier<'a, R> {
    rpc: &'a R,
    cache: HashMap<Address, (ControlStructure, Evidence)>,
}

impl<'a, R: RpcClient> Classifier<'a, R> {
    pub(super) fn new(rpc: &'a R) -> Self {
        Self { rpc, cache: HashMap::new() }
    }

    /// Classifies `key` and returns the evidence of the lookup.
    pub(super) async fn classify(
        &mut self,
        key: &Address,
    ) -> Result<(ControlStructure, Evidence), ScanError> {
        if let Some(hit) = self.cache.get(key) {
            return Ok(hit.clone());
        }
        let response = self.rpc.get_account(key, None).await?;
        let (control, note) = classify_account(key, response.value.as_ref());
        let evidence = evidence("getAccountInfo", *key, response.slot, note);
        self.cache.insert(*key, (control.clone(), evidence.clone()));
        Ok((control, evidence))
    }
}

/// Builds an evidence entry.
pub(super) fn evidence(
    rpc_method: &str,
    account: Address,
    slot: Slot,
    note: impl Into<String>,
) -> Evidence {
    Evidence { rpc_method: rpc_method.to_owned(), account, slot, note: note.into() }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn program_constants_parse_as_addresses() {
        for text in [
            SYSTEM_PROGRAM,
            TOKEN_PROGRAM,
            TOKEN_2022_PROGRAM,
            STAKE_PROGRAM,
            BPF_LOADER_UPGRADEABLE,
        ] {
            assert!(text.parse::<Address>().is_ok(), "{text}");
        }
    }

    #[test]
    fn is_program_matches_only_the_named_program() {
        let token: Address = TOKEN_PROGRAM.parse().unwrap();
        assert!(is_program(&token, TOKEN_PROGRAM));
        assert!(!is_program(&token, TOKEN_2022_PROGRAM));
        assert!(!is_program(&token, "not an address"));
    }
}
