//! `CycloneDX` 1.6 cryptographic bill of materials (CBOM) renderer.
//!
//! The mapping is described in ADR 0005. In short: a scanned target is a component, every
//! finding is a `data` component that depends on the Ed25519 public keys it involves, and
//! each distinct key is a `cryptographic-asset` that points to one Ed25519 algorithm asset.
//! Only on-curve keys (class `direct-key`, and direct-key members of a multisig) become
//! key assets. A program-derived address, a program or an unset authority is not an Ed25519
//! key, so it appears only as a finding. There is no timestamp and no random serial number,
//! so the same reports give the same bytes.
use crate::ReportError;
use crate::text::{
    authority_key_text, basis_text, control_text, factors_text, kebab, tenths, value_lines,
};
use lodemap_core::model::{AuthorityClass, ControlStructure, Finding, Report, TargetKind};
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};

const SCHEMA_URI: &str = "http://cyclonedx.org/schema/bom-1.6.schema.json";
const ED25519_REF: &str = "lodemap:algorithm:ed25519";

/// Ed25519 public key size in bits (RFC 8032).
const ED25519_KEY_BITS: u32 = 256;
/// Classical security level of Ed25519 in bits (RFC 8032, section 8.5).
const ED25519_CLASSICAL_LEVEL: u32 = 128;

fn property(name: &str, value: impl Into<String>) -> Value {
    json!({ "name": name, "value": value.into() })
}

fn ed25519_algorithm() -> Value {
    json!({
        "type": "cryptographic-asset",
        "bom-ref": ED25519_REF,
        "name": "Ed25519",
        "cryptoProperties": {
            "assetType": "algorithm",
            "algorithmProperties": {
                "primitive": "signature",
                "curve": "ed25519",
                "classicalSecurityLevel": ED25519_CLASSICAL_LEVEL,
                "nistQuantumSecurityLevel": 0,
            },
        },
    })
}

fn key_component(address: &str) -> Value {
    json!({
        "type": "cryptographic-asset",
        "bom-ref": key_ref(address),
        "name": address,
        "cryptoProperties": {
            "assetType": "related-crypto-material",
            "relatedCryptoMaterialProperties": {
                "type": "public-key",
                "state": "active",
                "algorithmRef": ED25519_REF,
                "size": ED25519_KEY_BITS,
            },
        },
    })
}

fn key_ref(address: &str) -> String {
    format!("lodemap:key:{address}")
}

/// Addresses of the Ed25519 public keys a finding involves, in a stable order.
fn ed25519_keys(finding: &Finding) -> BTreeSet<String> {
    let mut keys = BTreeSet::new();
    match &finding.authority.control {
        ControlStructure::DirectKey => {
            if let Some(key) = finding.authority.key {
                keys.insert(key.to_string());
            }
        }
        ControlStructure::SplMultisig { members, .. } => {
            for member in members {
                if member.class == AuthorityClass::DirectKey {
                    keys.insert(member.key.to_string());
                }
            }
        }
        _ => {}
    }
    keys
}

fn finding_component(report: &Report, finding: &Finding) -> Value {
    let authority = &finding.authority;
    let mut properties = vec![
        property("lodemap:role", kebab(&authority.role)),
        property("lodemap:class", kebab(&authority.control.class())),
        property("lodemap:authority", authority_key_text(finding)),
        property("lodemap:control", control_text(&authority.control)),
        property("lodemap:basis", basis_text(finding.basis)),
        property("lodemap:score", tenths(finding.score)),
        property("lodemap:score-basis-points", finding.score.get().to_string()),
        property("lodemap:factors", factors_text(finding.factors)),
        property("lodemap:formula-version", report.formula_version.clone()),
    ];
    if let ControlStructure::SplMultisig { threshold, members } = &authority.control {
        properties.push(property("lodemap:threshold", format!("{threshold} of {}", members.len())));
    }
    if let Some(value) = &finding.value {
        for line in value_lines(value) {
            properties.push(property("lodemap:value", line));
        }
    }
    for item in &authority.evidence {
        properties.push(property(
            "lodemap:evidence",
            format!(
                "{} account={} slot={}: {}",
                item.rpc_method, item.account, item.slot.0, item.note
            ),
        ));
    }
    json!({
        "type": "data",
        "bom-ref": finding_ref(report, finding),
        "name": finding.id,
        "properties": properties,
    })
}

fn finding_ref(report: &Report, finding: &Finding) -> String {
    format!("lodemap:finding:{}:{}", report.target.address, finding.id)
}

fn target_component(report: &Report) -> Value {
    let component_type = match report.target.kind {
        TargetKind::UpgradeableProgram => "application",
        _ => "data",
    };
    json!({
        "type": component_type,
        "bom-ref": target_ref(report),
        "name": report.target.address.to_string(),
        "properties": [
            property("lodemap:target-kind", kebab(&report.target.kind)),
            property("lodemap:cluster", kebab(&report.target.cluster)),
            property("lodemap:slot", report.slot.0.to_string()),
            property("lodemap:report-schema-version", report.schema_version.clone()),
        ],
    })
}

fn target_ref(report: &Report) -> String {
    format!("lodemap:target:{}", report.target.address)
}

/// Renders one `CycloneDX` 1.6 document for all `reports`.
pub(crate) fn render(reports: &[Report]) -> Result<String, ReportError> {
    let mut components: BTreeMap<String, Value> = BTreeMap::new();
    let mut depends: BTreeMap<String, BTreeSet<String>> = BTreeMap::new();
    for report in reports {
        let target = target_ref(report);
        components.entry(target.clone()).or_insert_with(|| target_component(report));
        for finding in &report.findings {
            let fref = finding_ref(report, finding);
            components.insert(fref.clone(), finding_component(report, finding));
            depends.entry(target.clone()).or_default().insert(fref.clone());
            for address in ed25519_keys(finding) {
                let kref = key_ref(&address);
                components.entry(kref.clone()).or_insert_with(|| key_component(&address));
                depends.entry(fref.clone()).or_default().insert(kref);
            }
        }
    }
    if components.keys().any(|reference| reference.starts_with("lodemap:key:")) {
        components.insert(ED25519_REF.to_owned(), ed25519_algorithm());
    }
    let tool_version = reports.first().map_or_default(|report| report.tool_version.clone());
    let dependencies: Vec<Value> = depends
        .into_iter()
        .map(|(reference, on)| json!({ "ref": reference, "dependsOn": on.into_iter().collect::<Vec<_>>() }))
        .collect();
    let document = json!({
        "$schema": SCHEMA_URI,
        "bomFormat": "CycloneDX",
        "specVersion": "1.6",
        "version": 1,
        "metadata": {
            "tools": { "components": [{
                "type": "application",
                "name": "lodemap",
                "version": tool_version,
            }] },
        },
        "components": components.into_values().collect::<Vec<_>>(),
        "dependencies": dependencies,
    });
    let mut out = serde_json::to_string_pretty(&document)?;
    out.push('\n');
    Ok(out)
}
