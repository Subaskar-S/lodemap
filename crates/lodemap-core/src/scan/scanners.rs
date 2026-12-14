//! Scanners: turn a resolved target into authorities with evidence.
//!
//! Scanners only read. They never accept keys and never send transactions.

use super::classify::{
    BPF_LOADER_UPGRADEABLE, Classifier, TOKEN_2022_PROGRAM, TOKEN_PROGRAM, by_curve,
    classify_account, evidence, is_program,
};
use super::decode::{
    PROGRAMDATA_HEADER_LEN, decode_mint, decode_multisig, decode_program,
    decode_programdata_header, decode_stake, decode_token_account,
};
use super::error::ScanError;
use super::resolve::Resolved;
use crate::model::{
    Address, Authority, AuthorityRole, ControlStructure, Evidence, Lamports, RawAmount, Slot,
    TokenAmount, ValueExposure,
};
use crate::rpc::{DataSlice, RpcClient};
use std::collections::BTreeMap;

/// What a scanner found for one target.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Scanned {
    /// Authorities, in a fixed order.
    pub authorities: Vec<Authority>,
    /// Value held, for wallets and stake accounts.
    pub value: Option<ValueExposure>,
    /// Statements about what this scan could not see.
    pub limitations: Vec<String>,
    /// `ProgramData` account of an upgradeable program, for the signature-dependency scan.
    pub program_data: Option<Address>,
}

fn decode_error(address: &Address, source: super::DecodeError) -> ScanError {
    ScanError::Decode { address: *address, source }
}

async fn authority<R: RpcClient>(
    classifier: &mut Classifier<'_, R>,
    role: AuthorityRole,
    key: &Address,
    from: Evidence,
) -> Result<Authority, ScanError> {
    let (control, lookup) = classifier.classify(key).await?;
    Ok(Authority { role, key: Some(*key), control, evidence: vec![from, lookup] })
}

fn none_set(role: AuthorityRole, from: Evidence) -> Authority {
    Authority { role, key: None, control: ControlStructure::Immutable, evidence: vec![from] }
}

/// Upgradeable program: reads the `ProgramData` header and reports the upgrade authority.
pub(super) async fn scan_program<R: RpcClient>(
    rpc: &R,
    address: &Address,
    resolved: &Resolved,
) -> Result<Scanned, ScanError> {
    let programdata =
        decode_program(&resolved.account.data).map_err(|e| decode_error(address, e))?;
    let response = rpc
        .get_account(&programdata, Some(DataSlice { offset: 0, length: PROGRAMDATA_HEADER_LEN }))
        .await?;
    let account = response.value.ok_or_else(|| ScanError::Unexpected {
        address: programdata,
        context: "reading the program's ProgramData account",
        reason: "account does not exist".to_owned(),
    })?;
    if !is_program(&account.owner, BPF_LOADER_UPGRADEABLE) {
        return Err(ScanError::Unexpected {
            address: programdata,
            context: "reading the program's ProgramData account",
            reason: format!("owned by {}, not the upgradeable loader", account.owner),
        });
    }
    let header =
        decode_programdata_header(&account.data).map_err(|e| decode_error(&programdata, e))?;
    let from = evidence(
        "getAccountInfo",
        programdata,
        response.slot,
        "ProgramData header: upgrade authority field",
    );
    let mut classifier = Classifier::new(rpc);
    let found = match header.upgrade_authority {
        Some(key) => {
            authority(&mut classifier, AuthorityRole::UpgradeAuthority, &key, from).await?
        }
        None => none_set(AuthorityRole::UpgradeAuthority, from),
    };
    Ok(Scanned { authorities: vec![found], program_data: Some(programdata), ..Scanned::default() })
}

/// Token or Token-2022 mint: mint, freeze and extension authorities.
pub(super) async fn scan_mint<R: RpcClient>(
    rpc: &R,
    address: &Address,
    resolved: &Resolved,
) -> Result<Scanned, ScanError> {
    let mint = decode_mint(&resolved.account.data).map_err(|e| decode_error(address, e))?;
    let from = |note: &str| evidence("getAccountInfo", *address, resolved.slot, note);
    let mut classifier = Classifier::new(rpc);
    let mut scanned = Scanned::default();
    for (role, key, note) in [
        (AuthorityRole::MintAuthority, mint.mint_authority, "mint account: mint authority field"),
        (
            AuthorityRole::FreezeAuthority,
            mint.freeze_authority,
            "mint account: freeze authority field",
        ),
    ] {
        scanned.authorities.push(match key {
            Some(key) => authority(&mut classifier, role, &key, from(note)).await?,
            None => none_set(role, from(note)),
        });
    }
    for extension in &mint.extension_authorities {
        let Some(key) = extension.authority else { continue };
        let note = format!("Token-2022 extension {}: {}", extension.extension, extension.role);
        scanned.authorities.push(
            authority(&mut classifier, AuthorityRole::ExtensionAuthority, &key, from(&note))
                .await?,
        );
    }
    for kind in &mint.unrecognised_extensions {
        scanned.limitations.push(format!(
            "Token-2022 extension type {kind} is present; its authorities are not read."
        ));
    }
    Ok(scanned)
}

/// Stake account: staker and withdrawer.
pub(super) async fn scan_stake<R: RpcClient>(
    rpc: &R,
    address: &Address,
    resolved: &Resolved,
) -> Result<Scanned, ScanError> {
    let stake = decode_stake(&resolved.account.data).map_err(|e| decode_error(address, e))?;
    let from = |note: &str| evidence("getAccountInfo", *address, resolved.slot, note);
    let mut classifier = Classifier::new(rpc);
    let staker = authority(
        &mut classifier,
        AuthorityRole::Staker,
        &stake.staker,
        from("stake account: staker"),
    )
    .await?;
    let withdrawer = authority(
        &mut classifier,
        AuthorityRole::Withdrawer,
        &stake.withdrawer,
        from("stake account: withdrawer"),
    )
    .await?;
    let mut limitations = vec!["Stake lockup custodians are not reported.".to_owned()];
    if !stake.delegated {
        limitations.push("The stake account is initialised but not delegated.".to_owned());
    }
    Ok(Scanned {
        authorities: vec![staker, withdrawer],
        value: Some(ValueExposure {
            lamports: Some(Lamports(resolved.account.lamports)),
            tokens: Vec::new(),
        }),
        limitations,
        program_data: None,
    })
}

/// SPL Token multisig scanned directly: one authority per signer.
pub(super) fn scan_multisig(address: &Address, resolved: &Resolved) -> Result<Scanned, ScanError> {
    let multisig = decode_multisig(&resolved.account.data).map_err(|e| decode_error(address, e))?;
    let count = multisig.signers.len();
    let authorities = multisig
        .signers
        .iter()
        .enumerate()
        .map(|(index, signer)| Authority {
            role: AuthorityRole::MultisigSigner,
            key: Some(*signer),
            control: by_curve(signer),
            evidence: vec![evidence(
                "getAccountInfo",
                *address,
                resolved.slot,
                format!(
                    "token multisig {} of {}: signer {} of {count}",
                    multisig.threshold,
                    count,
                    index.saturating_add(1)
                ),
            )],
        })
        .collect();
    Ok(Scanned {
        authorities,
        value: None,
        limitations: vec![
            "Signer classification uses the curve check only; signer accounts were not read."
                .to_owned(),
        ],
        program_data: None,
    })
}

/// System wallet: the wallet key, its SOL balance and its token holdings.
pub(super) async fn scan_wallet<R: RpcClient>(
    rpc: &R,
    address: &Address,
    resolved: &Resolved,
) -> Result<Scanned, ScanError> {
    let (control, note) = classify_account(address, Some(&resolved.account));
    let mut evidences = vec![evidence("getAccountInfo", *address, resolved.slot, note)];
    let mut totals: BTreeMap<Address, u64> = BTreeMap::new();
    let mut accounts_read = 0usize;
    for program in [TOKEN_PROGRAM, TOKEN_2022_PROGRAM] {
        let program_address: Address = program.parse().map_err(|_| ScanError::Unexpected {
            address: *address,
            context: "building a token program address",
            reason: "constant does not parse".to_owned(),
        })?;
        let response = rpc.get_token_accounts_by_owner(address, &program_address).await?;
        evidences.push(evidence(
            "getTokenAccountsByOwner",
            *address,
            Slot(response.slot.0),
            format!("{} accounts of program {program}", response.value.len()),
        ));
        for token in &response.value {
            let balance = decode_token_account(&token.account.data)
                .map_err(|e| decode_error(&token.address, e))?;
            accounts_read = accounts_read.saturating_add(1);
            if balance.amount == 0 {
                continue;
            }
            let total = totals.entry(balance.mint).or_insert(0);
            *total = total
                .checked_add(balance.amount)
                .ok_or(ScanError::AmountOverflow { mint: balance.mint })?;
        }
    }
    let tokens = totals
        .into_iter()
        .map(|(mint, amount)| TokenAmount { mint, raw_amount: RawAmount(amount), decimals: None })
        .collect();
    Ok(Scanned {
        authorities: vec![Authority {
            role: AuthorityRole::WalletKey,
            key: Some(*address),
            control,
            evidence: evidences,
        }],
        value: Some(ValueExposure { lamports: Some(Lamports(resolved.account.lamports)), tokens }),
        limitations: vec![
            format!(
                "{accounts_read} token accounts were read; accounts with a zero balance are omitted."
            ),
            "Token decimals were not read; token amounts are raw units.".to_owned(),
            "USD value is unavailable: no price source is used.".to_owned(),
        ],
        program_data: None,
    })
}
