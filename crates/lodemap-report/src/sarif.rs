//! SARIF 2.1.0 renderer.
//!
//! One run for all reports. Each authority role is a rule (`LODE-UPG`, `LODE-MINT`, ...)
//! and each finding is a result. There are no source files on chain, so a result has a
//! logical location (the address) and, if the caller supplies one, a physical location
//! in the repository.
use crate::ReportError;
use crate::text::{
    authority_key_text, basis_text, control_text, dependency_lines, factors_text, kebab,
    role_summary, score_text,
};
use lodemap_core::analyze::area_code;
use lodemap_core::model::{AuthorityRole, DependencyKind, Finding, Report, SignatureDependency};
use serde_json::{Value, json};
use std::collections::BTreeMap;

const SCHEMA_URI: &str =
    "https://docs.oasis-open.org/sarif/sarif/v2.1.0/errata01/os/schemas/sarif-schema-2.1.0.json";
const TOOL_URI: &str = "https://github.com/Subaskar-S/lodemap";

/// Score (basis points) from which a result has level `error`.
pub(crate) const ERROR_FROM_BP: u16 = 7_000;
/// Score (basis points) from which a result has level `warning`.
pub(crate) const WARNING_FROM_BP: u16 = 4_000;

/// SARIF level of a score: `error`, `warning`, `note`, or `none` for zero.
pub(crate) const fn level(score_bp: u16) -> &'static str {
    if score_bp >= ERROR_FROM_BP {
        "error"
    } else if score_bp >= WARNING_FROM_BP {
        "warning"
    } else if score_bp > 0 {
        "note"
    } else {
        "none"
    }
}

/// Accepts a repo-relative path only: no scheme, no `..`, no backslash, not absolute.
fn check_artifact_uri(uri: &str) -> Result<(), ReportError> {
    let bad = uri.is_empty()
        || uri.starts_with('/')
        || uri.contains('\\')
        || uri.contains(':')
        || uri.contains('?')
        || uri.contains('#')
        || uri.split('/').any(|part| part == ".." || part.is_empty());
    if bad { Err(ReportError::InvalidArtifactUri(uri.to_owned())) } else { Ok(()) }
}

pub(crate) fn render(
    reports: &[Report],
    artifact_uri: Option<&str>,
) -> Result<String, ReportError> {
    if let Some(uri) = artifact_uri {
        check_artifact_uri(uri)?;
    }
    let mut rules: BTreeMap<&'static str, AuthorityRole> = BTreeMap::new();
    let mut results: Vec<Value> = Vec::new();
    for report in reports {
        for finding in &report.findings {
            rules.entry(area_code(finding.authority.role)).or_insert(finding.authority.role);
            results.push(result(report, finding, artifact_uri));
        }
    }
    let mut rule_list: Vec<Value> = rules.iter().map(|(area, role)| rule(area, *role)).collect();
    let mut dependency_kinds: BTreeMap<&'static str, DependencyKind> = BTreeMap::new();
    for report in reports {
        for dependency in &report.signature_dependencies {
            dependency_kinds.insert(dependency_rule_id(dependency.kind), dependency.kind);
            results.push(dependency_result(report, dependency, artifact_uri));
        }
    }
    rule_list.extend(dependency_kinds.iter().map(|(id, kind)| dependency_rule(id, *kind)));
    let tool_version = reports.first().map_or("", |report| report.tool_version.as_str());
    let report_info: Vec<Value> = reports
        .iter()
        .map(|report| {
            json!({
                "target": report.target.address.to_string(),
                "cluster": report.target.cluster.as_str(),
                "slot": report.slot.0,
                "limitations": report.limitations,
            })
        })
        .collect();
    let formula = reports.first().map_or("", |report| report.formula_version.as_str());
    let doc = json!({
        "$schema": SCHEMA_URI,
        "version": "2.1.0",
        "runs": [{
            "tool": { "driver": {
                "name": "lodemap",
                "version": tool_version,
                "informationUri": TOOL_URI,
                "rules": rule_list,
            }},
            "results": results,
            "invocations": [{ "executionSuccessful": true }],
            "properties": { "formulaVersion": formula, "reports": report_info },
        }],
    });
    let mut out = serde_json::to_string_pretty(&doc)?;
    out.push('\n');
    Ok(out)
}

fn rule(area: &str, role: AuthorityRole) -> Value {
    let role_name = kebab(&role);
    let help = format!(
        "{} A key that holds this role is an Ed25519 key unless it is a multisig or PDA. Review how it is protected and plan its migration. Method: docs/methodology.md.",
        role_summary(role)
    );
    json!({
        "id": format!("LODE-{area}"),
        "name": role_name,
        "shortDescription": { "text": format!("Authority with role {role_name}") },
        "fullDescription": { "text": role_summary(role) },
        "help": { "text": help },
        "defaultConfiguration": { "level": "warning" },
        "properties": { "tags": ["solana", "post-quantum", "authority"] },
    })
}

fn result(report: &Report, finding: &Finding, artifact_uri: Option<&str>) -> Value {
    let area = area_code(finding.authority.role);
    let key = authority_key_text(finding);
    let role = kebab(&finding.authority.role);
    let text = format!(
        "The {role} of {} is {}. Score {} ({}). {}.",
        report.target.address,
        control_text(&finding.authority.control),
        score_text(finding.score),
        basis_text(finding.basis),
        factors_text(finding.factors),
    );
    let mut location = json!({
        "logicalLocations": [{
            "name": key,
            "fullyQualifiedName": format!(
                "solana:{}:{}/{}",
                report.target.cluster.as_str(),
                report.target.address,
                finding.id
            ),
            "kind": "member",
        }],
    });
    if let (Some(uri), Some(map)) = (artifact_uri, location.as_object_mut()) {
        map.insert(
            "physicalLocation".to_owned(),
            json!({
                "artifactLocation": { "uri": uri },
                "region": { "startLine": 1 },
            }),
        );
    }
    let evidence: Vec<Value> = finding
        .authority
        .evidence
        .iter()
        .map(|item| {
            json!({
                "rpcMethod": item.rpc_method,
                "account": item.account.to_string(),
                "slot": item.slot.0,
                "note": item.note,
            })
        })
        .collect();
    json!({
        "ruleId": format!("LODE-{area}"),
        "level": level(finding.score.get()),
        "message": { "text": text },
        "locations": [location],
        "partialFingerprints": {
            "lodemapFinding/v1": format!(
                "{}:{}:{}",
                report.target.cluster.as_str(),
                report.target.address,
                finding.id
            ),
        },
        "properties": {
            "findingId": finding.id,
            "scoreBasisPoints": finding.score.get(),
            "basis": basis_text(finding.basis),
            "role": role,
            "authority": key,
            "evidence": evidence,
        },
    })
}

const fn dependency_rule_id(kind: DependencyKind) -> &'static str {
    match kind {
        DependencyKind::Ed25519PrecompileUse => "LODE-DEP-PRECOMPILE",
        DependencyKind::BinaryReference => "LODE-DEP-BINARY",
        _ => "LODE-DEP-OTHER",
    }
}

fn dependency_rule(id: &str, kind: DependencyKind) -> Value {
    let (name, text) = match kind {
        DependencyKind::Ed25519PrecompileUse => (
            "ed25519-precompile-use",
            "Sampled transactions that involve the program also contain an Ed25519 precompile instruction. Observed in a sample; it does not show that the program uses the result.",
        ),
        _ => (
            "binary-reference",
            "The program binary contains byte patterns associated with signature checks. A heuristic: it is not confirmation.",
        ),
    };
    json!({
        "id": id,
        "name": name,
        "shortDescription": { "text": text },
        "fullDescription": { "text": text },
        "help": { "text": format!("{text} Method: docs/signature-dependencies.md.") },
        "defaultConfiguration": { "level": "note" },
        "properties": { "tags": ["solana", "post-quantum", "signature-dependency"] },
    })
}

fn dependency_result(
    report: &Report,
    dependency: &SignatureDependency,
    artifact_uri: Option<&str>,
) -> Value {
    let mut location = json!({
        "logicalLocations": [{
            "name": report.target.address.to_string(),
            "fullyQualifiedName": format!(
                "solana:{}:{}/{}",
                report.target.cluster.as_str(),
                report.target.address,
                dependency.id
            ),
            "kind": "member",
        }],
    });
    if let (Some(uri), Some(map)) = (artifact_uri, location.as_object_mut()) {
        map.insert(
            "physicalLocation".to_owned(),
            json!({ "artifactLocation": { "uri": uri }, "region": { "startLine": 1 } }),
        );
    }
    json!({
        "ruleId": dependency_rule_id(dependency.kind),
        "level": "note",
        "message": { "text": format!("{} ({})", dependency.summary, basis_text(dependency.basis)) },
        "locations": [location],
        "partialFingerprints": {
            "lodemapFinding/v1": format!(
                "{}:{}:{}",
                report.target.cluster.as_str(),
                report.target.address,
                dependency.id
            ),
        },
        "properties": {
            "findingId": dependency.id,
            "basis": basis_text(dependency.basis),
            "details": dependency_lines(dependency),
        },
    })
}
