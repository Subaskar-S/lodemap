//! Findings, plan steps and the top-level report.

use super::{Authority, Basis, BasisPoints, SignatureDependency, Slot, Target, ValueExposure};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

/// Version of the JSON report schema. Bump on any breaking change.
pub const SCHEMA_VERSION: &str = "0.1.0";

/// How the value factor of a score was obtained.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "kebab-case")]
#[non_exhaustive]
pub enum ValueInput {
    /// The role does not depend on a balance, so the factor is fixed at full weight.
    NotApplicable,
    /// A balance was read and the factor follows from it.
    Measured,
    /// The role depends on a balance that was not read. A neutral factor is used.
    Unavailable,
}

/// The three factors behind a score, in basis points (see `docs/methodology.md`).
///
/// `score = role_weight * control_factor * value_factor / 10_000^2`, rounded down.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct ScoreFactors {
    /// Weight of the authority role.
    pub role_weight: BasisPoints,
    /// How directly one Ed25519 key controls the authority.
    pub control_factor: BasisPoints,
    /// Factor from the value the authority can reach.
    pub value_factor: BasisPoints,
    /// Where the value factor came from.
    pub value_input: ValueInput,
}

/// One authority with its value, basis and score.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Finding {
    /// Stable identifier, such as `LODE-UPG-001`.
    pub id: String,
    /// The authority this finding is about.
    pub authority: Authority,
    /// Value the authority can reach, if known.
    pub value: Option<ValueExposure>,
    /// Observed or heuristic.
    pub basis: Basis,
    /// Risk score in basis points.
    pub score: BasisPoints,
    /// The factors that produce `score`.
    pub factors: ScoreFactors,
}

/// One ordered migration action.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct PlanStep {
    /// Position in the plan, starting at 1.
    pub order: u32,
    /// Finding this step addresses.
    pub finding_id: String,
    /// What to do.
    pub action: String,
    /// Why, with a reference to the evidence.
    pub rationale: String,
}

/// A complete scan result.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Report {
    /// Version of this schema.
    pub schema_version: String,
    /// Version of the tool that produced the report.
    pub tool_version: String,
    /// Version of the scoring formula.
    pub formula_version: String,
    /// What was scanned.
    pub target: Target,
    /// Slot the scan read from.
    pub slot: Slot,
    /// Findings, one per authority.
    pub findings: Vec<Finding>,
    /// Ordered migration plan.
    pub plan: Vec<PlanStep>,
    /// Where the program may rely on Ed25519 signature checks. Not scored. Empty when the
    /// check was not run or the target is not a program.
    pub signature_dependencies: Vec<SignatureDependency>,
    /// Stated limits of this report.
    pub limitations: Vec<String>,
}
