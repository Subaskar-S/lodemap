//! Scoring, findings, plan and limitations (formula `v0.1`).
#![allow(
    clippy::unwrap_used,
    clippy::expect_used,
    clippy::indexing_slicing,
    clippy::panic,
    clippy::arithmetic_side_effects
)]
use lodemap_core::analyze::{area_code, build_report};
use lodemap_core::model::{
    Address, AuthorityClass, AuthorityRole, Basis, Cluster, ControlStructure, Lamports,
    MultisigMember, RawAmount, TokenAmount, ValueExposure, ValueInput,
};
use lodemap_core::rpc::{FixtureTransport, Rpc};
use lodemap_core::scan::scan;
use lodemap_core::score::{
    FORMULA_VERSION, control_factor, role_weight, score_authority, value_factor,
};
use proptest::prelude::*;

const FIXTURES: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/mainnet");
const METHODOLOGY: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../docs/methodology.md");

const ALL_ROLES: [AuthorityRole; 9] = [
    AuthorityRole::UpgradeAuthority,
    AuthorityRole::MintAuthority,
    AuthorityRole::FreezeAuthority,
    AuthorityRole::Staker,
    AuthorityRole::Withdrawer,
    AuthorityRole::TokenOwner,
    AuthorityRole::ExtensionAuthority,
    AuthorityRole::WalletKey,
    AuthorityRole::MultisigSigner,
];

fn key(seed: u8) -> Address {
    Address::new([seed; 32])
}

fn multisig(threshold: u8, classes: &[AuthorityClass]) -> ControlStructure {
    let members = classes
        .iter()
        .enumerate()
        .map(|(i, class)| MultisigMember { key: key(u8::try_from(i).unwrap()), class: *class })
        .collect();
    ControlStructure::SplMultisig { threshold, members }
}

fn sol(whole: u64) -> ValueExposure {
    ValueExposure { lamports: Some(Lamports(whole * 1_000_000_000)), tokens: vec![] }
}

#[test]
fn score_direct_upgrade_authority_is_maximum() {
    let (score, factors) =
        score_authority(AuthorityRole::UpgradeAuthority, &ControlStructure::DirectKey, None);
    assert_eq!(score.get(), 10_000);
    assert_eq!(factors.value_input, ValueInput::NotApplicable);
}

#[test]
fn score_immutable_is_zero_for_every_role() {
    for role in ALL_ROLES {
        let (score, _) = score_authority(role, &ControlStructure::Immutable, Some(&sol(1_000_000)));
        assert_eq!(score.get(), 0, "{role:?}");
    }
}

#[test]
fn score_pda_is_below_direct_key_and_above_zero() {
    for role in ALL_ROLES {
        let value = Some(sol(100));
        let (direct, _) = score_authority(role, &ControlStructure::DirectKey, value.as_ref());
        let (pda, _) =
            score_authority(role, &ControlStructure::Pda { unresolved: true }, value.as_ref());
        assert!(pda.get() > 0 && pda < direct, "{role:?}");
    }
}

#[test]
fn score_usdc_style_multisig_mint_authority_matches_hand_calculation() {
    // 9000 * 8500 * 10000 / 10000^2 = 7650
    let control = multisig(2, &[AuthorityClass::DirectKey; 4]);
    let (score, factors) = score_authority(AuthorityRole::MintAuthority, &control, None);
    assert_eq!(factors.role_weight.get(), 9_000);
    assert_eq!(factors.control_factor.get(), 8_500);
    assert_eq!(factors.value_factor.get(), 10_000);
    assert_eq!(score.get(), 7_650);
}

#[test]
fn multisig_reduction_is_capped_and_ignores_non_direct_signers() {
    assert_eq!(control_factor(&multisig(1, &[AuthorityClass::DirectKey; 5])), 10_000);
    assert_eq!(control_factor(&multisig(3, &[AuthorityClass::DirectKey; 5])), 7_000);
    assert_eq!(control_factor(&multisig(11, &[AuthorityClass::DirectKey; 11])), 6_000);
    // Only one signer is an independent key, so there is no reduction.
    let mixed = [AuthorityClass::DirectKey, AuthorityClass::Pda, AuthorityClass::Pda];
    assert_eq!(control_factor(&multisig(3, &mixed)), 10_000);
    // Threshold larger than the member list cannot reduce below the member count.
    assert_eq!(control_factor(&multisig(9, &[AuthorityClass::DirectKey; 2])), 8_500);
}

#[test]
fn value_factor_tiers_and_missing_value() {
    let role = AuthorityRole::WalletKey;
    assert_eq!(value_factor(role, None), (5_000, ValueInput::Unavailable));
    assert_eq!(value_factor(role, Some(&sol(0))), (2_500, ValueInput::Measured));
    assert_eq!(value_factor(role, Some(&sol(1))), (4_000, ValueInput::Measured));
    assert_eq!(value_factor(role, Some(&sol(10_000))), (10_000, ValueInput::Measured));
    assert_eq!(value_factor(role, Some(&sol(u64::MAX / 1_000_000_000))).0, 10_000);
    let tokens = ValueExposure {
        lamports: Some(Lamports(0)),
        tokens: vec![TokenAmount { mint: key(9), raw_amount: RawAmount(1), decimals: None }],
    };
    assert_eq!(value_factor(role, Some(&tokens)).0, 5_000);
}

#[test]
fn role_weights_are_listed_in_the_methodology() {
    let doc = std::fs::read_to_string(METHODOLOGY).unwrap();
    for role in ALL_ROLES {
        let name = serde_json::to_value(role).unwrap();
        let row = format!("| `{}` | {} |", name.as_str().unwrap(), role_weight(role));
        assert!(doc.contains(&row), "methodology.md is missing the row {row}");
    }
    assert!(doc.contains(FORMULA_VERSION));
}

#[test]
fn area_codes_are_unique() {
    let mut codes: Vec<_> = ALL_ROLES.iter().map(|role| area_code(*role)).collect();
    codes.sort_unstable();
    codes.dedup();
    assert_eq!(codes.len(), ALL_ROLES.len());
}

fn any_role() -> impl Strategy<Value = AuthorityRole> {
    prop::sample::select(ALL_ROLES.to_vec())
}

fn any_control() -> impl Strategy<Value = ControlStructure> {
    let class = prop::sample::select(vec![
        AuthorityClass::DirectKey,
        AuthorityClass::Pda,
        AuthorityClass::Program,
        AuthorityClass::Unknown,
    ]);
    prop_oneof![
        Just(ControlStructure::DirectKey),
        (any::<u8>(), prop::collection::vec(class, 0..12))
            .prop_map(|(threshold, classes)| multisig(threshold, &classes)),
        any::<bool>().prop_map(|unresolved| ControlStructure::Pda { unresolved }),
        Just(ControlStructure::Program),
        Just(ControlStructure::Immutable),
        Just(ControlStructure::Unknown { reason: "test".to_owned() }),
    ]
}

proptest! {
    #[test]
    fn score_is_bounded_and_never_exceeds_any_single_factor(
        role in any_role(),
        control in any_control(),
        lamports in any::<u64>(),
    ) {
        let value = ValueExposure { lamports: Some(Lamports(lamports)), tokens: vec![] };
        let (score, factors) = score_authority(role, &control, Some(&value));
        prop_assert!(score.get() <= 10_000);
        prop_assert!(score <= factors.role_weight);
        prop_assert!(score <= factors.control_factor);
        prop_assert!(score <= factors.value_factor);
    }

    #[test]
    fn score_is_monotonic_in_value(
        role in any_role(),
        control in any_control(),
        a in any::<u64>(),
        b in any::<u64>(),
    ) {
        let (low, high) = if a <= b { (a, b) } else { (b, a) };
        let at = |lamports: u64| {
            let value = ValueExposure { lamports: Some(Lamports(lamports)), tokens: vec![] };
            score_authority(role, &control, Some(&value)).0
        };
        prop_assert!(at(low) <= at(high));
    }

    #[test]
    fn score_is_deterministic(
        role in any_role(),
        control in any_control(),
        lamports in any::<u64>(),
    ) {
        let value = ValueExposure { lamports: Some(Lamports(lamports)), tokens: vec![] };
        prop_assert_eq!(
            score_authority(role, &control, Some(&value)),
            score_authority(role, &control, Some(&value)),
        );
    }

    #[test]
    fn more_required_signers_never_raise_the_control_factor(
        threshold in 1_u8..12,
        extra in 0_u8..4,
    ) {
        let classes = [AuthorityClass::DirectKey; 12];
        prop_assert!(
            control_factor(&multisig(threshold.saturating_add(extra), &classes))
                <= control_factor(&multisig(threshold, &classes))
        );
    }
}

fn rpc() -> Rpc<FixtureTransport> {
    let dirs = [format!("{FIXTURES}/2026-12-12"), format!("{FIXTURES}/2026-12-13")];
    Rpc::new(FixtureTransport::from_dirs(&dirs).unwrap())
}

async fn report_for(address: &str) -> lodemap_core::model::Report {
    let result = scan(&rpc(), &address.parse().unwrap(), Cluster::MainnetBeta).await.unwrap();
    build_report(&result, "test")
}

#[tokio::test]
async fn report_usdc_mint_scores_both_multisig_authorities_with_traceable_factors() {
    let report = report_for("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v").await;
    assert_eq!(report.formula_version, "v0.1");
    assert_eq!(report.findings.len(), 2);
    let ids: Vec<_> = report.findings.iter().map(|f| f.id.as_str()).collect();
    assert_eq!(ids, ["LODE-MINT-001", "LODE-FRZ-001"]);
    let mint = &report.findings[0];
    assert_eq!(mint.score.get(), 7_650);
    assert_eq!(mint.basis, Basis::Observed);
    let expected = u64::from(mint.factors.role_weight.get())
        * u64::from(mint.factors.control_factor.get())
        * u64::from(mint.factors.value_factor.get())
        / 100_000_000;
    assert_eq!(u64::from(mint.score.get()), expected);
    assert_eq!(report.plan.len(), 2);
    assert_eq!(report.plan[0].finding_id, "LODE-MINT-001");
    assert!(report.plan.iter().all(|step| step.rationale.contains("slot")));
}

#[tokio::test]
async fn report_is_identical_across_runs() {
    let address = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
    let first = serde_json::to_string(&report_for(address).await).unwrap();
    let second = serde_json::to_string(&report_for(address).await).unwrap();
    assert_eq!(first, second);
}

#[tokio::test]
async fn report_never_claims_registry_compatibility() {
    let report = report_for("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v").await;
    let text = serde_json::to_string(&report).unwrap().to_lowercase();
    assert!(text.contains("specification is not final"));
    assert!(!text.contains("compatible"));
    assert!(text.contains("multisig of ed25519 keys is still ed25519"));
}
