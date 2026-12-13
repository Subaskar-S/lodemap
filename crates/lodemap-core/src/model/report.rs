//! Findings, plan steps and the top-level report.

use super::{Authority, Basis, BasisPoints, Slot, Target, ValueExposure};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

/// Version of the JSON report schema. Bump on any breaking change.
pub const SCHEMA_VERSION: &str = "0.1.0";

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
    /// Stated limits of this report.
    pub limitations: Vec<String>,
}
