//! End-to-end checks of the `lodemap pq` commands through the real binary.
#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::process::{Command, Output};

fn run(args: &[&str]) -> Output {
    Command::new(env!("CARGO_BIN_EXE_lodemap")).args(args).output().unwrap()
}

fn stdout(out: &Output) -> String {
    String::from_utf8(out.stdout.clone()).unwrap()
}

#[test]
fn pq_sizes_prints_standard_sizes() {
    let out = run(&["pq", "sizes"]);
    assert!(out.status.success());
    let text = stdout(&out);
    for expected in ["ML-DSA-44", "2420", "1312", "7856", "Falcon-512 (draft)", "666", "897"] {
        assert!(text.contains(expected), "missing {expected}");
    }
}

#[test]
fn pq_lab_prints_one_json_document_without_timings_by_default() {
    let out = run(&["pq", "lab"]);
    assert!(out.status.success());
    let json: serde_json::Value = serde_json::from_str(&stdout(&out)).unwrap();
    assert_eq!(json["sizes"].as_array().unwrap().len(), 4);
    assert_eq!(json["bench"], serde_json::Value::Null);
}

#[test]
fn pq_lab_rejects_zero_iterations() {
    let out = run(&["pq", "lab", "--bench-iterations", "0"]);
    assert!(!out.status.success());
}

#[test]
fn pq_fit_example_shows_models_and_the_notice() {
    let out = run(&["pq", "fit", "--example", "sol-transfer"]);
    assert!(out.status.success());
    let text = stdout(&out);
    assert!(text.contains("2576"), "ML-DSA-44 model A v1 size");
    assert!(text.contains("not a Solana specification"));
}

#[test]
fn pq_fit_json_is_valid_and_carries_the_notice() {
    let out = run(&["pq", "fit", "--example", "sol-transfer", "--json"]);
    assert!(out.status.success());
    let value: serde_json::Value = serde_json::from_str(&stdout(&out)).unwrap();
    let table = value.as_array().unwrap().first().unwrap();
    assert!(table["notice"].as_str().unwrap().contains("not a Solana specification"));
    assert_eq!(table["rows"].as_array().unwrap().len(), 10);
}

#[test]
fn pq_fit_unknown_example_fails_and_lists_names() {
    let out = run(&["pq", "fit", "--example", "nope"]);
    assert!(!out.status.success());
    let err = String::from_utf8(out.stderr).unwrap();
    assert!(err.contains("sol-transfer"), "error should list available examples: {err}");
}

#[test]
fn pq_fit_missing_template_file_fails_with_path() {
    let out = run(&["pq", "fit", "--template", "/nonexistent/template.json"]);
    assert!(!out.status.success());
    assert!(String::from_utf8(out.stderr).unwrap().contains("/nonexistent/template.json"));
}

#[test]
fn fixtures_record_rejects_an_invalid_address_without_network_access() {
    let out = run(&["fixtures", "record", "not-an-address", "--out", "/tmp/lodemap-never-written"]);
    assert!(!out.status.success());
    let err = String::from_utf8(out.stderr).unwrap();
    assert!(err.contains("not a valid Solana address"), "{err}");
    assert!(!std::path::Path::new("/tmp/lodemap-never-written").exists());
}

#[test]
fn fixtures_record_refuses_a_plain_http_endpoint() {
    let out = run(&[
        "fixtures",
        "record",
        "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
        "--out",
        "/tmp/lodemap-never-written-2",
        "--rpc",
        "http://example.invalid",
    ]);
    assert!(!out.status.success());
    let err = String::from_utf8(out.stderr).unwrap();
    assert!(err.contains("https://"), "{err}");
    assert!(!std::path::Path::new("/tmp/lodemap-never-written-2").exists());
}
