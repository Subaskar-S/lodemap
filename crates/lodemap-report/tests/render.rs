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
use lodemap_core::scan::scan;
use lodemap_report::{Format, RenderOptions, ReportError, max_score, render};
use serde_json::Value;

const FIXTURES: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/mainnet");
const SARIF_SCHEMA: &str =
    concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/schemas/sarif-schema-2.1.0.json");

const USDC: &str = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const JUPITER: &str = "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4";
const WALLET: &str = "5eosrve6LktMZgVNszYzebgmmC7BjLK8NoWyRQtcmGTF";
const STAKE: &str = "BgKUXdS29YcHCFrPm5M8oLHiTzZaMDjsebggjoaQ6KFL";

async fn report_for(address: &str) -> Report {
    let dirs = [format!("{FIXTURES}/2026-12-12"), format!("{FIXTURES}/2026-12-13")];
    let rpc = Rpc::new(FixtureTransport::from_dirs(&dirs).unwrap());
    let result = scan(&rpc, &address.parse().unwrap(), Cluster::MainnetBeta).await.unwrap();
    build_report(&result, "0.0.0")
}

async fn all_reports() -> Vec<Report> {
    let mut reports = Vec::new();
    for address in [USDC, JUPITER, WALLET, STAKE] {
        reports.push(report_for(address).await);
    }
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
    let findings: usize = reports.iter().map(|r| r.findings.len()).sum();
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
        assert!(result["properties"]["evidence"].as_array().is_some_and(|e| !e.is_empty()));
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
