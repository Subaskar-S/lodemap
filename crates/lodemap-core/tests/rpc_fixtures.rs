//! The RPC client against recorded mainnet fixtures and canned responses.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::indexing_slicing)]

use lodemap_core::model::{Address, Slot};
use lodemap_core::rpc::{DataSlice, FixtureTransport, Rpc, RpcClient, RpcError, Transport};
use serde_json::{Value, json};

const FIXTURES: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/mainnet");
const TOKEN_PROGRAM: &str = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

fn addr(text: &str) -> Address {
    text.parse().unwrap()
}

fn rpc() -> Rpc<FixtureTransport> {
    let dirs = [format!("{FIXTURES}/2026-12-12"), format!("{FIXTURES}/2026-12-13")];
    // The two recordings both contain a getSlot request with identical parameters.
    // Load only the first for slot tests, and the second for the new accounts.
    let transport = FixtureTransport::from_dirs(&[dirs[0].clone()]).unwrap();
    Rpc::new(transport)
}

fn fixture_json(dir: &str, file: &str) -> Value {
    let path = format!("{FIXTURES}/{dir}/{file}");
    serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap()
}

#[tokio::test]
async fn get_slot_matches_the_recorded_slot() {
    let expected = fixture_json("2026-12-12", "get_slot_finalized.json")["response"]["result"]
        .as_u64()
        .unwrap();
    assert_eq!(rpc().get_slot().await.unwrap(), Slot(expected));
}

#[tokio::test]
async fn get_account_usdc_mint_returns_token_program_account() {
    let response = rpc()
        .get_account(&addr("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"), None)
        .await
        .unwrap();
    let expected_slot = fixture_json("2026-12-12", "usdc_mint_base64.json")["response"]["result"]
        ["context"]["slot"]
        .as_u64()
        .unwrap();
    assert_eq!(response.slot, Slot(expected_slot));
    let account = response.value.unwrap();
    assert_eq!(account.owner, addr(TOKEN_PROGRAM));
    assert_eq!(account.data.len(), 82);
    assert!(!account.executable);
}

#[tokio::test]
async fn get_account_with_slice_returns_only_the_slice() {
    let header = rpc()
        .get_account(
            &addr("4Ec7ZxZS6Sbdg5UGSLHbAnM7GQHp2eFd4KYWRexAipQT"),
            Some(DataSlice { offset: 0, length: 45 }),
        )
        .await
        .unwrap()
        .value
        .unwrap();
    assert_eq!(header.data.len(), 45);
    let empty = rpc()
        .get_account(
            &addr("CvQZZ23qYDWF2RUpxYJ8y9K4skmuvYEEjH7fK58jtipQ"),
            Some(DataSlice { offset: 0, length: 0 }),
        )
        .await
        .unwrap()
        .value
        .unwrap();
    assert_eq!(empty.data.len(), 0);
    assert_eq!(empty.owner, addr("11111111111111111111111111111111"));
}

#[tokio::test]
async fn get_token_accounts_by_owner_returns_all_recorded_accounts() {
    let transport = FixtureTransport::from_dirs(&[format!("{FIXTURES}/2026-12-13")]).unwrap();
    let rpc = Rpc::new(transport);
    let wallet = addr("5eosrve6LktMZgVNszYzebgmmC7BjLK8NoWyRQtcmGTF");
    let response = rpc.get_token_accounts_by_owner(&wallet, &addr(TOKEN_PROGRAM)).await.unwrap();
    assert_eq!(response.value.len(), 58);
    for token in &response.value {
        assert_eq!(token.account.data.len(), 165);
        assert_eq!(token.account.owner, addr(TOKEN_PROGRAM));
    }
}

#[tokio::test]
async fn unrecorded_request_fails_with_no_fixture() {
    let error =
        rpc().get_account(&addr("11111111111111111111111111111111"), None).await.unwrap_err();
    assert!(matches!(error, RpcError::NoFixture { .. }), "{error:?}");
}

#[test]
fn fixtures_recording_the_same_request_are_rejected() {
    let doc = json!({"request": {"method": "getSlot", "params": []}, "response": {"result": 1}});
    let error = FixtureTransport::from_documents(vec![
        ("a.json".to_owned(), doc.clone()),
        ("b.json".to_owned(), doc),
    ])
    .unwrap_err();
    assert!(matches!(error, RpcError::Config(m) if m.contains("a.json")));
}

#[test]
fn fixture_without_response_is_rejected() {
    let doc = json!({"request": {"method": "getSlot", "params": []}});
    assert!(FixtureTransport::from_documents(vec![("x.json".to_owned(), doc)]).is_err());
}

#[test]
fn missing_fixture_directory_is_a_clear_error() {
    let error = FixtureTransport::from_dirs(&["/nonexistent/fixtures"]).unwrap_err();
    assert!(matches!(error, RpcError::Config(m) if m.contains("/nonexistent/fixtures")));
}

/// Returns one canned document for every request.
struct Canned(Value);

impl Transport for Canned {
    fn call(
        &self,
        _method: &str,
        _params: &Value,
    ) -> impl std::future::Future<Output = Result<Value, RpcError>> + Send {
        std::future::ready(Ok(self.0.clone()))
    }
}

fn canned(document: Value) -> Rpc<Canned> {
    Rpc::new(Canned(document))
}

#[tokio::test]
async fn missing_account_is_none_not_an_error() {
    let rpc = canned(json!({"result": {"context": {"slot": 9}, "value": null}}));
    let response = rpc.get_account(&addr("11111111111111111111111111111111"), None).await.unwrap();
    assert_eq!(response.slot, Slot(9));
    assert!(response.value.is_none());
}

#[tokio::test]
async fn rpc_error_object_becomes_rpc_error() {
    let rpc = canned(json!({"error": {"code": -32602, "message": "Invalid param"}}));
    let error = rpc.get_slot().await.unwrap_err();
    assert_eq!(error, RpcError::Rpc { code: -32602, message: "Invalid param".to_owned() });
}

#[tokio::test]
async fn malformed_responses_are_reported_not_guessed() {
    let address = addr("11111111111111111111111111111111");
    assert!(matches!(canned(json!({})).get_slot().await, Err(RpcError::Malformed(_))));
    assert!(matches!(canned(json!({"result": "x"})).get_slot().await, Err(RpcError::Malformed(_))));
    let bad_encoding = json!({"result": {"context": {"slot": 1}, "value": {
        "data": ["", "base58"], "executable": false, "lamports": 1,
        "owner": "11111111111111111111111111111111"}}});
    assert!(matches!(
        canned(bad_encoding).get_account(&address, None).await,
        Err(RpcError::Malformed(_))
    ));
    let bad_base64 = json!({"result": {"context": {"slot": 1}, "value": {
        "data": ["!!!", "base64"], "executable": false, "lamports": 1,
        "owner": "11111111111111111111111111111111"}}});
    assert!(matches!(
        canned(bad_base64).get_account(&address, None).await,
        Err(RpcError::Malformed(_))
    ));
    let bad_owner = json!({"result": {"context": {"slot": 1}, "value": {
        "data": ["", "base64"], "executable": false, "lamports": 1, "owner": "nope"}}});
    assert!(matches!(
        canned(bad_owner).get_account(&address, None).await,
        Err(RpcError::Malformed(_))
    ));
}
