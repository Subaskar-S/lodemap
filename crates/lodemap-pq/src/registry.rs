//! Scheme registry with the sizes fixed by each standard.

use schemars::JsonSchema;
use serde::Serialize;

/// Standardisation status of a scheme.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, JsonSchema)]
#[serde(rename_all = "kebab-case")]
#[non_exhaustive]
pub enum Status {
    /// Final standard.
    Final,
    /// Draft standard. Keys and signatures may change before it is final.
    Draft,
}

/// A signature scheme Lodemap measures.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, JsonSchema)]
#[serde(rename_all = "kebab-case")]
#[non_exhaustive]
pub enum Scheme {
    /// Ed25519 (RFC 8032). Solana's current scheme, used as the baseline.
    Ed25519,
    /// ML-DSA-44 (FIPS 204).
    MlDsa44,
    /// SLH-DSA-SHA2-128s (FIPS 205).
    SlhDsaSha2_128s,
    /// Falcon-512 (FN-DSA, FIPS 206 draft).
    Falcon512,
}

/// Static facts about a scheme, taken from its standard.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[non_exhaustive]
pub struct SchemeInfo {
    /// Display name.
    pub name: &'static str,
    /// Defining document.
    pub standard: &'static str,
    /// Whether the standard is final.
    pub status: Status,
    /// Public key length in bytes.
    pub public_key_len: usize,
    /// Signature length in bytes. For Falcon-512 this is the maximum (padded) size.
    pub signature_len: usize,
}

impl Scheme {
    /// All schemes in display order.
    pub const ALL: [Self; 4] =
        [Self::Ed25519, Self::MlDsa44, Self::SlhDsaSha2_128s, Self::Falcon512];

    /// Returns the sizes and status defined by the scheme's standard.
    #[must_use]
    pub const fn info(self) -> SchemeInfo {
        match self {
            Self::Ed25519 => SchemeInfo {
                name: "Ed25519",
                standard: "RFC 8032",
                status: Status::Final,
                public_key_len: 32,
                signature_len: 64,
            },
            Self::MlDsa44 => SchemeInfo {
                name: "ML-DSA-44",
                standard: "FIPS 204",
                status: Status::Final,
                public_key_len: 1312,
                signature_len: 2420,
            },
            Self::SlhDsaSha2_128s => SchemeInfo {
                name: "SLH-DSA-SHA2-128s",
                standard: "FIPS 205",
                status: Status::Final,
                public_key_len: 32,
                signature_len: 7856,
            },
            Self::Falcon512 => SchemeInfo {
                name: "Falcon-512 (draft)",
                standard: "FN-DSA, FIPS 206 draft",
                status: Status::Draft,
                public_key_len: 897,
                signature_len: 666,
            },
        }
    }
}
