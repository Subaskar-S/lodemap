//! End-to-end checks of `lodemap scan` through the real binary, offline, from recorded fixtures.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::indexing_slicing)]
use serde_json::Value;
use std::process::{Command, Output};

const FIXTURES: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/mainnet");
const USDC: &str = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const JUPITER: &str = "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4";
/// Valid address that is not in the fixtures, so the replay fails for it.
const NOT_RECORDED: &str = "11111111111111111111111111111111";

fn scan(args: &[&str]) -> Output {
    let day1 = format!("{FIXTURES}/2026-12-12");
    let day2 = format!("{FIXTURES}/2026-12-13");
    Command::new(env!("CARGO_BIN_EXE_lodemap"))
        .arg("scan")
        .args(args)
        .args(["--fixtures", &day1, "--fixtures", &day2])
        .env_remove("LODEMAP_RPC_URL")
        .output()
        .unwrap()
}

fn stdout(out: &Output) -> String {
    String::from_utf8(out.stdout.clone()).unwrap()
}

fn stderr(out: &Output) -> String {
    String::from_utf8(out.stderr.clone()).unwrap()
}

fn code(out: &Output) -> i32 {
    out.status.code().unwrap()
}

#[test]
fn scan_markdown_is_the_default_and_says_it_is_an_offline_replay() {
    let out = scan(&[USDC]);
    assert_eq!(code(&out), 0, "{}", stderr(&out));
    let text = stdout(&out);
    assert!(text.starts_with("# Lodemap report for"));
    assert!(text.contains("LODE-MINT-001"));
    assert!(text.contains("Offline replay"));
    insta::assert_snapshot!("scan_usdc_markdown", text);
}

#[test]
fn scan_json_is_one_object_for_one_address() {
    let out = scan(&[USDC, "--format", "json"]);
    assert_eq!(code(&out), 0);
    let doc: Value = serde_json::from_str(&stdout(&out)).unwrap();
    assert_eq!(doc["target"]["address"], USDC);
    assert_eq!(doc["formula_version"], "v0.1");
    assert_eq!(doc["findings"][0]["score"], 7650);
}

#[test]
fn scan_sarif_has_the_sarif_version() {
    let out = scan(&[USDC, "--format", "sarif", "--sarif-artifact", "addresses.txt"]);
    assert_eq!(code(&out), 0);
    let doc: Value = serde_json::from_str(&stdout(&out)).unwrap();
    assert_eq!(doc["version"], "2.1.0");
    assert_eq!(
        doc["runs"][0]["results"][0]["locations"][0]["physicalLocation"]["artifactLocation"]["uri"],
        "addresses.txt"
    );
}

#[test]
fn fail_on_sets_exit_code_one_only_when_a_finding_reaches_the_threshold() {
    // The highest USDC score is 76.5.
    assert_eq!(code(&scan(&[USDC, "--fail-on", "76"])), 1);
    assert_eq!(code(&scan(&[USDC, "--fail-on", "77"])), 0);
    assert_eq!(code(&scan(&[USDC])), 0);
}

#[test]
fn list_scan_keeps_input_order_and_emits_a_json_array() {
    let dir = tempfile::tempdir().unwrap();
    let list = dir.path().join("addresses.txt");
    std::fs::write(&list, format!("# targets\n{JUPITER}\n{USDC}\n")).unwrap();
    let out = scan(&["--list", list.to_str().unwrap(), "--format", "json", "--concurrency", "2"]);
    assert_eq!(code(&out), 0, "{}", stderr(&out));
    let doc: Value = serde_json::from_str(&stdout(&out)).unwrap();
    let targets: Vec<&str> =
        doc.as_array().unwrap().iter().map(|r| r["target"]["address"].as_str().unwrap()).collect();
    assert_eq!(targets, [JUPITER, USDC]);
    insta::assert_snapshot!("scan_list_json", stdout(&out));
}

#[test]
fn list_scan_with_one_failure_writes_the_rest_and_exits_two() {
    let dir = tempfile::tempdir().unwrap();
    let list = dir.path().join("addresses.txt");
    std::fs::write(&list, format!("{NOT_RECORDED}\n{USDC}\n")).unwrap();
    let out = scan(&["--list", list.to_str().unwrap(), "--format", "json", "--fail-on", "1"]);
    assert_eq!(code(&out), 2, "error takes precedence over --fail-on");
    assert!(stderr(&out).contains(NOT_RECORDED));
    let doc: Value = serde_json::from_str(&stdout(&out)).unwrap();
    assert_eq!(doc.as_array().unwrap().len(), 1);
}

#[test]
fn out_writes_the_report_to_a_file_and_not_to_stdout() {
    let dir = tempfile::tempdir().unwrap();
    let file = dir.path().join("report.html");
    let out = scan(&[USDC, "--format", "html", "--out", file.to_str().unwrap()]);
    assert_eq!(code(&out), 0);
    assert_eq!(stdout(&out), "");
    let html = std::fs::read_to_string(&file).unwrap();
    assert!(html.starts_with("<!doctype html>"));
}

#[test]
fn errors_exit_with_code_two_and_a_message() {
    let invalid = scan(&["not-an-address"]);
    assert_eq!(code(&invalid), 2);
    assert!(stderr(&invalid).contains("not a valid Solana address"));
    let unrecorded = scan(&[NOT_RECORDED]);
    assert_eq!(code(&unrecorded), 2);
    assert!(stderr(&unrecorded).contains("no address could be scanned"));
    assert_eq!(code(&scan(&["--list", "/definitely/not/here.txt"])), 2);
}

#[test]
fn argument_mistakes_are_rejected() {
    // No address and no list.
    assert_ne!(code(&scan(&[])), 0);
    // Address and list together.
    assert_ne!(code(&scan(&[USDC, "--list", "x.txt"])), 0);
    // Out-of-range values.
    assert_ne!(code(&scan(&[USDC, "--fail-on", "0"])), 0);
    assert_ne!(code(&scan(&[USDC, "--fail-on", "101"])), 0);
    assert_ne!(code(&scan(&[USDC, "--concurrency", "17"])), 0);
}

#[test]
fn scan_help_snapshot() {
    let out =
        Command::new(env!("CARGO_BIN_EXE_lodemap")).args(["scan", "--help"]).output().unwrap();
    assert_eq!(code(&out), 0);
    insta::assert_snapshot!("scan_help", stdout(&out));
}
