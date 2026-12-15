//! The `OpenAPI` document against the committed copy and against the handler's real answers.
//!
//! Regenerate the copy with `LODEMAP_UPDATE_SCHEMA=1 cargo test -p lodemap-api --test openapi_contract`.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::indexing_slicing)]
use lodemap_api::{API_SCHEMA_VERSION, DataMode, Gate, handle_scan, openapi_document};
use lodemap_core::rpc::{FixtureTransport, RpcError};
use serde_json::{Value, json};
use std::collections::BTreeSet;
use std::time::Duration;

const PATH: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../docs/schema/openapi.json");
const FIXTURES: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/mainnet");
const WALLET: &str = "5eosrve6LktMZgVNszYzebgmmC7BjLK8NoWyRQtcmGTF";

fn committed_text() -> String {
    let mut text = serde_json::to_string_pretty(&openapi_document()).unwrap();
    text.push('\n');
    text
}

#[test]
fn the_committed_openapi_document_matches_the_rust_types() {
    let fresh = committed_text();
    if std::env::var_os("LODEMAP_UPDATE_SCHEMA").is_some() {
        std::fs::write(PATH, &fresh).unwrap();
    }
    let committed = std::fs::read_to_string(PATH).unwrap();
    assert_eq!(
        committed, fresh,
        "docs/schema/openapi.json is out of date; regenerate with LODEMAP_UPDATE_SCHEMA=1"
    );
}

fn collect_refs(value: &Value, found: &mut BTreeSet<String>) {
    match value {
        Value::Object(map) => {
            for (key, inner) in map {
                if key == "$ref" {
                    found.insert(inner.as_str().unwrap().to_owned());
                } else {
                    collect_refs(inner, found);
                }
            }
        }
        Value::Array(items) => items.iter().for_each(|item| collect_refs(item, found)),
        _ => {}
    }
}

#[test]
fn every_reference_resolves_inside_the_document() {
    let document = openapi_document();
    let mut refs = BTreeSet::new();
    collect_refs(&document, &mut refs);
    assert_ne!(refs.len(), 0);
    for reference in refs {
        let pointer = reference.strip_prefix('#').unwrap();
        assert!(document.pointer(pointer).is_some(), "{reference} does not resolve");
    }
}

#[test]
fn the_document_is_openapi_3_1_for_one_post_path_with_a_bearer_scheme() {
    let document = openapi_document();
    assert_eq!(document["openapi"], "3.1.0");
    assert_eq!(document["info"]["version"], API_SCHEMA_VERSION);
    let paths = document["paths"].as_object().unwrap();
    assert_eq!(paths.keys().collect::<Vec<_>>(), ["/scan"]);
    assert!(paths["/scan"]["post"].is_object());
    assert_eq!(document["components"]["securitySchemes"]["bearer"]["scheme"], "bearer");
}

#[test]
fn the_request_schema_refuses_unknown_fields_and_lists_the_formats() {
    let schemas = &openapi_document()["components"]["schemas"];
    let request = &schemas["ScanRequest"];
    assert_eq!(request["additionalProperties"], false);
    let required: Vec<&str> =
        request["required"].as_array().unwrap().iter().map(|v| v.as_str().unwrap()).collect();
    assert_eq!(required, ["address", "cluster"]);
    assert_eq!(
        consts(&schemas["ApiFormat"]),
        BTreeSet::from(["json", "markdown", "html", "sarif", "cbom"])
    );
    assert_eq!(consts(&schemas["ApiCluster"]), BTreeSet::from(["mainnet-beta", "devnet"]));
}

/// The values of a string enum that `schemars` writes as `oneOf` of `const`.
fn consts(schema: &Value) -> BTreeSet<&str> {
    schema["oneOf"].as_array().unwrap().iter().map(|v| v["const"].as_str().unwrap()).collect()
}

/// A status the handler really answers must be documented. Checked against real responses so the
/// document cannot list statuses the code never sends, or miss one it does.
#[tokio::test]
async fn statuses_the_handler_sends_are_documented() {
    let document = openapi_document();
    let documented: BTreeSet<String> = document["paths"]["/scan"]["post"]["responses"]
        .as_object()
        .unwrap()
        .keys()
        .cloned()
        .collect();
    let gate = Gate::new(2, Duration::from_secs(5));
    let fixtures = || {
        FixtureTransport::from_dirs(&[
            format!("{FIXTURES}/2026-12-12"),
            format!("{FIXTURES}/2026-12-13"),
        ])
    };
    let ok = json!({ "address": WALLET, "cluster": "mainnet-beta" }).to_string();
    let bad_format = json!({ "address": WALLET, "cluster": "devnet", "format": "pdf" }).to_string();
    let bad_address = json!({ "address": "nope", "cluster": "devnet" }).to_string();
    let mut seen = BTreeSet::new();
    for body in [ok, bad_format, bad_address, "{".to_owned()] {
        let response =
            handle_scan(body.as_bytes(), &gate, DataMode::Recorded, |_| -> Result<_, RpcError> {
                fixtures()
            })
            .await;
        seen.insert(response.status.to_string());
    }
    for status in ["200", "400"] {
        assert!(seen.contains(status), "the test did not reach {status}");
    }
    for status in &seen {
        assert!(documented.contains(status), "status {status} is sent but not documented");
    }
    for status in ["200", "400", "401", "404", "405", "422", "429", "500", "502", "503", "504"] {
        assert!(documented.contains(status), "status {status} is not documented");
    }
}
