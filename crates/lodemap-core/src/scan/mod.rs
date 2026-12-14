//! Scanners: find the authorities that control a Solana target.
//!
//! [`scan`] resolves an address to a [`TargetKind`] and runs
//! the matching scanner. Every authority carries the RPC method, account and slot that
//! support it. Classification follows ADR 0003 and never treats a PDA as safe.

mod classify;
mod decode;
mod error;
mod resolve;
mod scanners;
mod sigdep;

pub use classify::{
    BPF_LOADER_UPGRADEABLE, STAKE_PROGRAM, SYSTEM_PROGRAM, TOKEN_2022_PROGRAM, TOKEN_PROGRAM,
    is_on_curve,
};
pub use decode::{
    DecodeError, ExtensionAuthority, MINT_LEN, MULTISIG_LEN, Mint, Multisig,
    PROGRAMDATA_HEADER_LEN, ProgramDataHeader, STAKE_LEN, StakeAuthorities, TOKEN_ACCOUNT_LEN,
    TokenBalance, decode_mint, decode_multisig, decode_program, decode_programdata_header,
    decode_stake, decode_token_account,
};
pub use error::ScanError;
pub use resolve::{Resolved, resolve_target};
pub use scanners::Scanned;
pub use sigdep::{
    ED25519_PROGRAM, INSTRUCTIONS_SYSVAR, MAX_SAMPLE, SignatureScanOptions, count_references,
    scan_signature_dependencies,
};

use crate::model::{Address, Cluster, SignatureDependency, Slot, Target, TargetKind};
use crate::rpc::RpcClient;

/// Result of scanning one target.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ScanResult {
    /// What was scanned.
    pub target: Target,
    /// Slot of the response that identified the target.
    pub slot: Slot,
    /// Authorities, value and limitations found.
    pub scanned: Scanned,
    /// Signature-dependency results. Empty until [`scan_signature_dependencies`] runs.
    pub dependencies: Vec<SignatureDependency>,
}

/// Statement added to every scan.
pub const CLASSIFICATION_BASIS: &str = "Authority classification uses the account owner, the account layout and the Ed25519 curve check only.";

/// Resolves `address` and runs the matching scanner.
///
/// # Errors
///
/// Returns [`ScanError`] if the account is missing, an RPC call fails, or account data
/// does not match its expected layout.
pub async fn scan<R: RpcClient>(
    rpc: &R,
    address: &Address,
    cluster: Cluster,
) -> Result<ScanResult, ScanError> {
    let resolved = resolve_target(rpc, address, &cluster).await?;
    let mut scanned = match resolved.kind {
        TargetKind::UpgradeableProgram => scanners::scan_program(rpc, address, &resolved).await?,
        TargetKind::TokenMint => scanners::scan_mint(rpc, address, &resolved).await?,
        TargetKind::StakeAccount => scanners::scan_stake(rpc, address, &resolved).await?,
        TargetKind::Multisig => scanners::scan_multisig(address, &resolved)?,
        TargetKind::SystemWallet => scanners::scan_wallet(rpc, address, &resolved).await?,
        _ => Scanned {
            limitations: vec![format!(
                "The address was not recognised: {}.",
                resolved.unknown_reason.as_deref().unwrap_or("unsupported account")
            )],
            ..Scanned::default()
        },
    };
    scanned.limitations.push(CLASSIFICATION_BASIS.to_owned());
    Ok(ScanResult {
        target: Target { address: *address, kind: resolved.kind, cluster },
        slot: resolved.slot,
        scanned,
        dependencies: Vec::new(),
    })
}
