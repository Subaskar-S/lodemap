//! Signature-dependency results: where a program may rely on Ed25519 signature checks.
//!
//! These results are not scored. They tell a reviewer where to look. Each carries its
//! basis: `observed` (seen in on-chain transactions) or `heuristic` (a byte pattern in
//! the program binary, never confirmation).
use super::{Basis, Evidence, Slot};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

/// What kind of signature dependency a result describes.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "kebab-case")]
#[non_exhaustive]
pub enum DependencyKind {
    /// Sampled transactions that involve the program also contain an Ed25519 precompile instruction.
    Ed25519PrecompileUse,
    /// The program binary contains byte patterns associated with signature checks.
    BinaryReference,
}

/// A byte pattern searched for in a program binary.
#[derive(
    Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize, JsonSchema,
)]
#[serde(rename_all = "kebab-case")]
#[non_exhaustive]
pub enum BinaryPattern {
    /// The 32-byte id of the Ed25519 precompile program.
    Ed25519ProgramId,
    /// The 32-byte id of the Instructions sysvar. Programs that read the precompile's
    /// instruction do this, but so do other programs.
    InstructionsSysvarId,
    /// The text `sol_curve_`, the prefix of the curve syscalls.
    CurveSyscallName,
    /// The text `ed25519`, ignoring case.
    Ed25519Text,
    /// The text `curve25519`, ignoring case.
    Curve25519Text,
}

/// How many times one pattern appears in the binary.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct BinaryReference {
    /// The pattern.
    pub pattern: BinaryPattern,
    /// Number of matches. At least 1.
    pub matches: u32,
}

/// What was sampled for an observed precompile result.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct SignatureSample {
    /// Most recent signatures asked for.
    pub requested: u32,
    /// Successful transactions that were read and checked.
    pub examined: u32,
    /// Examined transactions that contain an Ed25519 precompile instruction.
    pub matching: u32,
    /// Up to five signatures of matching transactions, newest first.
    pub matching_signatures: Vec<String>,
    /// Slot of the newest examined transaction.
    pub newest_slot: Option<Slot>,
    /// Slot of the oldest examined transaction.
    pub oldest_slot: Option<Slot>,
}

/// One signature-dependency result.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct SignatureDependency {
    /// Stable identifier, such as `LODE-DEP-001`.
    pub id: String,
    /// What the result describes.
    pub kind: DependencyKind,
    /// Observed or heuristic.
    pub basis: Basis,
    /// What was found and what it does not show.
    pub summary: String,
    /// Sample details. Present for `ed25519-precompile-use`.
    pub sample: Option<SignatureSample>,
    /// Pattern matches. Present for `binary-reference`; empty when nothing matched.
    pub references: Vec<BinaryReference>,
    /// Bytes of the program binary that were read. Present for `binary-reference`.
    pub bytes_examined: Option<u64>,
    /// RPC calls behind the result.
    pub evidence: Vec<Evidence>,
}
