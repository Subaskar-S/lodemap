//! Contract tests for the PQ lab document: the committed JSON Schema and the serialised shape.
//!
//! Regenerate the schema with `LODEMAP_UPDATE_SCHEMA=1 cargo test -p lodemap-pq --test lab_contract`.
// Tests may unwrap: a failure is the desired outcome.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::indexing_slicing)]

use lodemap_pq::{LAB_SCHEMA_VERSION, LabData, bench_report, lab_data};
use serde_json::Value;

const SCHEMA_PATH: &str =
    concat!(env!("CARGO_MANIFEST_DIR"), "/../../docs/schema/pq-lab.schema.json");

fn generated_schema() -> String {
    let schema = schemars::schema_for!(LabData);
    let mut text = serde_json::to_string_pretty(&schema).unwrap();
    text.push('\n');
    text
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
        "docs/schema/pq-lab.schema.json is out of date; run with LODEMAP_UPDATE_SCHEMA=1"
    );
}

#[test]
fn lab_document_without_timings_serialises_with_null_bench() {
    let json: Value = serde_json::to_value(lab_data(None).unwrap()).unwrap();
    assert_eq!(json["schema_version"], LAB_SCHEMA_VERSION);
    assert_eq!(json["bench"], Value::Null);
    assert_eq!(json["sizes"].as_array().unwrap().len(), 4);
    assert!(json["sizes"].as_array().unwrap().iter().all(|row| row["matches_standard"] == true));
}

#[test]
fn every_fit_table_carries_the_modelling_notice() {
    let json: Value = serde_json::to_value(lab_data(None).unwrap()).unwrap();
    for table in json["fits"].as_array().unwrap() {
        assert!(table["notice"].as_str().unwrap().contains("not a Solana specification"));
    }
}

#[test]
fn timings_record_machine_build_and_libraries() {
    let report = bench_report(1, "test machine".to_owned(), false).unwrap();
    let json: Value = serde_json::to_value(&report).unwrap();
    assert_eq!(json["build"], "debug");
    assert_eq!(json["machine"], "test machine");
    assert_eq!(json["iterations"], 1);
    assert_eq!(json["libraries"].as_array().unwrap().len(), 4);
    for row in json["rows"].as_array().unwrap() {
        let keygen = &row["keygen"];
        assert!(keygen["min_ns"].as_u64().unwrap() <= keygen["median_ns"].as_u64().unwrap());
        assert!(keygen["median_ns"].as_u64().unwrap() <= keygen["max_ns"].as_u64().unwrap());
    }
}
