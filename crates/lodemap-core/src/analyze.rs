//! From scan result to findings and a full [`Report`].
use std::collections::BTreeMap;

use crate::limitations::build_limitations;
use crate::model::{
    Authority, AuthorityRole, Basis, Finding, Report, SCHEMA_VERSION, ScoreFactors, ValueExposure,
};
use crate::plan::build_plan;
use crate::scan::ScanResult;
use crate::score::{FORMULA_VERSION, is_value_bound, score_authority};

/// Area code used in finding identifiers, such as `UPG` in `LODE-UPG-001`.
#[must_use]
pub const fn area_code(role: AuthorityRole) -> &'static str {
    match role {
        AuthorityRole::UpgradeAuthority => "UPG",
        AuthorityRole::MintAuthority => "MINT",
        AuthorityRole::FreezeAuthority => "FRZ",
        AuthorityRole::Staker => "STK",
        AuthorityRole::Withdrawer => "WDR",
        AuthorityRole::TokenOwner => "OWN",
        AuthorityRole::ExtensionAuthority => "EXT",
        AuthorityRole::WalletKey => "WLT",
        AuthorityRole::MultisigSigner => "SIG",
    }
}

/// Builds one finding per authority.
///
/// Identifiers count per area in the order the scanner returned the authorities, which
/// is fixed. The result is sorted by score (highest first), then by identifier.
/// Every finding is `observed`: it comes from on-chain data. Inferred findings arrive
/// with the signature-dependency scanner and will be labelled `heuristic`.
#[must_use]
pub fn build_findings(authorities: &[Authority], value: Option<&ValueExposure>) -> Vec<Finding> {
    let mut counters: BTreeMap<&'static str, u32> = BTreeMap::new();
    let mut findings: Vec<Finding> = authorities
        .iter()
        .map(|authority| {
            let area = area_code(authority.role);
            let counter = counters.entry(area).or_insert(0);
            *counter = counter.saturating_add(1);
            let own_value = if is_value_bound(authority.role) { value } else { None };
            let (score, factors): (_, ScoreFactors) =
                score_authority(authority.role, &authority.control, own_value);
            Finding {
                id: format!("LODE-{area}-{counter:03}"),
                authority: authority.clone(),
                value: own_value.cloned(),
                basis: Basis::Observed,
                score,
                factors,
            }
        })
        .collect();
    findings.sort_by(|a, b| b.score.cmp(&a.score).then_with(|| a.id.cmp(&b.id)));
    findings
}

/// Builds the full report for a scan result.
///
/// `tool_version` is the version of the binary that produced the report.
#[must_use]
pub fn build_report(result: &ScanResult, tool_version: &str) -> Report {
    let findings = build_findings(&result.scanned.authorities, result.scanned.value.as_ref());
    let plan = build_plan(&findings);
    let limitations = build_limitations(result, &findings);
    Report {
        schema_version: SCHEMA_VERSION.to_owned(),
        tool_version: tool_version.to_owned(),
        formula_version: FORMULA_VERSION.to_owned(),
        target: result.target.clone(),
        slot: result.slot,
        findings,
        plan,
        signature_dependencies: result.dependencies.clone(),
        limitations,
    }
}
