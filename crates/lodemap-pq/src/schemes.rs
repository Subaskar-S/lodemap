//! Real key generation, signing and verification for each scheme.
//!
//! Every operation is delegated to the libraries chosen in ADR 0001.

use crate::{Error, Scheme};
use fn_dsa::{
    DOMAIN_NONE, FN_DSA_LOGN_512, HASH_ID_RAW, KeyPairGenerator, KeyPairGeneratorStandard,
    SigningKey as FnSigningKey, SigningKeyStandard, VerifyingKey as FnVerifyingKey,
    VerifyingKeyStandard, sign_key_size, signature_size, vrfy_key_size,
};
use ml_dsa::signature::{Keypair as _, SignatureEncoding, Signer, Verifier};
use ml_dsa::{KeyExport, KeyInit, MlDsa44};
use rand_core::{OsRng, RngCore};
use zeroize::Zeroize;

/// Message signed during a measurement.
const MESSAGE: &[u8] = b"lodemap measurement message";
/// Message used to prove that tampering is detected.
const TAMPERED: &[u8] = b"lodemap measurement message!";

enum Secret {
    Ed25519(ed25519_dalek::SigningKey),
    MlDsa44(Box<ml_dsa::SigningKey<MlDsa44>>),
    SlhDsa(Box<slh_dsa::SigningKey<slh_dsa::Sha2_128s>>),
    Falcon512 { key: Box<SigningKeyStandard>, public: Vec<u8> },
}

/// A freshly generated key pair for one scheme.
///
/// The secret half never leaves this type. `Debug` prints no key material.
pub struct Keypair {
    scheme: Scheme,
    secret: Secret,
}

impl core::fmt::Debug for Keypair {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        f.debug_struct("Keypair").field("scheme", &self.scheme).finish_non_exhaustive()
    }
}

fn fill(buf: &mut [u8]) -> Result<(), Error> {
    OsRng.try_fill_bytes(buf).map_err(|e| Error::Random(e.to_string()))
}

fn op(scheme: Scheme, operation: &'static str, reason: impl core::fmt::Display) -> Error {
    Error::Operation { scheme: scheme.info().name, operation, reason: reason.to_string() }
}

impl Keypair {
    /// Generates a key pair from operating-system randomness.
    ///
    /// # Errors
    ///
    /// Returns [`Error`] if randomness is unavailable or the library fails.
    pub fn generate(scheme: Scheme) -> Result<Self, Error> {
        let secret = match scheme {
            Scheme::Ed25519 => {
                let mut seed = [0u8; 32];
                fill(&mut seed)?;
                let key = ed25519_dalek::SigningKey::from_bytes(&seed);
                seed.zeroize();
                Secret::Ed25519(key)
            }
            Scheme::MlDsa44 => {
                let mut seed = ml_dsa::Seed::default();
                fill(seed.as_mut_slice())?;
                let key = ml_dsa::SigningKey::<MlDsa44>::new(&seed);
                seed.zeroize();
                Secret::MlDsa44(Box::new(key))
            }
            Scheme::SlhDsaSha2_128s => Secret::SlhDsa(Box::new(slh_dsa::SigningKey::new(
                &mut rand::rand_core::UnwrapErr(rand::rngs::SysRng),
            ))),
            Scheme::Falcon512 => {
                let mut sk_buf = [0u8; sign_key_size(FN_DSA_LOGN_512)];
                let mut vk_buf = [0u8; vrfy_key_size(FN_DSA_LOGN_512)];
                KeyPairGeneratorStandard::default().keygen(
                    FN_DSA_LOGN_512,
                    &mut OsRng,
                    &mut sk_buf,
                    &mut vk_buf,
                );
                let decoded = SigningKeyStandard::decode(&sk_buf);
                sk_buf.zeroize();
                let key = decoded.ok_or_else(|| {
                    op(Scheme::Falcon512, "decode signing key", "invalid encoding")
                })?;
                Secret::Falcon512 { key: Box::new(key), public: vk_buf.to_vec() }
            }
        };
        Ok(Self { scheme, secret })
    }

    /// Scheme of this key pair.
    #[must_use]
    pub const fn scheme(&self) -> Scheme {
        self.scheme
    }

    /// Encoded public key.
    #[must_use]
    pub fn public_key(&self) -> Vec<u8> {
        match &self.secret {
            Secret::Ed25519(k) => k.verifying_key().as_bytes().to_vec(),
            Secret::MlDsa44(k) => k.verifying_key().to_bytes().as_slice().to_vec(),
            Secret::SlhDsa(k) => k.verifying_key().to_bytes().as_slice().to_vec(),
            Secret::Falcon512 { public, .. } => public.clone(),
        }
    }

    /// Signs `message` and returns the encoded signature.
    ///
    /// # Errors
    ///
    /// Returns [`Error`] if the library rejects the signing request.
    pub fn sign(&mut self, message: &[u8]) -> Result<Vec<u8>, Error> {
        let scheme = self.scheme;
        match &mut self.secret {
            Secret::Ed25519(k) => Ok(k.sign(message).to_bytes().to_vec()),
            Secret::MlDsa44(k) => {
                k.try_sign(message).map(|s| s.to_vec()).map_err(|e| op(scheme, "sign", e))
            }
            Secret::SlhDsa(k) => {
                k.try_sign(message).map(|s| s.to_vec()).map_err(|e| op(scheme, "sign", e))
            }
            Secret::Falcon512 { key, .. } => {
                let mut sig = vec![0u8; signature_size(FN_DSA_LOGN_512)];
                key.sign(&mut OsRng, &DOMAIN_NONE, &HASH_ID_RAW, message, &mut sig);
                Ok(sig)
            }
        }
    }
}

/// Verifies `signature` over `message` for `public_key`.
///
/// Returns `false` for any malformed key, malformed signature or mismatch.
#[must_use]
pub fn verify(scheme: Scheme, public_key: &[u8], message: &[u8], signature: &[u8]) -> bool {
    match scheme {
        Scheme::Ed25519 => {
            let Ok(pk) = <[u8; 32]>::try_from(public_key) else { return false };
            let Ok(vk) = ed25519_dalek::VerifyingKey::from_bytes(&pk) else { return false };
            let Ok(sig) = ed25519_dalek::Signature::from_slice(signature) else { return false };
            vk.verify(message, &sig).is_ok()
        }
        Scheme::MlDsa44 => {
            let Ok(enc) = ml_dsa::EncodedVerifyingKey::<MlDsa44>::try_from(public_key) else {
                return false;
            };
            let vk = ml_dsa::VerifyingKey::<MlDsa44>::new(&enc);
            let Ok(sig) = ml_dsa::Signature::<MlDsa44>::try_from(signature) else { return false };
            vk.verify(message, &sig).is_ok()
        }
        Scheme::SlhDsaSha2_128s => {
            let Ok(vk) = slh_dsa::VerifyingKey::<slh_dsa::Sha2_128s>::try_from(public_key) else {
                return false;
            };
            let Ok(sig) = slh_dsa::Signature::<slh_dsa::Sha2_128s>::try_from(signature) else {
                return false;
            };
            vk.verify(message, &sig).is_ok()
        }
        Scheme::Falcon512 => VerifyingKeyStandard::decode(public_key)
            .is_some_and(|vk| vk.verify(signature, &DOMAIN_NONE, &HASH_ID_RAW, message)),
    }
}

/// Sizes observed from a real keygen, sign and verify round trip.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[non_exhaustive]
pub struct Measurement {
    /// Scheme measured.
    pub scheme: Scheme,
    /// Public key length in bytes.
    pub public_key_len: usize,
    /// Signature length in bytes.
    pub signature_len: usize,
}

/// Generates a key, signs a message, verifies it and checks that a tampered
/// message fails. Returns the observed sizes.
///
/// # Errors
///
/// Returns [`Error`] if randomness or the library fails, or if verification
/// behaves incorrectly.
pub fn measure(scheme: Scheme) -> Result<Measurement, Error> {
    let mut pair = Keypair::generate(scheme)?;
    let public_key = pair.public_key();
    let signature = pair.sign(MESSAGE)?;
    let name = scheme.info().name;
    if !verify(scheme, &public_key, MESSAGE, &signature) {
        return Err(Error::SelfCheck { scheme: name, reason: "valid signature did not verify" });
    }
    if verify(scheme, &public_key, TAMPERED, &signature) {
        return Err(Error::SelfCheck { scheme: name, reason: "tampered message verified" });
    }
    Ok(Measurement { scheme, public_key_len: public_key.len(), signature_len: signature.len() })
}

#[cfg(test)]
mod tests {
    use super::{Keypair, MESSAGE, TAMPERED, measure, verify};
    use crate::Scheme;

    #[test]
    fn measure_each_scheme_matches_standard_sizes() {
        for scheme in Scheme::ALL {
            let m = measure(scheme).unwrap();
            let info = scheme.info();
            assert_eq!(m.public_key_len, info.public_key_len, "{} key", info.name);
            assert_eq!(m.signature_len, info.signature_len, "{} signature", info.name);
        }
    }

    #[test]
    fn sign_verify_round_trip_succeeds_and_tamper_fails() {
        for scheme in Scheme::ALL {
            let mut pair = Keypair::generate(scheme).unwrap();
            let pk = pair.public_key();
            let sig = pair.sign(MESSAGE).unwrap();
            assert!(verify(scheme, &pk, MESSAGE, &sig), "{scheme:?} valid");
            assert!(!verify(scheme, &pk, TAMPERED, &sig), "{scheme:?} tampered message");
            let mut bad = sig.clone();
            if let Some(b) = bad.first_mut() {
                *b ^= 0x01;
            }
            assert!(!verify(scheme, &pk, MESSAGE, &bad), "{scheme:?} tampered signature");
        }
    }

    #[test]
    fn verify_malformed_inputs_returns_false() {
        for scheme in Scheme::ALL {
            assert!(!verify(scheme, &[], MESSAGE, &[]), "{scheme:?} empty");
            assert!(!verify(scheme, &[1, 2, 3], MESSAGE, &[4, 5]), "{scheme:?} short");
        }
    }

    #[test]
    fn verify_wrong_key_returns_false() {
        for scheme in Scheme::ALL {
            let mut a = Keypair::generate(scheme).unwrap();
            let b = Keypair::generate(scheme).unwrap();
            let sig = a.sign(MESSAGE).unwrap();
            assert!(!verify(scheme, &b.public_key(), MESSAGE, &sig), "{scheme:?}");
        }
    }

    #[test]
    fn keypair_debug_does_not_print_key_material() {
        let pair = Keypair::generate(Scheme::Ed25519).unwrap();
        let text = format!("{pair:?}");
        assert!(text.contains("Ed25519"));
        assert!(!text.contains("secret"));
    }
}
