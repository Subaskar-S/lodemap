//! Scanners against recorded mainnet accounts and canned edge cases.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::indexing_slicing, clippy::panic)]

use lodemap_core::model::{
    Address, AuthorityClass, AuthorityRole, Cluster, ControlStructure, Lamports, RawAmount, Slot,
    TargetKind,
};
use lodemap_core::rpc::{FixtureTransport, Rpc, RpcError, Transport};
use lodemap_core::scan::{ScanError, ScanResult, scan};
use serde_json::{Value, json};

const FIXTURES: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/mainnet");

fn addr(text: &str) -> Address {
    text.parse().unwrap()
}

fn rpc() -> Rpc<FixtureTransport> {
    let dirs = [format!("{FIXTURES}/2026-12-12"), format!("{FIXTURES}/2026-12-13")];
    Rpc::new(FixtureTransport::from_dirs(&dirs).unwrap())
}

async fn scan_fixture(address: &str) -> ScanResult {
    scan(&rpc(), &addr(address), Cluster::MainnetBeta).await.unwrap()
}

/// Slot of a recorded response.
fn slot_of(dir: &str, file: &str) -> Slot {
    let text = std::fs::read_to_string(format!("{FIXTURES}/{dir}/{file}")).unwrap();
    let doc: Value = serde_json::from_str(&text).unwrap();
    Slot(doc["response"]["result"]["context"]["slot"].as_u64().unwrap())
}

fn multisig(control: &ControlStructure) -> (u8, Vec<AuthorityClass>) {
    match control {
        ControlStructure::SplMultisig { threshold, members } => {
            (*threshold, members.iter().map(|m| m.class).collect())
        }
        other => panic!("expected multisig, got {other:?}"),
    }
}

#[tokio::test]
async fn jupiter_program_reports_a_pda_upgrade_authority_with_evidence() {
    let result = scan_fixture("JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4").await;
    assert_eq!(result.target.kind, TargetKind::UpgradeableProgram);
    assert_eq!(result.slot, slot_of("2026-12-12", "jupiter_program_base64.json"));
    let [authority] = result.scanned.authorities.as_slice() else { panic!("one authority") };
    assert_eq!(authority.role, AuthorityRole::UpgradeAuthority);
    assert_eq!(authority.key, Some(addr("CvQZZ23qYDWF2RUpxYJ8y9K4skmuvYEEjH7fK58jtipQ")));
    // ADR 0003: an off-curve authority is a PDA, unresolved, never safe.
    assert_eq!(authority.control, ControlStructure::Pda { unresolved: true });
    assert_eq!(authority.evidence.len(), 2);
    assert_eq!(authority.evidence[0].account, addr("4Ec7ZxZS6Sbdg5UGSLHbAnM7GQHp2eFd4KYWRexAipQT"));
    assert_eq!(
        authority.evidence[0].slot,
        slot_of("2026-12-12", "jupiter_programdata_header_base64.json")
    );
    assert_eq!(authority.evidence[1].account, addr("CvQZZ23qYDWF2RUpxYJ8y9K4skmuvYEEjH7fK58jtipQ"));
    assert_eq!(
        authority.evidence[1].slot,
        slot_of("2026-12-13", "jupiter_upgrade_authority_account_base64.json")
    );
    assert!(authority.evidence.iter().all(|e| e.rpc_method == "getAccountInfo"));
}

#[tokio::test]
async fn usdc_mint_reports_two_of_four_multisig_authorities() {
    let result = scan_fixture("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v").await;
    assert_eq!(result.target.kind, TargetKind::TokenMint);
    let [mint, freeze] = result.scanned.authorities.as_slice() else { panic!("two authorities") };
    assert_eq!(mint.role, AuthorityRole::MintAuthority);
    assert_eq!(mint.key, Some(addr("BJE5MMbqXjVwjAF7oxwPYXnTXDyspzZyt4vwenNw5ruG")));
    assert_eq!(multisig(&mint.control), (2, vec![AuthorityClass::DirectKey; 4]));
    assert_eq!(freeze.role, AuthorityRole::FreezeAuthority);
    assert_eq!(freeze.key, Some(addr("7dGbd2QZcCKcTndnHcTL8q7SMVXAkp688NTQYwrRCrar")));
    assert_eq!(multisig(&freeze.control), (2, vec![AuthorityClass::DirectKey; 4]));
    assert_eq!(mint.evidence[0].account, addr("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"));
    assert_eq!(mint.evidence[1].slot, slot_of("2026-12-12", "usdc_mint_authority_base64.json"));
}

#[tokio::test]
async fn pyusd_mint_reports_token_2022_multisig_and_extension_authorities() {
    let result = scan_fixture("2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo").await;
    assert_eq!(result.target.kind, TargetKind::TokenMint);
    let authorities = &result.scanned.authorities;
    let mint = &authorities[0];
    assert_eq!(mint.key, Some(addr("DRXA1H9SjZPyPCEeuAWpfwk8GqVW6dZsKFAtdfpFwApX")));
    let (threshold, classes) = multisig(&mint.control);
    assert_eq!(threshold, 1);
    assert_eq!(classes.len(), 6);
    assert_eq!(classes.iter().filter(|c| **c == AuthorityClass::Pda).count(), 5);
    let freeze = &authorities[1];
    let key = addr("2apBGMsS6ti9RyF5TwQTDswXBWskiJP2LD4cUEDqYJjk");
    assert_eq!(freeze.key, Some(key));
    assert_eq!(freeze.control, ControlStructure::DirectKey);
    let extensions: Vec<_> =
        authorities.iter().filter(|a| a.role == AuthorityRole::ExtensionAuthority).collect();
    assert_eq!(extensions.len(), 9);
    assert!(extensions.iter().all(|a| a.key == Some(key)));
    // Extensions are reported in the order they appear in the account (type 3 comes first).
    assert_eq!(
        extensions[0].evidence[0].note,
        "Token-2022 extension mintCloseAuthority: closeAuthority"
    );
    let notes: Vec<_> = extensions.iter().map(|a| a.evidence[0].note.as_str()).collect();
    assert!(notes.contains(&"Token-2022 extension transferFeeConfig: transferFeeConfigAuthority"));
    assert!(notes.contains(&"Token-2022 extension transferFeeConfig: withdrawWithheldAuthority"));
    assert!(result.scanned.limitations.iter().all(|l| !l.contains("extension type")));
}

#[tokio::test]
async fn stake_account_reports_staker_and_withdrawer_with_balance() {
    let result = scan_fixture("BgKUXdS29YcHCFrPm5M8oLHiTzZaMDjsebggjoaQ6KFL").await;
    assert_eq!(result.target.kind, TargetKind::StakeAccount);
    let roles: Vec<_> = result.scanned.authorities.iter().map(|a| a.role).collect();
    assert_eq!(roles, [AuthorityRole::Staker, AuthorityRole::Withdrawer]);
    for authority in &result.scanned.authorities {
        assert_eq!(authority.key, Some(addr("6iQKfEyhr3bZMotVkW6beNZz5CPAkiwvgV2CTje9pVSS")));
        assert_eq!(authority.control, ControlStructure::Pda { unresolved: true });
    }
    assert_eq!(result.scanned.value.unwrap().lamports, Some(Lamports(75_460_779_310_769)));
    assert!(result.scanned.limitations.iter().any(|l| l.contains("not delegated")));
}

#[tokio::test]
async fn multisig_target_reports_each_signer() {
    let result = scan_fixture("BJE5MMbqXjVwjAF7oxwPYXnTXDyspzZyt4vwenNw5ruG").await;
    assert_eq!(result.target.kind, TargetKind::Multisig);
    assert_eq!(result.scanned.authorities.len(), 4);
    for authority in &result.scanned.authorities {
        assert_eq!(authority.role, AuthorityRole::MultisigSigner);
        assert_eq!(authority.control, ControlStructure::DirectKey);
    }
    assert!(result.scanned.authorities[0].evidence[0].note.contains("2 of 4"));
}

#[tokio::test]
async fn wallet_reports_balance_and_summed_token_holdings() {
    let result = scan_fixture("5eosrve6LktMZgVNszYzebgmmC7BjLK8NoWyRQtcmGTF").await;
    assert_eq!(result.target.kind, TargetKind::SystemWallet);
    let [wallet] = result.scanned.authorities.as_slice() else { panic!("one authority") };
    assert_eq!(wallet.role, AuthorityRole::WalletKey);
    // This recorded wallet address is off the curve, so no private key exists for it.
    assert_eq!(wallet.control, ControlStructure::Pda { unresolved: true });
    assert_eq!(wallet.evidence.len(), 3);
    assert_eq!(wallet.evidence[1].rpc_method, "getTokenAccountsByOwner");
    let value = result.scanned.value.unwrap();
    assert_eq!(value.lamports, Some(Lamports(12_250_575_152_900)));
    // Expected values were computed independently from the fixture files with a Python decoder.
    assert_eq!(value.tokens.len(), 54);
    assert!(value.tokens.iter().all(|t| t.decimals.is_none() && t.raw_amount.0 > 0));
    let first = &value.tokens[0];
    assert_eq!(first.mint, addr("JvouX2KHLX8rLHBmmxDUiUqiJDEBaUK5zia1BAGJquM"));
    assert_eq!(first.raw_amount, RawAmount(95_162_890_252_098));
    let largest = value.tokens.iter().max_by_key(|t| t.raw_amount).unwrap();
    assert_eq!(largest.mint, addr("jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL"));
    assert_eq!(largest.raw_amount, RawAmount(210_151_536_118_962_096));
    assert!(result.scanned.limitations.iter().any(|l| l.contains("59 token accounts")));
    assert!(result.scanned.limitations.iter().any(|l| l.contains("USD value is unavailable")));
    let mints: Vec<_> = value.tokens.iter().map(|t| *t.mint.as_bytes()).collect();
    assert!(mints.windows(2).all(|w| w[0] < w[1]), "tokens are sorted by mint");
}

#[tokio::test]
async fn scanning_twice_gives_identical_results() {
    for address in [
        "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4",
        "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo",
        "5eosrve6LktMZgVNszYzebgmmC7BjLK8NoWyRQtcmGTF",
    ] {
        assert_eq!(scan_fixture(address).await, scan_fixture(address).await);
    }
}

#[tokio::test]
async fn every_scan_states_the_classification_basis() {
    for address in [
        "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4",
        "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
        "BgKUXdS29YcHCFrPm5M8oLHiTzZaMDjsebggjoaQ6KFL",
    ] {
        let result = scan_fixture(address).await;
        assert!(result.scanned.limitations.iter().any(|l| l.contains("Ed25519 curve check only")));
        assert!(result.scanned.authorities.iter().all(|a| !a.evidence.is_empty()));
    }
}

#[tokio::test]
async fn account_not_in_the_fixtures_is_a_clear_rpc_error() {
    let error = scan(&rpc(), &addr("11111111111111111111111111111111"), Cluster::MainnetBeta)
        .await
        .unwrap_err();
    assert!(matches!(error, ScanError::Rpc(RpcError::NoFixture { .. })), "{error:?}");
}

/// Answers `getAccountInfo` and `getTokenAccountsByOwner` from fixed values.
struct Canned {
    account: Value,
}

impl Transport for Canned {
    fn call(
        &self,
        method: &str,
        _params: &Value,
    ) -> impl std::future::Future<Output = Result<Value, RpcError>> + Send {
        std::future::ready(Ok(match method {
            "getTokenAccountsByOwner" => json!({"result": {"context": {"slot": 5}, "value": []}}),
            _ => json!({"result": {"context": {"slot": 5}, "value": self.account}}),
        }))
    }
}

fn account_json(owner: &str, executable: bool, data: &[u8]) -> Value {
    use base64::Engine as _;
    json!({"data": [base64::engine::general_purpose::STANDARD.encode(data), "base64"],
        "executable": executable, "lamports": 1_000_000, "owner": owner})
}

#[tokio::test]
async fn missing_account_is_not_found_and_names_cluster_and_address() {
    let rpc = Rpc::new(Canned { account: Value::Null });
    let target = addr("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v");
    let error = scan(&rpc, &target, Cluster::Devnet).await.unwrap_err();
    assert!(matches!(error, ScanError::NotFound { cluster: "devnet", .. }));
    let message = error.to_string();
    assert!(message.contains("devnet") && message.contains("EPjFWdd5"), "{message}");
}

#[tokio::test]
async fn unrecognised_account_is_reported_as_unknown_with_a_reason() {
    let account = account_json("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", false, &[7u8; 10]);
    let rpc = Rpc::new(Canned { account });
    let result =
        scan(&rpc, &addr("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"), Cluster::MainnetBeta)
            .await
            .unwrap();
    assert_eq!(result.target.kind, TargetKind::Unknown);
    assert_eq!(result.scanned.authorities.len(), 0);
    assert!(result.scanned.limitations[0].contains("not recognised"));
}

#[tokio::test]
async fn on_curve_wallet_is_a_direct_key() {
    // 42XHrx... is a signer of the recorded USDC multisig and is on the curve.
    let account = account_json("11111111111111111111111111111111", false, &[]);
    let rpc = Rpc::new(Canned { account });
    let result =
        scan(&rpc, &addr("42XHrxUX5skic589HER817BWiJ5xvhJurrFVKjYCPwnb"), Cluster::MainnetBeta)
            .await
            .unwrap();
    assert_eq!(result.target.kind, TargetKind::SystemWallet);
    assert_eq!(result.scanned.authorities[0].control, ControlStructure::DirectKey);
    assert_eq!(result.scanned.value.unwrap().tokens.len(), 0);
}

#[tokio::test]
async fn corrupt_mint_data_is_unknown_not_a_guess() {
    let mut data = vec![0u8; 82];
    data[0] = 9; // invalid option tag
    let account = account_json("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", false, &data);
    let rpc = Rpc::new(Canned { account });
    let result =
        scan(&rpc, &addr("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"), Cluster::MainnetBeta)
            .await
            .unwrap();
    assert_eq!(result.target.kind, TargetKind::Unknown);
}
