//! Migration planner. One plan step per finding that has a score above zero.
//!
//! Registry wording follows only what Anza has publicly described (see `docs/sources.md`).
//! The plan never claims compatibility with the PQ Key Registry and never builds a
//! registry transaction.
use crate::model::{ControlStructure, Finding, PlanStep};

/// Public source for the registry description.
pub const REGISTRY_SOURCE: &str =
    "Anza, \"Solana's post-quantum path in the AI era\", 3 December 2026";

/// Neutral statement about the registry, as publicly described. Appended to steps that
/// mention it.
pub const REGISTRY_NOTE: &str = "Anza describes a PQ Key Registry that maps an Ed25519 key to PQ keys derived from the same seed, using a 32-byte commitment authorised by the current Ed25519 signature. Its specification is not final, so the steps that depend on it cannot be carried out yet.";

/// Orders findings into plan steps, highest score first. Findings with score 0
/// (immutable authorities) get no step.
#[must_use]
pub fn build_plan(findings: &[Finding]) -> Vec<PlanStep> {
    let mut order = 0_u32;
    findings
        .iter()
        .filter(|finding| finding.score.get() > 0)
        .map(|finding| {
            order = order.saturating_add(1);
            PlanStep {
                order,
                finding_id: finding.id.clone(),
                action: action_for(finding),
                rationale: rationale_for(finding),
            }
        })
        .collect()
}

fn action_for(finding: &Finding) -> String {
    match &finding.authority.control {
        ControlStructure::DirectKey => format!(
            "Put the {} behind a multisig, with a timelock where the program supports one, to reduce single-key operational risk. Plan to register a PQ key for it once the registry specification is final. {REGISTRY_NOTE}",
            role_text(finding)
        ),
        ControlStructure::SplMultisig { .. } => format!(
            "Keep the multisig and review its signers. A multisig of Ed25519 keys is still Ed25519. Plan PQ registration for each signer once the registry specification is final. {REGISTRY_NOTE}"
        ),
        ControlStructure::Pda { .. } => {
            "Identify the program that can sign for this address and the keys that control that program. This scan did not resolve it, so the risk is indirect and unknown.".to_owned()
        }
        ControlStructure::Program => {
            "Identify the keys that control this program, then assess them as separate authorities.".to_owned()
        }
        ControlStructure::Unknown { reason } => {
            format!("Investigate this authority manually. It was not classified: {reason}.")
        }
        ControlStructure::Immutable => "No action. The authority is not set.".to_owned(),
    }
}

fn rationale_for(finding: &Finding) -> String {
    let evidence = finding.authority.evidence.first().map_or_else(
        || "no evidence recorded".to_owned(),
        |item| format!("{} on {} at slot {}", item.rpc_method, item.account, item.slot.0),
    );
    format!(
        "Finding {} scored {}.{} of 100 ({}). Evidence: {evidence}. Source for registry wording: {REGISTRY_SOURCE}.",
        finding.id,
        finding.score.get() / 100,
        (finding.score.get() % 100) / 10,
        role_text(finding),
    )
}

fn role_text(finding: &Finding) -> String {
    serde_json::to_value(finding.authority.role)
        .ok()
        .and_then(|value| value.as_str().map(|text| text.replace('-', " ")))
        .unwrap_or_else(|| "authority".to_owned())
}
