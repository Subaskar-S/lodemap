//! Renderers against reports built from recorded mainnet fixtures.
//!
//! Snapshots are reviewed in pull requests. Update with `INSTA_UPDATE=always cargo test -p lodemap-report`.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::indexing_slicing, clippy::panic)]
use lodemap_core::analyze::build_report;
use lodemap_core::model::{
    Address, Authority, AuthorityRole, Basis, BasisPoints, Cluster, ControlStructure, Evidence,
    Finding, Report, SCHEMA_VERSION, ScoreFactors, Slot, Target, TargetKind, ValueInput,
};
use lodemap_core::rpc::{FixtureTransport, Rpc};
use lodemap_core::scan::{SignatureScanOptions, scan, scan_signature_dependencies};
use lodemap_report::{Format, RenderOptions, ReportError, max_score, render};
use serde_json::Value;

const FIXTURES: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/mainnet");
const SARIF_SCHEMA: &str =
    concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/schemas/sarif-schema-2.1.0.json");

const USDC: &str = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const JUPITER: &str = "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4";
const WALLET: &str = "5eosrve6LktMZgVNszYzebgmmC7BjLK8NoWyRQtcmGTF";
const PROGRAM_WITH_PRECOMPILE: &str = "DoVEsk76QybCEHQGzkvYPWLQu9gzNoZZZt3TPiL597e";
const STAKE: &str = "BgKUXdS29YcHCFrPm5M8oLHiTzZaMDjsebggjoaQ6KFL";

async fn report_for(address: &str) -> Report {
    let dirs = [format!("{FIXTURES}/2026-12-12"), format!("{FIXTURES}/2026-12-13")];
    let rpc = Rpc::new(FixtureTransport::from_dirs(&dirs).unwrap());
    let result = scan(&rpc, &address.parse().unwrap(), Cluster::MainnetBeta).await.unwrap();
    build_report(&result, "0.0.0")
}

/// A program recorded on 14 Dec 2026 together with its signature-dependency requests.
async fn program_report() -> Report {
    let rpc = Rpc::new(FixtureTransport::from_dirs(&[format!("{FIXTURES}/2026-12-14")]).unwrap());
    let mut result =
        scan(&rpc, &PROGRAM_WITH_PRECOMPILE.parse().unwrap(), Cluster::MainnetBeta).await.unwrap();
    scan_signature_dependencies(&rpc, &mut result, &SignatureScanOptions::default()).await;
    build_report(&result, "0.0.0")
}

async fn all_reports() -> Vec<Report> {
    let mut reports = Vec::new();
    for address in [USDC, JUPITER, WALLET, STAKE] {
        reports.push(report_for(address).await);
    }
    reports.push(program_report().await);
    reports
}

fn opts() -> RenderOptions {
    RenderOptions::default()
}

#[tokio::test]
async fn usdc_json_snapshot() {
    let out = render(&[report_for(USDC).await], Format::Json, &opts()).unwrap();
    insta::assert_snapshot!("usdc_json", out);
}

#[tokio::test]
async fn usdc_markdown_snapshot() {
    let out = render(&[report_for(USDC).await], Format::Markdown, &opts()).unwrap();
    insta::assert_snapshot!("usdc_markdown", out);
}

#[tokio::test]
async fn usdc_html_snapshot() {
    let out = render(&[report_for(USDC).await], Format::Html, &opts()).unwrap();
    insta::assert_snapshot!("usdc_html", out);
}

#[tokio::test]
async fn usdc_sarif_snapshot() {
    let out = render(&[report_for(USDC).await], Format::Sarif, &opts()).unwrap();
    insta::assert_snapshot!("usdc_sarif", out);
}

#[tokio::test]
async fn jupiter_markdown_snapshot_shows_unresolved_pda() {
    let out = render(&[report_for(JUPITER).await], Format::Markdown, &opts()).unwrap();
    assert!(out.contains("controlling program not identified"));
    insta::assert_snapshot!("jupiter_markdown", out);
}

#[tokio::test]
async fn program_markdown_snapshot_shows_dependencies_with_their_basis() {
    let out = render(&[program_report().await], Format::Markdown, &opts()).unwrap();
    assert!(out.contains("## Signature dependencies"));
    assert!(out.contains("Basis: observed") && out.contains("Basis: heuristic"));
    insta::assert_snapshot!("program_markdown", out);
}

#[tokio::test]
async fn program_html_and_sarif_include_the_dependencies() {
    let report = program_report().await;
    let html = render(std::slice::from_ref(&report), Format::Html, &opts()).unwrap();
    assert!(html.contains("<h2>Signature dependencies</h2>"));
    let sarif: Value = serde_json::from_str(
        &render(std::slice::from_ref(&report), Format::Sarif, &opts()).unwrap(),
    )
    .unwrap();
    let rule_ids: Vec<&str> = sarif["runs"][0]["results"]
        .as_array()
        .unwrap()
        .iter()
        .map(|r| r["ruleId"].as_str().unwrap())
        .collect();
    assert!(rule_ids.contains(&"LODE-DEP-PRECOMPILE") && rule_ids.contains(&"LODE-DEP-BINARY"));
}

#[tokio::test]
async fn wallet_markdown_snapshot() {
    let out = render(&[report_for(WALLET).await], Format::Markdown, &opts()).unwrap();
    insta::assert_snapshot!("wallet_markdown", out);
}

#[tokio::test]
async fn sarif_validates_against_the_official_schema() {
    let schema: Value =
        serde_json::from_str(&std::fs::read_to_string(SARIF_SCHEMA).unwrap()).unwrap();
    let validator = jsonschema::validator_for(&schema).unwrap();
    let reports = all_reports().await;
    for options in [opts(), opts().with_sarif_artifact_uri("addresses.txt")] {
        let out = render(&reports, Format::Sarif, &options).unwrap();
        let doc: Value = serde_json::from_str(&out).unwrap();
        let errors: Vec<String> = validator.iter_errors(&doc).map(|e| e.to_string()).collect();
        assert!(errors.is_empty(), "SARIF schema errors: {errors:?}");
        assert_eq!(doc["version"], "2.1.0");
    }
}

#[tokio::test]
async fn sarif_has_one_result_per_finding_and_a_rule_for_each() {
    let reports = all_reports().await;
    let findings: usize =
        reports.iter().map(|r| r.findings.len() + r.signature_dependencies.len()).sum();
    let doc: Value =
        serde_json::from_str(&render(&reports, Format::Sarif, &opts()).unwrap()).unwrap();
    let run = &doc["runs"][0];
    let results = run["results"].as_array().unwrap();
    assert_eq!(results.len(), findings);
    let rules: Vec<&str> = run["tool"]["driver"]["rules"]
        .as_array()
        .unwrap()
        .iter()
        .map(|rule| rule["id"].as_str().unwrap())
        .collect();
    for result in results {
        assert!(rules.contains(&result["ruleId"].as_str().unwrap()));
        let is_dependency = result["properties"]["findingId"].as_str().unwrap().contains("-DEP-");
        if !is_dependency {
            assert!(result["properties"]["evidence"].as_array().is_some_and(|e| !e.is_empty()));
        }
    }
}

#[tokio::test]
async fn sarif_levels_follow_the_score_thresholds() {
    let report = report_for(USDC).await;
    let doc: Value = serde_json::from_str(
        &render(std::slice::from_ref(&report), Format::Sarif, &opts()).unwrap(),
    )
    .unwrap();
    for (finding, result) in
        report.findings.iter().zip(doc["runs"][0]["results"].as_array().unwrap())
    {
        let expected = match finding.score.get() {
            7_000.. => "error",
            4_000.. => "warning",
            1.. => "note",
            0 => "none",
        };
        assert_eq!(result["level"], expected, "{}", finding.id);
    }
}

#[tokio::test]
async fn sarif_rejects_unsafe_artifact_paths() {
    let reports = [report_for(USDC).await];
    for bad in ["../x", "/etc/passwd", "https://example.com/x", "a\\b", "a//b", "", "a?b", "a#b"] {
        let options = opts().with_sarif_artifact_uri(bad);
        assert!(
            matches!(
                render(&reports, Format::Sarif, &options),
                Err(ReportError::InvalidArtifactUri(_))
            ),
            "{bad}"
        );
    }
    let ok = opts().with_sarif_artifact_uri("ci/addresses.txt");
    assert!(render(&reports, Format::Sarif, &ok).is_ok());
}

#[tokio::test]
async fn json_is_an_object_for_one_report_and_an_array_in_batch_mode() {
    let report = report_for(USDC).await;
    let single: Value = serde_json::from_str(
        &render(std::slice::from_ref(&report), Format::Json, &opts()).unwrap(),
    )
    .unwrap();
    assert!(single.is_object());
    assert_eq!(single["schema_version"], SCHEMA_VERSION);
    let batch_opts = opts().with_batch(true);
    let batch: Value = serde_json::from_str(
        &render(std::slice::from_ref(&report), Format::Json, &batch_opts).unwrap(),
    )
    .unwrap();
    assert_eq!(batch.as_array().unwrap().len(), 1);
    let round_trip: Report = serde_json::from_value(single).unwrap();
    assert_eq!(round_trip, report);
}

#[tokio::test]
async fn every_format_is_deterministic() {
    let reports = all_reports().await;
    for format in [Format::Json, Format::Markdown, Format::Html, Format::Sarif] {
        assert_eq!(
            render(&reports, format, &opts()).unwrap(),
            render(&reports, format, &opts()).unwrap(),
            "{format:?}"
        );
    }
}

#[test]
fn render_rejects_an_empty_slice() {
    for format in [Format::Json, Format::Markdown, Format::Html, Format::Sarif] {
        assert!(matches!(render(&[], format, &opts()), Err(ReportError::NoReports)));
    }
}

#[tokio::test]
async fn every_format_lists_the_limitations() {
    let report = report_for(USDC).await;
    let needle = "No USD value is shown";
    assert!(report.limitations.iter().any(|l| l.contains(needle)));
    for format in [Format::Json, Format::Markdown, Format::Html] {
        let out = render(std::slice::from_ref(&report), format, &opts()).unwrap();
        assert!(out.contains(needle), "{format:?}");
    }
}

fn hostile_report() -> Report {
    let text = "<script>alert(1)</script> | `x` & \"q\" 'y' [l](http://evil)";
    let key: Address = USDC.parse().unwrap();
    let evidence = Evidence {
        rpc_method: text.to_owned(),
        account: key,
        slot: Slot(1),
        note: text.to_owned(),
    };
    Report {
        schema_version: SCHEMA_VERSION.to_owned(),
        tool_version: text.to_owned(),
        formula_version: "v0.1".to_owned(),
        target: Target { address: key, kind: TargetKind::Unknown, cluster: Cluster::Custom },
        slot: Slot(1),
        findings: vec![Finding {
            id: "LODE-UPG-001".to_owned(),
            authority: Authority {
                role: AuthorityRole::UpgradeAuthority,
                key: Some(key),
                control: ControlStructure::Unknown { reason: text.to_owned() },
                evidence: vec![evidence],
            },
            value: None,
            basis: Basis::Observed,
            score: BasisPoints::new(5_000).unwrap(),
            factors: ScoreFactors {
                role_weight: BasisPoints::new(10_000).unwrap(),
                control_factor: BasisPoints::new(5_000).unwrap(),
                value_factor: BasisPoints::new(10_000).unwrap(),
                value_input: ValueInput::NotApplicable,
            },
        }],
        plan: vec![],
        signature_dependencies: vec![],
        limitations: vec![text.to_owned()],
    }
}

#[test]
fn html_escapes_hostile_text_and_has_no_scripts_or_external_requests() {
    let out = render(&[hostile_report()], Format::Html, &opts()).unwrap();
    assert!(!out.contains("<script"));
    assert!(out.contains("&lt;script&gt;"));
    // Hostile text may appear escaped, but the page itself makes no links or requests.
    assert!(!out.contains("<a ") && !out.contains("src=") && !out.contains("href="));
    assert!(!out.contains("<img") && !out.contains("<link") && !out.contains("<iframe"));
    assert!(out.contains("lang=\"en\""));
}

#[test]
fn markdown_escapes_hostile_text() {
    let out = render(&[hostile_report()], Format::Markdown, &opts()).unwrap();
    // Outside code spans no raw HTML or link syntax survives. Inside a code span it is literal text.
    let outside: String = out
        .split('`')
        .enumerate()
        .filter(|(index, _)| index % 2 == 0)
        .map(|(_, part)| part)
        .collect();
    assert!(!outside.contains("<script>"));
    assert!(!outside.contains("[l](http://evil)"));
    let table_row = out.lines().find(|line| line.starts_with("| LODE-UPG-001")).unwrap();
    // A raw pipe from the text would add a column. Escaped pipes do not.
    assert_eq!(table_row.replace("\\|", "").matches('|').count(), 7);
}

#[tokio::test]
async fn max_score_is_the_highest_finding_score_or_zero() {
    let reports = all_reports().await;
    let expected = reports.iter().flat_map(|r| &r.findings).map(|f| f.score.get()).max().unwrap();
    assert_eq!(max_score(&reports), expected);
    assert!(expected > 0);
    assert_eq!(max_score(&[]), 0);
}
const CBOM_SCHEMA: &str =
    concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/schemas/bom-1.6.schema.json");
const CBOM_SPDX: &str =
    concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/schemas/spdx.schema.json");
const CBOM_JSF: &str =
    concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/schemas/jsf-0.82.schema.json");
fn read_json(path: &str) -> Value {
    serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap()
}
fn cbom_validator() -> jsonschema::Validator {
    let resource = |path: &str| jsonschema::Resource::from_contents(read_json(path)).unwrap();
    jsonschema::options()
        .with_resource("http://cyclonedx.org/schema/spdx.schema.json", resource(CBOM_SPDX))
        .with_resource("http://cyclonedx.org/schema/jsf-0.82.schema.json", resource(CBOM_JSF))
        .build(&read_json(CBOM_SCHEMA))
        .unwrap()
}
#[tokio::test]
async fn cbom_validates_against_the_official_cyclonedx_1_6_schema() {
    let validator = cbom_validator();
    let reports = all_reports().await;
    let out = render(&reports, Format::Cbom, &opts()).unwrap();
    let doc: Value = serde_json::from_str(&out).unwrap();
    let errors: Vec<String> = validator.iter_errors(&doc).map(|e| e.to_string()).collect();
    assert!(errors.is_empty(), "CBOM schema errors: {errors:?}");
    assert_eq!(doc["bomFormat"], "CycloneDX");
    assert_eq!(doc["specVersion"], "1.6");
}
#[tokio::test]
async fn cbom_has_no_clock_or_random_serial_so_output_is_reproducible() {
    let reports = all_reports().await;
    let first = render(&reports, Format::Cbom, &opts()).unwrap();
    let second = render(&reports, Format::Cbom, &opts()).unwrap();
    assert_eq!(first, second);
    let doc: Value = serde_json::from_str(&first).unwrap();
    assert!(doc.get("serialNumber").is_none());
    assert!(doc["metadata"].get("timestamp").is_none());
}
#[tokio::test]
async fn cbom_makes_one_key_asset_per_distinct_ed25519_key_and_never_for_a_pda() {
    let reports = all_reports().await;
    let doc: Value =
        serde_json::from_str(&render(&reports, Format::Cbom, &opts()).unwrap()).unwrap();
    let components = doc["components"].as_array().unwrap();
    let key_refs: Vec<&str> = components
        .iter()
        .filter_map(|c| c["bom-ref"].as_str())
        .filter(|r| r.starts_with("lodemap:key:"))
        .collect();
    let mut expected = std::collections::BTreeSet::new();
    for finding in reports.iter().flat_map(|r| r.findings.iter()) {
        match &finding.authority.control {
            ControlStructure::DirectKey => {
                expected.insert(format!("lodemap:key:{}", finding.authority.key.unwrap()));
            }
            ControlStructure::SplMultisig { members, .. } => {
                for member in members {
                    if member.class == lodemap_core::model::AuthorityClass::DirectKey {
                        expected.insert(format!("lodemap:key:{}", member.key));
                    }
                }
            }
            _ => {}
        }
    }
    assert_ne!(expected.len(), 0, "fixtures should contain at least one Ed25519 key");
    let found: std::collections::BTreeSet<String> =
        key_refs.iter().map(|r| (*r).to_owned()).collect();
    assert_eq!(found, expected);
    assert_eq!(key_refs.len(), expected.len(), "a key must appear once");
}
#[tokio::test]
async fn cbom_dependencies_point_only_at_components_that_exist() {
    let reports = all_reports().await;
    let doc: Value =
        serde_json::from_str(&render(&reports, Format::Cbom, &opts()).unwrap()).unwrap();
    let refs: std::collections::BTreeSet<&str> = doc["components"]
        .as_array()
        .unwrap()
        .iter()
        .map(|c| c["bom-ref"].as_str().unwrap())
        .collect();
    for dependency in doc["dependencies"].as_array().unwrap() {
        assert!(refs.contains(dependency["ref"].as_str().unwrap()));
        for target in dependency["dependsOn"].as_array().unwrap() {
            assert!(refs.contains(target.as_str().unwrap()), "dangling {target}");
        }
    }
}
#[tokio::test]
async fn cbom_records_ed25519_as_quantum_level_zero() {
    let doc: Value =
        serde_json::from_str(&render(&[report_for(USDC).await], Format::Cbom, &opts()).unwrap())
            .unwrap();
    let algorithm = doc["components"]
        .as_array()
        .unwrap()
        .iter()
        .find(|c| c["bom-ref"] == "lodemap:algorithm:ed25519")
        .unwrap();
    let props = &algorithm["cryptoProperties"]["algorithmProperties"];
    assert_eq!(props["nistQuantumSecurityLevel"], 0);
    assert_eq!(props["classicalSecurityLevel"], 128);
}
#[tokio::test]
async fn usdc_cbom_snapshot() {
    let out = render(&[report_for(USDC).await], Format::Cbom, &opts()).unwrap();
    insta::assert_snapshot!("usdc_cbom", out);
}
#[tokio::test]
async fn cbom_schema_check_rejects_a_broken_document() {
    let validator = cbom_validator();
    let out = render(&[report_for(USDC).await], Format::Cbom, &opts()).unwrap();
    let mut doc: Value = serde_json::from_str(&out).unwrap();
    doc["components"][0]["type"] = Value::String("not-a-component-type".to_owned());
    assert!(!validator.is_valid(&doc));
    doc["components"][0]["type"] = Value::String("data".to_owned());
    doc.as_object_mut().unwrap().remove("specVersion");
    assert!(!validator.is_valid(&doc));
}
