//! Fit results checked against hand-computed byte counts.
//!
//! Baseline for `sol-transfer`: legacy 215, v0 217, v1 220 bytes (see `fit_sdk.rs`).
//! A PQ row replaces `64 * signers` signature bytes using the sizes in the standards.
#![allow(
    clippy::unwrap_used,
    clippy::expect_used,
    clippy::indexing_slicing,
    clippy::arithmetic_side_effects
)]

use lodemap_pq::{
    Error, FitModel, FitRow, InstructionTemplate, NOTICE, Scheme, Template, analyze, examples,
};

fn sol_transfer() -> Template {
    examples().into_iter().find(|t| t.name == "sol-transfer").unwrap()
}

fn find(rows: &[FitRow], scheme: Scheme, model: FitModel) -> &FitRow {
    rows.iter().find(|r| r.scheme == scheme && r.model == Some(model)).unwrap()
}

#[test]
fn table_has_baseline_and_nine_model_rows() {
    let table = analyze(&sol_transfer()).unwrap();
    assert_eq!(table.rows.len(), 10);
    assert_eq!(table.rows.first().unwrap().scheme, Scheme::Ed25519);
    assert!(table.rows.first().unwrap().model.is_none());
    assert_eq!(table.notice, NOTICE);
    assert!(NOTICE.contains("not a Solana specification"));
}

#[test]
fn ml_dsa_44_models_match_hand_computed_sizes() {
    let rows = analyze(&sol_transfer()).unwrap().rows;
    // A: 215 - 64 + 2420 = 2571 legacy; 220 - 64 + 2420 = 2576 v1
    let a = find(&rows, Scheme::MlDsa44, FitModel::SignatureOnly);
    assert_eq!((a.legacy.size, a.v0.size, a.v1.size), (2571, 2573, 2576));
    assert!(!a.legacy.fits && !a.v0.fits && a.v1.fits);
    assert_eq!((a.legacy.headroom, a.v1.headroom), (-1339, 1520));
    // B: A + 1312 - 32
    let b = find(&rows, Scheme::MlDsa44, FitModel::SignatureAndKeyReplaceAddress);
    assert_eq!((b.legacy.size, b.v1.size), (3851, 3856));
    assert_eq!(b.v1.headroom, 240);
    // C: A + 1312
    let c = find(&rows, Scheme::MlDsa44, FitModel::SignatureAndKeyInAddition);
    assert_eq!((c.legacy.size, c.v1.size), (3883, 3888));
    assert_eq!(c.v1.headroom, 208);
}

#[test]
fn falcon_512_fits_legacy_only_when_key_is_not_carried() {
    let rows = analyze(&sol_transfer()).unwrap().rows;
    // A: 215 - 64 + 666 = 817
    let a = find(&rows, Scheme::Falcon512, FitModel::SignatureOnly);
    assert_eq!(a.legacy.size, 817);
    assert!(a.legacy.fits);
    assert_eq!(a.legacy.headroom, 415);
    // C: 817 + 897 = 1714
    let c = find(&rows, Scheme::Falcon512, FitModel::SignatureAndKeyInAddition);
    assert_eq!(c.legacy.size, 1714);
    assert!(!c.legacy.fits);
    assert!(c.v1.fits);
}

#[test]
fn slh_dsa_exceeds_v1_limit_in_every_model() {
    let rows = analyze(&sol_transfer()).unwrap().rows;
    for model in FitModel::ALL {
        assert!(!find(&rows, Scheme::SlhDsaSha2_128s, model).v1.fits, "{model:?}");
    }
    // A: 220 - 64 + 7856 = 8012, 8012 - 4096 over
    let a = find(&rows, Scheme::SlhDsaSha2_128s, FitModel::SignatureOnly);
    assert_eq!((a.v1.size, a.v1.headroom), (8012, -3916));
}

#[test]
fn model_b_with_ed25519_sizes_equals_the_real_format() {
    // Replacing a 64-byte signature and a 32-byte address with a 64-byte signature
    // and a 32-byte key must give the unchanged size: the ADR 0004 cross-check.
    let (sig, key) = (Scheme::Ed25519.info().signature_len, Scheme::Ed25519.info().public_key_len);
    assert_eq!(sig + key, 64 + 32);
}

#[test]
fn signer_count_scales_pq_cost_per_signer() {
    let one = analyze(&sol_transfer()).unwrap();
    let mut three = sol_transfer();
    three.signers = 3;
    three.addresses = 5;
    let three = analyze(&three).unwrap();
    let a1 = find(&one.rows, Scheme::MlDsa44, FitModel::SignatureOnly);
    let a3 = find(&three.rows, Scheme::MlDsa44, FitModel::SignatureOnly);
    // two more signers add 2 * 2420 signature bytes and 2 * 32 address bytes
    assert_eq!(a3.v1.size - a1.v1.size, 2 * 2420 + 2 * 32);
}

#[test]
fn v1_constraint_violations_are_reported_not_hidden() {
    let mut t = sol_transfer();
    t.signers = 13;
    t.addresses = 20;
    let row = analyze(&t).unwrap();
    let base = row.rows.first().unwrap();
    assert!(!base.v1.fits);
    assert!(base.v1.violation.as_deref().unwrap().contains("12 signatures"));
    assert!(base.legacy.violation.is_none());

    let mut t = sol_transfer();
    t.addresses = 65;
    assert!(analyze(&t).unwrap().rows.first().unwrap().v1.violation.is_some());

    let mut t = sol_transfer();
    t.instructions = vec![InstructionTemplate { accounts: 1, data_bytes: 1 }; 65];
    assert!(analyze(&t).unwrap().rows.first().unwrap().v1.violation.is_some());
}

#[test]
fn invalid_templates_are_rejected_with_a_reason() {
    let bad = |edit: fn(&mut Template)| {
        let mut t = sol_transfer();
        edit(&mut t);
        matches!(analyze(&t), Err(Error::InvalidTemplate(_)))
    };
    assert!(bad(|t| t.signers = 0));
    assert!(bad(|t| t.addresses = 0));
    assert!(bad(|t| t.addresses = 257));
    assert!(bad(|t| t.instructions.clear()));
    assert!(bad(|t| t.config_bits = 33));
}

#[test]
fn template_json_parsing_validates_and_rejects_unknown_fields() {
    let ok = r#"{"name":"x","signers":1,"addresses":3,
        "instructions":[{"accounts":2,"data_bytes":12}]}"#;
    assert_eq!(Template::from_json(ok).unwrap().ed25519_sizes().unwrap(), (215, 217, 220));
    let unknown = r#"{"name":"x","signers":1,"addresses":3,"extra":1,
        "instructions":[{"accounts":2,"data_bytes":12}]}"#;
    assert!(Template::from_json(unknown).is_err());
    assert!(Template::from_json("not json").is_err());
    let zero = r#"{"name":"x","signers":0,"addresses":3,
        "instructions":[{"accounts":2,"data_bytes":12}]}"#;
    assert!(Template::from_json(zero).is_err());
}

#[test]
fn at_least_three_templates_produce_consistent_tables() {
    let templates = examples();
    assert!(templates.len() >= 3);
    for t in templates {
        let table = analyze(&t).unwrap();
        for r in &table.rows {
            // headroom is exactly limit - size in every cell
            for f in [&r.legacy, &r.v0, &r.v1] {
                assert_eq!(
                    i64::try_from(f.limit).unwrap() - i64::try_from(f.size).unwrap(),
                    f.headroom
                );
            }
        }
    }
}
