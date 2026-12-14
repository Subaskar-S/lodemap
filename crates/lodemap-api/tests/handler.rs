//! The scan endpoint against recorded accounts and canned failures. No network.
#![allow(
    clippy::unwrap_used,
    clippy::expect_used,
    clippy::indexing_slicing,
    clippy::unused_async_trait_impl
)]

use lodemap_api::{
    ApiCluster, ApiResponse, DataMode, Gate, MAX_BODY_BYTES, authorize, handle_scan,
};
use lodemap_core::rpc::{FixtureTransport, RpcError, Transport};
use serde_json::{Value, json};
use std::time::Duration;

const FIXTURES: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/mainnet");
const WALLET: &str = "5eosrve6LktMZgVNszYzebgmmC7BjLK8NoWyRQtcmGTF";
const OTHER: &str = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

fn gate() -> Gate {
    Gate::new(2, Duration::from_secs(5))
}

fn request(address: &str, cluster: &str) -> Vec<u8> {
    json!({ "address": address, "cluster": cluster }).to_string().into_bytes()
}

fn fixtures() -> Result<FixtureTransport, RpcError> {
    FixtureTransport::from_dirs(&[
        format!("{FIXTURES}/2026-12-12"),
        format!("{FIXTURES}/2026-12-13"),
    ])
}

/// A transport that answers every call the same way.
struct Canned(Result<Value, RpcError>);

impl Transport for Canned {
    async fn call(&self, _method: &str, _params: &Value) -> Result<Value, RpcError> {
        self.0.clone()
    }
}

/// A transport that never answers.
struct Silent;

impl Transport for Silent {
    async fn call(&self, _method: &str, _params: &Value) -> Result<Value, RpcError> {
        std::future::pending().await
    }
}

async fn with_canned(result: Result<Value, RpcError>) -> ApiResponse {
    handle_scan(&request(WALLET, "mainnet-beta"), &gate(), DataMode::Recorded, |_| {
        Ok(Canned(result))
    })
    .await
}

fn message(response: &ApiResponse) -> String {
    let body: Value = serde_json::from_str(&response.body).unwrap();
    body["message"].as_str().unwrap().to_owned()
}

#[tokio::test]
async fn a_recorded_wallet_returns_a_report_with_the_declared_data_mode() {
    let response =
        handle_scan(&request(WALLET, "mainnet-beta"), &gate(), DataMode::Recorded, |_| fixtures())
            .await;
    assert_eq!(response.status, 200, "{}", response.body);
    assert_eq!(response.data_mode, Some(DataMode::Recorded));
    let report: Value = serde_json::from_str(&response.body).unwrap();
    assert_eq!(report["target"]["address"], WALLET);
    assert!(report["schema_version"].is_string());
    assert!(report["findings"].is_array());
}

#[tokio::test]
async fn the_cluster_reaches_the_transport_factory() {
    let mut seen = None;
    let _ = handle_scan(&request(WALLET, "devnet"), &gate(), DataMode::Recorded, |cluster| {
        seen = Some(cluster);
        fixtures()
    })
    .await;
    assert_eq!(seen, Some(ApiCluster::Devnet));
}

#[tokio::test]
async fn a_body_that_is_not_json_is_a_400() {
    let response = handle_scan(b"nope", &gate(), DataMode::Recorded, |_| fixtures()).await;
    assert_eq!(response.status, 400);
    assert!(message(&response).contains("JSON"));
}

#[tokio::test]
async fn unknown_fields_and_unknown_clusters_are_a_400() {
    let extra = json!({ "address": WALLET, "cluster": "devnet", "rpc": "https://evil.test" });
    let response =
        handle_scan(extra.to_string().as_bytes(), &gate(), DataMode::Recorded, |_| fixtures())
            .await;
    assert_eq!(response.status, 400);
    let custom =
        handle_scan(&request(WALLET, "custom"), &gate(), DataMode::Recorded, |_| fixtures()).await;
    assert_eq!(custom.status, 400);
}

#[tokio::test]
async fn an_invalid_address_is_a_400_that_says_why() {
    let response =
        handle_scan(&request("abc", "mainnet-beta"), &gate(), DataMode::Recorded, |_| fixtures())
            .await;
    assert_eq!(response.status, 400);
    assert!(message(&response).contains("address"));
}

#[tokio::test]
async fn a_body_over_the_limit_is_a_400() {
    let big = vec![b' '; MAX_BODY_BYTES + 1];
    let response = handle_scan(&big, &gate(), DataMode::Recorded, |_| fixtures()).await;
    assert_eq!(response.status, 400);
}

#[tokio::test]
async fn a_missing_account_is_a_404() {
    let response =
        with_canned(Ok(json!({"result": {"context": {"slot": 5}, "value": null}}))).await;
    assert_eq!(response.status, 404);
    assert!(response.data_mode.is_none());
}

#[tokio::test]
async fn an_rpc_rate_limit_is_a_429_with_a_wait_time() {
    let response = with_canned(Err(RpcError::Http { status: 429, attempts: 4 })).await;
    assert_eq!(response.status, 429);
    assert_eq!(response.retry_after, Some(10));
}

#[tokio::test]
async fn an_rpc_timeout_is_a_504_and_other_rpc_failures_are_a_502() {
    assert_eq!(with_canned(Err(RpcError::Timeout(20_000))).await.status, 504);
    assert_eq!(with_canned(Err(RpcError::Network("down".to_owned()))).await.status, 502);
    assert_eq!(with_canned(Err(RpcError::Http { status: 500, attempts: 4 })).await.status, 502);
}

#[tokio::test]
async fn a_bad_transport_configuration_is_a_500() {
    let response = handle_scan(&request(OTHER, "mainnet-beta"), &gate(), DataMode::Live, |_| {
        Err::<Silent, _>(RpcError::Config("bad".to_owned()))
    })
    .await;
    assert_eq!(response.status, 500);
}

#[tokio::test]
async fn a_busy_gate_is_a_429_and_never_touches_the_network() {
    let closed = Gate::new(0, Duration::from_secs(5));
    let response = handle_scan(&request(WALLET, "mainnet-beta"), &closed, DataMode::Live, |_| {
        Err::<Silent, _>(RpcError::Config("must not be built".to_owned()))
    })
    .await;
    assert_eq!(response.status, 429);
    assert_eq!(response.retry_after, Some(3));
}

#[tokio::test]
async fn a_scan_that_never_finishes_is_stopped_with_a_504() {
    let quick = Gate::new(1, Duration::from_millis(50));
    let response =
        handle_scan(&request(WALLET, "mainnet-beta"), &quick, DataMode::Live, |_| Ok(Silent)).await;
    assert_eq!(response.status, 504);
}

#[test]
fn the_right_bearer_token_is_accepted() {
    assert!(authorize(Some("Bearer s3cret"), Some("s3cret")).is_ok());
}

#[test]
fn a_missing_wrong_or_malformed_token_is_a_401() {
    for header in
        [None, Some("Bearer wrong"), Some("s3cret"), Some("Basic s3cret"), Some("Bearer ")]
    {
        let refusal = authorize(header, Some("s3cret")).unwrap_err();
        assert_eq!(refusal.status, 401, "{header:?}");
    }
}

#[test]
fn an_unset_or_empty_secret_refuses_everyone_with_a_503() {
    for expected in [None, Some(""), Some("   ")] {
        let refusal = authorize(Some("Bearer anything"), expected).unwrap_err();
        assert_eq!(refusal.status, 503, "{expected:?}");
        assert!(authorize(None, expected).is_err());
    }
}
async fn recorded_in(format: &str) -> ApiResponse {
    let body = json!({ "address": WALLET, "cluster": "mainnet-beta", "format": format });
    handle_scan(body.to_string().as_bytes(), &gate(), DataMode::Recorded, |_| fixtures()).await
}
#[tokio::test]
async fn the_default_format_is_json() {
    let response =
        handle_scan(&request(WALLET, "mainnet-beta"), &gate(), DataMode::Recorded, |_| fixtures())
            .await;
    assert_eq!(response.content_type, "application/json");
    assert!(serde_json::from_str::<Value>(&response.body).is_ok());
}
#[tokio::test]
async fn each_format_has_its_content_type_and_content() {
    let json_report = recorded_in("json").await;
    assert_eq!(json_report.content_type, "application/json");
    let markdown = recorded_in("markdown").await;
    assert_eq!(markdown.status, 200, "{}", markdown.body);
    assert_eq!(markdown.content_type, "text/markdown; charset=utf-8");
    assert!(markdown.body.contains(WALLET));
    let html = recorded_in("html").await;
    assert_eq!(html.content_type, "text/html; charset=utf-8");
    assert!(html.body.starts_with("<!DOCTYPE html>") || html.body.starts_with("<!doctype html>"));
    let sarif: Value = serde_json::from_str(&recorded_in("sarif").await.body).unwrap();
    assert_eq!(sarif["version"], "2.1.0");
    let cbom: Value = serde_json::from_str(&recorded_in("cbom").await.body).unwrap();
    assert_eq!(cbom["bomFormat"], "CycloneDX");
}
#[tokio::test]
async fn an_unknown_format_is_a_400_and_errors_stay_json() {
    let response = recorded_in("pdf").await;
    assert_eq!(response.status, 400);
    assert_eq!(response.content_type, "application/json");
    assert!(message(&response).contains("format"));
}
