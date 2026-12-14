//! Contract tests for the report model: serde behaviour and the committed JSON Schema.
//!
//! Regenerate the schema with `LODEMAP_UPDATE_SCHEMA=1 cargo test -p lodemap-core --test report_contract`.
// Tests may unwrap: a failure is the desired outcome.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::indexing_slicing)]

use lodemap_core::model::{
    Address, Authority, AuthorityClass, AuthorityRole, Basis, BasisPoints, Cluster,
    ControlStructure, DependencyKind, Evidence, Finding, MultisigMember, PlanStep, Report,
    SCHEMA_VERSION, ScoreFactors, SignatureDependency, SignatureSample, Slot, Target, TargetKind,
    ValueInput,
};
use serde_json::Value;

const SCHEMA_PATH: &str =
    concat!(env!("CARGO_MANIFEST_DIR"), "/../../docs/schema/report.schema.json");
const USDC_MINT_AUTHORITY_FIXTURE: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../../fixtures/mainnet/2026-12-12/usdc_mint_authority_base64.json"
);

fn address(text: &str) -> Address {
    text.parse().unwrap()
}

/// Builds a report from the recorded USDC mint authority fixture (real mainnet data).
/// The finding and score are illustrative values for contract testing only.
fn sample_report() -> Report {
    let fixture: Value =
        serde_json::from_str(&std::fs::read_to_string(USDC_MINT_AUTHORITY_FIXTURE).unwrap())
            .unwrap();
    let slot = fixture["response"]["result"]["context"]["slot"].as_u64().unwrap();
    let multisig = address("BJE5MMbqXjVwjAF7oxwPYXnTXDyspzZyt4vwenNw5ruG");
    let members = [
        "42XHrxUX5skic589HER817BWiJ5xvhJurrFVKjYCPwnb",
        "BwdZnHHaC7Ho7xAAirLqWVLa9m7iWMkUN7PiZknActzy",
        "Cf4s35LcAf9YC7wpdXTSxFg3i3GrvSYMavCVVefw3jd",
        "HvhFE75zWkXvL7gAyjvatQcNrPA99ttFEz78kAgPF31v",
    ]
    .map(|key| MultisigMember { key: address(key), class: AuthorityClass::DirectKey });
    Report {
        schema_version: SCHEMA_VERSION.to_owned(),
        tool_version: "0.0.0".to_owned(),
        formula_version: "v0.1".to_owned(),
        target: Target {
            address: address("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"),
            kind: TargetKind::TokenMint,
            cluster: Cluster::MainnetBeta,
        },
        slot: Slot(slot),
        findings: vec![Finding {
            id: "LODE-MINT-001".to_owned(),
            authority: Authority {
                role: AuthorityRole::MintAuthority,
                key: Some(multisig),
                control: ControlStructure::SplMultisig { threshold: 2, members: members.to_vec() },
                evidence: vec![Evidence {
                    rpc_method: "getAccountInfo".to_owned(),
                    account: multisig,
                    slot: Slot(slot),
                    note: "SPL Token multisig, 355 bytes".to_owned(),
                }],
            },
            value: None,
            basis: Basis::Observed,
            score: BasisPoints::new(7_650).unwrap(),
            factors: ScoreFactors {
                role_weight: BasisPoints::new(9_000).unwrap(),
                control_factor: BasisPoints::new(8_500).unwrap(),
                value_factor: BasisPoints::new(10_000).unwrap(),
                value_input: ValueInput::NotApplicable,
            },
        }],
        plan: vec![PlanStep {
            order: 1,
            finding_id: "LODE-MINT-001".to_owned(),
            action: "Review mint authority control".to_owned(),
            rationale: "Evidence: getAccountInfo on the multisig account".to_owned(),
        }],
        signature_dependencies: vec![SignatureDependency {
            id: "LODE-DEP-001".to_owned(),
            kind: DependencyKind::Ed25519PrecompileUse,
            basis: Basis::Observed,
            summary: "Illustrative value for contract testing only".to_owned(),
            sample: Some(SignatureSample {
                requested: 20,
                examined: 20,
                matching: 0,
                matching_signatures: vec![],
                newest_slot: Some(Slot(slot)),
                oldest_slot: Some(Slot(slot)),
            }),
            references: vec![],
            bytes_examined: None,
            evidence: vec![],
        }],
        limitations: vec!["USD value unavailable".to_owned()],
    }
}

fn generated_schema() -> String {
    let schema = schemars::schema_for!(Report);
    let mut text = serde_json::to_string_pretty(&schema).unwrap();
    text.push('\n');
    text
}

#[test]
fn report_round_trips_through_json() {
    let report = sample_report();
    let json = serde_json::to_string(&report).unwrap();
    assert_eq!(serde_json::from_str::<Report>(&json).unwrap(), report);
}

#[test]
fn report_serialization_is_stable() {
    let a = serde_json::to_string(&sample_report()).unwrap();
    let b = serde_json::to_string(&sample_report()).unwrap();
    assert_eq!(a, b);
}

#[test]
fn report_with_unknown_field_is_rejected() {
    let mut value = serde_json::to_value(sample_report()).unwrap();
    value["surprise"] = Value::Bool(true);
    assert!(serde_json::from_value::<Report>(value).is_err());
}

#[test]
fn control_structure_class_matches_adr_0003() {
    assert_eq!(ControlStructure::DirectKey.class(), AuthorityClass::DirectKey);
    assert_eq!(ControlStructure::Pda { unresolved: true }.class(), AuthorityClass::Pda);
    assert_eq!(ControlStructure::Immutable.class(), AuthorityClass::Immutable);
    assert_eq!(
        ControlStructure::Unknown { reason: "x".to_owned() }.class(),
        AuthorityClass::Unknown
    );
}

#[test]
fn sample_report_validates_against_generated_schema() {
    let schema: Value = serde_json::from_str(&generated_schema()).unwrap();
    let validator = jsonschema::validator_for(&schema).unwrap();
    let instance = serde_json::to_value(sample_report()).unwrap();
    assert!(validator.is_valid(&instance), "sample report does not match its own schema");
    let mut bad = instance;
    bad["findings"][0]["score"] = Value::from(10_001);
    assert!(!validator.is_valid(&bad), "score above 10000 must fail the schema");
}

#[test]
fn committed_schema_matches_generated_schema() {
    let generated = generated_schema();
    if std::env::var_os("LODEMAP_UPDATE_SCHEMA").is_some() {
        std::fs::write(SCHEMA_PATH, &generated).unwrap();
    }
    let committed = std::fs::read_to_string(SCHEMA_PATH).unwrap_or_default();
    assert!(
        committed == generated,
        "docs/schema/report.schema.json is out of date; run with LODEMAP_UPDATE_SCHEMA=1"
    );
}
