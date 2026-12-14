//! Target resolver (R1): works out what kind of account an address is.

use super::classify::{
    BPF_LOADER_UPGRADEABLE, STAKE_PROGRAM, SYSTEM_PROGRAM, TOKEN_2022_PROGRAM, TOKEN_PROGRAM,
    is_program,
};
use super::decode::{MINT_LEN, MULTISIG_LEN, STAKE_LEN, decode_mint, decode_program, decode_stake};
use super::error::ScanError;
use crate::model::{Address, Cluster, Slot, TargetKind};
use crate::rpc::{Account, RpcClient};

/// An address together with the account found there.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Resolved {
    /// Kind of account.
    pub kind: TargetKind,
    /// Why the kind is `Unknown`, when it is.
    pub unknown_reason: Option<String>,
    /// The account.
    pub account: Account,
    /// Slot of the response.
    pub slot: Slot,
}

/// Reads `address` and classifies it.
///
/// # Errors
///
/// Returns [`ScanError::NotFound`] if the account does not exist, or [`ScanError::Rpc`]
/// if the lookup fails.
pub async fn resolve_target<R: RpcClient>(
    rpc: &R,
    address: &Address,
    cluster: &Cluster,
) -> Result<Resolved, ScanError> {
    let response = rpc.get_account(address, None).await?;
    let account = response
        .value
        .ok_or(ScanError::NotFound { cluster: cluster.as_str(), address: *address })?;
    let (kind, unknown_reason) = kind_of(&account);
    Ok(Resolved { kind, unknown_reason, account, slot: response.slot })
}

fn kind_of(account: &Account) -> (TargetKind, Option<String>) {
    let owner = &account.owner;
    let data = &account.data;
    if is_program(owner, BPF_LOADER_UPGRADEABLE)
        && account.executable
        && decode_program(data).is_ok()
    {
        return (TargetKind::UpgradeableProgram, None);
    }
    let token_owned = is_program(owner, TOKEN_PROGRAM) || is_program(owner, TOKEN_2022_PROGRAM);
    if token_owned && data.len() == MULTISIG_LEN {
        return (TargetKind::Multisig, None);
    }
    if token_owned && data.len() >= MINT_LEN && data.len() != 165 && decode_mint(data).is_ok() {
        return (TargetKind::TokenMint, None);
    }
    if is_program(owner, STAKE_PROGRAM) && data.len() == STAKE_LEN && decode_stake(data).is_ok() {
        return (TargetKind::StakeAccount, None);
    }
    if is_program(owner, SYSTEM_PROGRAM) && data.is_empty() {
        return (TargetKind::SystemWallet, None);
    }
    (
        TargetKind::Unknown,
        Some(format!(
            "owned by {owner}, {} bytes of data, executable {}; this layout is not supported",
            data.len(),
            account.executable
        )),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn account(owner: &str, executable: bool, data: Vec<u8>) -> Account {
        Account { lamports: 1, owner: owner.parse().unwrap(), executable, data }
    }

    #[test]
    fn empty_system_account_is_a_wallet() {
        assert_eq!(kind_of(&account(SYSTEM_PROGRAM, false, vec![])).0, TargetKind::SystemWallet);
    }

    #[test]
    fn system_account_with_data_is_unknown() {
        let (kind, reason) = kind_of(&account(SYSTEM_PROGRAM, false, vec![0; 80]));
        assert_eq!(kind, TargetKind::Unknown);
        assert!(reason.unwrap().contains("80 bytes"));
    }

    #[test]
    fn token_account_is_unknown_not_a_mint() {
        let (kind, _) = kind_of(&account(TOKEN_PROGRAM, false, vec![1; 165]));
        assert_eq!(kind, TargetKind::Unknown);
    }

    #[test]
    fn garbage_with_known_owner_is_unknown() {
        for owner in [TOKEN_PROGRAM, TOKEN_2022_PROGRAM, STAKE_PROGRAM, BPF_LOADER_UPGRADEABLE] {
            let (kind, reason) = kind_of(&account(owner, true, vec![0xff; 40]));
            assert_eq!(kind, TargetKind::Unknown, "{owner}");
            assert!(reason.is_some());
        }
    }
}
