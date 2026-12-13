//! Cross-implementation checks: `ml-dsa` (`RustCrypto`) against `libcrux-ml-dsa`.
// Tests may unwrap: a failure is the desired outcome.
#![allow(clippy::unwrap_used, clippy::expect_used)]

use libcrux_ml_dsa::ml_dsa_44::{self, MLDSA44Signature, MLDSA44VerificationKey};
use lodemap_pq::{Keypair, Scheme, verify};
use ml_dsa::signature::{Keypair as _, SignatureEncoding as _, Signer};
use ml_dsa::{KeyExport, KeyInit, MlDsa44};

const MESSAGE: &[u8] = b"lodemap cross-check message";

fn seed(byte: u8) -> [u8; 32] {
    [byte; 32]
}

#[test]
fn same_seed_gives_identical_public_keys() {
    for byte in [0u8, 1, 42, 255] {
        let mut s = ml_dsa::Seed::default();
        s.as_mut_slice().copy_from_slice(&seed(byte));
        let ours = ml_dsa::SigningKey::<MlDsa44>::new(&s).verifying_key().to_bytes();
        let theirs = ml_dsa_44::portable::generate_key_pair(seed(byte));
        assert_eq!(ours.as_slice(), theirs.verification_key.as_ref(), "seed byte {byte}");
    }
}

#[test]
fn libcrux_signature_verifies_with_ml_dsa() {
    let kp = ml_dsa_44::portable::generate_key_pair(seed(7));
    let sig = ml_dsa_44::portable::sign(&kp.signing_key, MESSAGE, b"", seed(9)).unwrap();
    assert!(verify(Scheme::MlDsa44, kp.verification_key.as_ref(), MESSAGE, sig.as_ref()));
    assert!(!verify(Scheme::MlDsa44, kp.verification_key.as_ref(), b"other", sig.as_ref()));
}

#[test]
fn ml_dsa_signature_verifies_with_libcrux() {
    let mut s = ml_dsa::Seed::default();
    s.as_mut_slice().copy_from_slice(&seed(7));
    let sk = ml_dsa::SigningKey::<MlDsa44>::new(&s);
    let sig = sk.try_sign(MESSAGE).unwrap();
    let vk =
        MLDSA44VerificationKey::new(sk.verifying_key().to_bytes().as_slice().try_into().unwrap());
    let sig = MLDSA44Signature::new(sig.to_vec().as_slice().try_into().unwrap());
    assert!(ml_dsa_44::portable::verify(&vk, MESSAGE, b"", &sig).is_ok());
    assert!(ml_dsa_44::portable::verify(&vk, b"other", b"", &sig).is_err());
}

#[test]
fn lodemap_keypair_signature_verifies_with_libcrux() {
    let mut pair = Keypair::generate(Scheme::MlDsa44).unwrap();
    let sig = pair.sign(MESSAGE).unwrap();
    let vk = MLDSA44VerificationKey::new(pair.public_key().as_slice().try_into().unwrap());
    let sig = MLDSA44Signature::new(sig.as_slice().try_into().unwrap());
    assert!(ml_dsa_44::portable::verify(&vk, MESSAGE, b"", &sig).is_ok());
}
