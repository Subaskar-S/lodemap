//! Known-answer tests against NIST ACVP key generation vectors and RFC 8032.
//!
//! These test the libraries Lodemap depends on, so a regression in a dependency
//! update fails the build. Vectors live in `fixtures/kat/acvp-keygen.json`.
// Tests may unwrap: a failure is the desired outcome.
#![allow(clippy::unwrap_used, clippy::expect_used)]

use ml_dsa::signature::Keypair as _;
use ml_dsa::{KeyExport, KeyInit, MlDsa44};
use serde::Deserialize;

#[derive(Deserialize)]
struct Vectors {
    commit: String,
    ml_dsa_44_keygen: Vec<MlDsaVector>,
    slh_dsa_sha2_128s_keygen: Vec<SlhVector>,
}

#[derive(Deserialize)]
struct MlDsaVector {
    #[serde(rename = "tcId")]
    tc_id: u32,
    seed: String,
    pk: String,
}

#[derive(Deserialize)]
struct SlhVector {
    #[serde(rename = "tcId")]
    tc_id: u32,
    sk_seed: String,
    sk_prf: String,
    pk_seed: String,
    pk: String,
}

fn vectors() -> Vectors {
    let path = concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/kat/acvp-keygen.json");
    serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap()
}

#[test]
fn vectors_file_records_its_source_commit() {
    assert_eq!(vectors().commit.len(), 40);
}

#[test]
fn ml_dsa_44_keygen_matches_acvp_vectors() {
    let v = vectors();
    assert_eq!(v.ml_dsa_44_keygen.len(), 25);
    for case in &v.ml_dsa_44_keygen {
        let mut seed = ml_dsa::Seed::default();
        seed.as_mut_slice().copy_from_slice(&hex::decode(&case.seed).unwrap());
        let sk = ml_dsa::SigningKey::<MlDsa44>::new(&seed);
        let pk = sk.verifying_key().to_bytes();
        assert_eq!(hex::encode_upper(pk.as_slice()), case.pk, "tcId {}", case.tc_id);
    }
}

#[test]
fn slh_dsa_sha2_128s_keygen_matches_acvp_vectors() {
    let v = vectors();
    assert_eq!(v.slh_dsa_sha2_128s_keygen.len(), 10);
    for case in &v.slh_dsa_sha2_128s_keygen {
        let sk = slh_dsa::SigningKey::<slh_dsa::Sha2_128s>::slh_keygen_internal(
            &hex::decode(&case.sk_seed).unwrap(),
            &hex::decode(&case.sk_prf).unwrap(),
            &hex::decode(&case.pk_seed).unwrap(),
        );
        let pk = sk.verifying_key().to_bytes();
        assert_eq!(hex::encode_upper(pk.as_slice()), case.pk, "tcId {}", case.tc_id);
    }
}

/// RFC 8032 section 7.1, test 1 (empty message).
#[test]
fn ed25519_rfc8032_test_vector_1_matches() {
    use ed25519_dalek::Signer as _;
    use ed25519_dalek::SigningKey;
    let seed: [u8; 32] =
        hex::decode("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60")
            .unwrap()
            .try_into()
            .unwrap();
    let sk = SigningKey::from_bytes(&seed);
    assert_eq!(
        hex::encode(sk.verifying_key().as_bytes()),
        "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a"
    );
    assert_eq!(
        hex::encode(sk.sign(b"").to_bytes()),
        "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b"
    );
}
