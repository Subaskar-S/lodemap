//! Targets, authorities and the evidence behind them (ADR 0003).

use super::{Address, Lamports, RawAmount, Slot};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

/// Solana cluster a scan ran against.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "kebab-case")]
#[non_exhaustive]
pub enum Cluster {
    /// Mainnet-beta.
    MainnetBeta,
    /// Devnet.
    Devnet,
    /// A user-supplied RPC endpoint.
    Custom,
}

impl Cluster {
    /// Name used in messages and reports.
    #[must_use]
    pub const fn as_str(&self) -> &'static str {
        match self {
            Self::MainnetBeta => "mainnet-beta",
            Self::Devnet => "devnet",
            Self::Custom => "custom",
        }
    }
}

/// What kind of account the scanned address is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "kebab-case")]
#[non_exhaustive]
pub enum TargetKind {
    /// System-owned wallet.
    SystemWallet,
    /// Upgradeable program.
    UpgradeableProgram,
    /// Token or Token-2022 mint.
    TokenMint,
    /// Stake account.
    StakeAccount,
    /// Multisig account.
    Multisig,
    /// Not recognised. Never guessed.
    Unknown,
}

/// The address a report is about.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Target {
    /// Scanned address.
    pub address: Address,
    /// Kind of account found at the address.
    pub kind: TargetKind,
    /// Cluster scanned.
    pub cluster: Cluster,
}

/// What a key is allowed to do.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "kebab-case")]
#[non_exhaustive]
pub enum AuthorityRole {
    /// Can replace a program's code.
    UpgradeAuthority,
    /// Can mint new tokens.
    MintAuthority,
    /// Can freeze token accounts.
    FreezeAuthority,
    /// Can delegate and manage a stake account.
    Staker,
    /// Can withdraw from a stake account.
    Withdrawer,
    /// Owns a token account.
    TokenOwner,
    /// Holds a Token-2022 extension authority. The extension is named in the evidence note.
    ExtensionAuthority,
    /// Controls the SOL balance and the token accounts of a wallet.
    WalletKey,
    /// One of the signers of a multisig account that was scanned directly.
    MultisigSigner,
}

/// Authority classes defined in ADR 0003.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "kebab-case")]
#[non_exhaustive]
pub enum AuthorityClass {
    /// One Ed25519 private key controls it.
    DirectKey,
    /// SPL Token multisig of Ed25519 signers.
    SplMultisig,
    /// Off-curve address. Control passes to a program. Never treated as safe.
    Pda,
    /// Executable account.
    Program,
    /// Authority option is `None`; nobody can use it.
    Immutable,
    /// Anything else. Reported, never guessed.
    Unknown,
}

/// A signer of a multisig and how that signer is itself classified.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct MultisigMember {
    /// Signer address.
    pub key: Address,
    /// Classification of the signer.
    pub class: AuthorityClass,
}

/// How an authority is controlled.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(tag = "class", rename_all = "kebab-case", deny_unknown_fields)]
#[non_exhaustive]
pub enum ControlStructure {
    /// One Ed25519 private key.
    DirectKey,
    /// m-of-n SPL Token multisig. Still Ed25519; not quantum-safe.
    SplMultisig {
        /// Signatures required.
        threshold: u8,
        /// Signers.
        members: Vec<MultisigMember>,
    },
    /// Off-curve address. `unresolved` stays true until the controlling program is identified.
    Pda {
        /// True when the controlling program is not identified.
        unresolved: bool,
    },
    /// Executable account.
    Program,
    /// No authority is set.
    Immutable,
    /// Not recognised.
    Unknown {
        /// Why the account could not be classified.
        reason: String,
    },
}

impl ControlStructure {
    /// The ADR 0003 class of this structure.
    #[must_use]
    pub const fn class(&self) -> AuthorityClass {
        match self {
            Self::DirectKey => AuthorityClass::DirectKey,
            Self::SplMultisig { .. } => AuthorityClass::SplMultisig,
            Self::Pda { .. } => AuthorityClass::Pda,
            Self::Program => AuthorityClass::Program,
            Self::Immutable => AuthorityClass::Immutable,
            Self::Unknown { .. } => AuthorityClass::Unknown,
        }
    }
}

/// One piece of on-chain evidence for a finding.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Evidence {
    /// JSON-RPC method used, such as `getAccountInfo`.
    pub rpc_method: String,
    /// Account that was read.
    pub account: Address,
    /// Slot of the response.
    pub slot: Slot,
    /// What this evidence shows.
    pub note: String,
}

/// A key or structure that can act on a target.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Authority {
    /// What the authority can do.
    pub role: AuthorityRole,
    /// Authority address. Absent when the authority is immutable.
    pub key: Option<Address>,
    /// How it is controlled.
    pub control: ControlStructure,
    /// Evidence. Every authority has at least one entry in a real report.
    pub evidence: Vec<Evidence>,
}

/// Whether a finding was seen on-chain or inferred.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "kebab-case")]
#[non_exhaustive]
pub enum Basis {
    /// Read directly from on-chain data.
    Observed,
    /// Inferred. Never presented as confirmed.
    Heuristic,
}

/// Token holding of one mint.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct TokenAmount {
    /// Token mint.
    pub mint: Address,
    /// Amount in the mint's smallest unit.
    pub raw_amount: RawAmount,
    /// Decimals of the mint. `None` when the mint was not read; the amount is then raw units only.
    pub decimals: Option<u8>,
}

/// Value an authority can reach, in raw units. No price is ever assumed.
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct ValueExposure {
    /// SOL balance, if read.
    pub lamports: Option<Lamports>,
    /// Token holdings, if read.
    pub tokens: Vec<TokenAmount>,
}
