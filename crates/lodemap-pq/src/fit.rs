//! Transaction-fit analyzer.
//!
//! Computes the serialized size of a transaction template in the legacy, v0 and
//! v1 formats, then re-computes it with each post-quantum scheme under the three
//! modelling assumptions of ADR 0004. All arithmetic is integer and checked.
//!
//! These are **models, not a Solana specification**. No public wire format
//! exists for post-quantum signatures or keys, and this module never claims that
//! a transaction "is valid on Solana".

use crate::{Error, Scheme};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

/// Size limit of legacy and v0 transactions in bytes (`PACKET_DATA_SIZE`).
pub const LEGACY_LIMIT: u64 = 1232;
/// Size limit of v1 transactions in bytes (SIMD-0385).
pub const V1_LIMIT: u64 = 4096;
/// Maximum signatures in a v1 transaction (SIMD-0385).
pub const V1_MAX_SIGNATURES: u8 = 12;
/// Maximum addresses in a v1 transaction (SIMD-0385).
pub const V1_MAX_ADDRESSES: u16 = 64;
/// Maximum instructions in a v1 transaction (SIMD-0385).
pub const V1_MAX_INSTRUCTIONS: usize = 64;
/// Maximum number of addresses addressable by a one-byte index (legacy and v0).
const LEGACY_MAX_ADDRESSES: u16 = 256;
/// Maximum number of configuration bits in the v1 mask.
const MAX_CONFIG_BITS: u8 = 32;
/// Length of an Ed25519 signature in bytes.
const ED25519_SIGNATURE: u64 = 64;
/// Length of an address in bytes.
const ADDRESS: u64 = 32;
/// Statement attached to every fit result.
pub const NOTICE: &str = "These are models, not a Solana specification. No public wire format \
exists for post-quantum signatures or keys. Results do not mean a transaction is valid on Solana.";

/// One instruction of a template.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct InstructionTemplate {
    /// Number of account indexes the instruction lists.
    pub accounts: u8,
    /// Length of the instruction data in bytes.
    pub data_bytes: u16,
}

/// One v0 address table lookup of a template.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct LookupTemplate {
    /// Writable indexes loaded from the table.
    pub writable: u8,
    /// Read-only indexes loaded from the table.
    pub readonly: u8,
}

/// A transaction shape: counts only, no real accounts or keys.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Template {
    /// Short name shown in output.
    pub name: String,
    /// Required signatures (one per signing address).
    pub signers: u8,
    /// Static addresses in the message, including signers and programs.
    pub addresses: u16,
    /// Instructions in order.
    pub instructions: Vec<InstructionTemplate>,
    /// v0 address table lookups. Ignored by legacy and v1.
    #[serde(default)]
    pub lookups: Vec<LookupTemplate>,
    /// v1 configuration bits set in the mask (4 bytes each). Ignored by legacy and v0.
    #[serde(default)]
    pub config_bits: u8,
}

/// Modelling assumption for carrying a post-quantum signature (ADR 0004).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, JsonSchema)]
#[serde(rename_all = "kebab-case")]
#[non_exhaustive]
pub enum FitModel {
    /// A: the 64-byte signature is replaced by the PQ signature.
    SignatureOnly,
    /// B: the signature and the signer's address are replaced by the PQ signature and PQ public key.
    SignatureAndKeyReplaceAddress,
    /// C: the signature is replaced by the PQ signature and the PQ public key is carried in addition.
    SignatureAndKeyInAddition,
}

impl FitModel {
    /// All models in display order.
    pub const ALL: [Self; 3] =
        [Self::SignatureOnly, Self::SignatureAndKeyReplaceAddress, Self::SignatureAndKeyInAddition];

    /// Letter used in ADR 0004.
    #[must_use]
    pub const fn letter(self) -> char {
        match self {
            Self::SignatureOnly => 'A',
            Self::SignatureAndKeyReplaceAddress => 'B',
            Self::SignatureAndKeyInAddition => 'C',
        }
    }

    /// One-line description.
    #[must_use]
    pub const fn description(self) -> &'static str {
        match self {
            Self::SignatureOnly => "PQ signature replaces the 64-byte signature",
            Self::SignatureAndKeyReplaceAddress => {
                "PQ signature and PQ key replace the signature and the signer address"
            }
            Self::SignatureAndKeyInAddition => {
                "PQ signature replaces the signature; PQ key is carried in addition"
            }
        }
    }
}

/// Size of a template in one format.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, JsonSchema)]
pub struct FormatFit {
    /// Serialized size in bytes.
    pub size: u64,
    /// Limit of the format in bytes.
    pub limit: u64,
    /// True when the size is within the limit and no protocol constraint is violated.
    pub fits: bool,
    /// `limit - size`. Negative when over the limit.
    pub headroom: i64,
    /// Protocol constraint the template violates in this format, if any.
    pub violation: Option<String>,
}

/// Result for one scheme under one model.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, JsonSchema)]
pub struct FitRow {
    /// Scheme.
    pub scheme: Scheme,
    /// Model. `None` for the Ed25519 baseline, which is the real format.
    pub model: Option<FitModel>,
    /// Public key length used, in bytes.
    pub public_key_len: usize,
    /// Signature length used, in bytes.
    pub signature_len: usize,
    /// Legacy format.
    pub legacy: FormatFit,
    /// Version 0 format.
    pub v0: FormatFit,
    /// Version 1 format (SIMD-0385).
    pub v1: FormatFit,
}

/// Fit results for one template.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, JsonSchema)]
pub struct FitTable {
    /// Template analysed.
    pub template: Template,
    /// Modelling statement that must accompany any display of the rows.
    pub notice: &'static str,
    /// Baseline first, then each PQ scheme under models A, B and C.
    pub rows: Vec<FitRow>,
}

type Res<T> = Result<T, Error>;

fn overflow() -> Error {
    Error::InvalidTemplate("size calculation overflowed".to_owned())
}

fn add(a: u64, b: u64) -> Res<u64> {
    a.checked_add(b).ok_or_else(overflow)
}

fn mul(a: u64, b: u64) -> Res<u64> {
    a.checked_mul(b).ok_or_else(overflow)
}

fn sub(a: u64, b: u64) -> Res<u64> {
    a.checked_sub(b).ok_or_else(overflow)
}

/// Length in bytes of a Solana compact-u16 (`shortvec`) holding `n`.
const fn shortvec_len(n: u64) -> u64 {
    if n < 0x80 {
        1
    } else if n < 0x4000 {
        2
    } else {
        3
    }
}

impl Template {
    /// Parses and validates a template from JSON.
    ///
    /// # Errors
    ///
    /// Returns [`Error::InvalidTemplate`] for malformed JSON, unknown fields or
    /// counts that no transaction format can hold.
    pub fn from_json(text: &str) -> Res<Self> {
        let template: Self =
            serde_json::from_str(text).map_err(|e| Error::InvalidTemplate(e.to_string()))?;
        template.validate()?;
        Ok(template)
    }

    /// Checks structural rules shared by every format.
    ///
    /// # Errors
    ///
    /// Returns [`Error::InvalidTemplate`] if a count is impossible.
    pub fn validate(&self) -> Res<()> {
        let bad = |text: &str| Err(Error::InvalidTemplate(text.to_owned()));
        if self.signers == 0 {
            return bad("signers must be at least 1 (the fee payer)");
        }
        if self.addresses < u16::from(self.signers) {
            return bad("addresses must be at least the number of signers");
        }
        if self.addresses > LEGACY_MAX_ADDRESSES {
            return bad("addresses must be at most 256 (one-byte indexes)");
        }
        if self.instructions.is_empty() {
            return bad("at least one instruction is required");
        }
        if self.instructions.len() > 255 {
            return bad("at most 255 instructions are supported");
        }
        if self.config_bits > MAX_CONFIG_BITS {
            return bad("config_bits must be at most 32");
        }
        Ok(())
    }

    /// Sum of account indexes over all instructions.
    fn instruction_accounts(&self) -> Res<u64> {
        self.instructions.iter().try_fold(0u64, |acc, i| add(acc, u64::from(i.accounts)))
    }

    /// Sum of instruction data bytes.
    fn instruction_data(&self) -> Res<u64> {
        self.instructions.iter().try_fold(0u64, |acc, i| add(acc, u64::from(i.data_bytes)))
    }

    /// Message body shared by legacy and v0: header, addresses, blockhash, instructions.
    fn legacy_message_body(&self) -> Res<u64> {
        let count = u64::try_from(self.instructions.len()).map_err(|_| overflow())?;
        let mut total = add(3, shortvec_len(u64::from(self.addresses)))?;
        total = add(total, mul(ADDRESS, u64::from(self.addresses))?)?;
        total = add(total, 32)?; // recent blockhash
        total = add(total, shortvec_len(count))?;
        for i in &self.instructions {
            total = add(total, 1)?; // program id index
            total = add(total, shortvec_len(u64::from(i.accounts)))?;
            total = add(total, u64::from(i.accounts))?;
            total = add(total, shortvec_len(u64::from(i.data_bytes)))?;
            total = add(total, u64::from(i.data_bytes))?;
        }
        Ok(total)
    }

    /// Everything except signature bytes, legacy format (includes the signature count prefix).
    fn legacy_fixed(&self) -> Res<u64> {
        add(shortvec_len(u64::from(self.signers)), self.legacy_message_body()?)
    }

    /// Everything except signature bytes, v0 format.
    fn v0_fixed(&self) -> Res<u64> {
        let mut total = add(self.legacy_fixed()?, 1)?; // version prefix 0x80
        let lookups = u64::try_from(self.lookups.len()).map_err(|_| overflow())?;
        total = add(total, shortvec_len(lookups))?;
        for l in &self.lookups {
            total = add(total, ADDRESS)?; // table address
            total = add(total, shortvec_len(u64::from(l.writable)))?;
            total = add(total, u64::from(l.writable))?;
            total = add(total, shortvec_len(u64::from(l.readonly)))?;
            total = add(total, u64::from(l.readonly))?;
        }
        Ok(total)
    }

    /// Everything except signature bytes, v1 format (SIMD-0385 layout).
    fn v1_fixed(&self) -> Res<u64> {
        // version 1 + header 3 + config mask 4 + lifetime 32 + instruction count 1 + address count 1
        let mut total = 42u64;
        total = add(total, mul(ADDRESS, u64::from(self.addresses))?)?;
        total = add(total, mul(4, u64::from(self.config_bits))?)?;
        // instruction header: program index 1 + account count 1 + data length 2
        let count = u64::try_from(self.instructions.len()).map_err(|_| overflow())?;
        total = add(total, mul(4, count)?)?;
        total = add(total, self.instruction_accounts()?)?;
        total = add(total, self.instruction_data()?)?;
        Ok(total)
    }

    fn v1_violation(&self) -> Option<String> {
        if self.signers > V1_MAX_SIGNATURES {
            return Some(format!("v1 allows at most {V1_MAX_SIGNATURES} signatures"));
        }
        if self.addresses > V1_MAX_ADDRESSES {
            return Some(format!("v1 allows at most {V1_MAX_ADDRESSES} addresses"));
        }
        if self.instructions.len() > V1_MAX_INSTRUCTIONS {
            return Some(format!("v1 allows at most {V1_MAX_INSTRUCTIONS} instructions"));
        }
        None
    }

    /// Serialized sizes with real 64-byte Ed25519 signatures: `(legacy, v0, v1)`.
    ///
    /// # Errors
    ///
    /// Returns [`Error::InvalidTemplate`] if the template is invalid or a size overflows.
    pub fn ed25519_sizes(&self) -> Res<(u64, u64, u64)> {
        self.validate()?;
        let sigs = mul(ED25519_SIGNATURE, u64::from(self.signers))?;
        Ok((
            add(self.legacy_fixed()?, sigs)?,
            add(self.v0_fixed()?, sigs)?,
            add(self.v1_fixed()?, sigs)?,
        ))
    }
}

fn fit(size: u64, limit: u64, violation: Option<String>) -> Res<FormatFit> {
    let size_signed = i64::try_from(size).map_err(|_| overflow())?;
    let limit_signed = i64::try_from(limit).map_err(|_| overflow())?;
    let headroom = limit_signed.checked_sub(size_signed).ok_or_else(overflow)?;
    Ok(FormatFit { size, limit, fits: headroom >= 0 && violation.is_none(), headroom, violation })
}

/// Bytes added per signer, relative to the non-signature part of the transaction.
///
/// Returns `(added, removed)` so the caller subtracts without signed arithmetic.
fn per_signer(scheme: Scheme, model: Option<FitModel>) -> (u64, u64) {
    let info = scheme.info();
    let sig = u64::try_from(info.signature_len).unwrap_or(u64::MAX);
    let key = u64::try_from(info.public_key_len).unwrap_or(u64::MAX);
    match model {
        None | Some(FitModel::SignatureOnly) => (sig, 0),
        Some(FitModel::SignatureAndKeyReplaceAddress) => (sig.saturating_add(key), ADDRESS),
        Some(FitModel::SignatureAndKeyInAddition) => (sig.saturating_add(key), 0),
    }
}

fn row(template: &Template, scheme: Scheme, model: Option<FitModel>) -> Res<FitRow> {
    let (added, removed) = per_signer(scheme, model);
    let signers = u64::from(template.signers);
    let total = |fixed: u64| -> Res<u64> {
        let with = add(fixed, mul(added, signers)?)?;
        sub(with, mul(removed, signers)?)
    };
    let info = scheme.info();
    Ok(FitRow {
        scheme,
        model,
        public_key_len: info.public_key_len,
        signature_len: info.signature_len,
        legacy: fit(total(template.legacy_fixed()?)?, LEGACY_LIMIT, None)?,
        v0: fit(total(template.v0_fixed()?)?, LEGACY_LIMIT, None)?,
        v1: fit(total(template.v1_fixed()?)?, V1_LIMIT, template.v1_violation())?,
    })
}

/// Builds the fit table for a template.
///
/// The first row is the Ed25519 baseline, which is the real format. Every other
/// scheme appears once per model.
///
/// # Errors
///
/// Returns [`Error::InvalidTemplate`] if the template is invalid.
pub fn analyze(template: &Template) -> Res<FitTable> {
    template.validate()?;
    let mut rows = vec![row(template, Scheme::Ed25519, None)?];
    for scheme in Scheme::ALL.into_iter().filter(|s| *s != Scheme::Ed25519) {
        for model in FitModel::ALL {
            rows.push(row(template, scheme, Some(model))?);
        }
    }
    Ok(FitTable { template: template.clone(), notice: NOTICE, rows })
}

/// Illustrative templates. They are shapes, not recorded transactions.
#[must_use]
pub fn examples() -> Vec<Template> {
    let ix = |accounts, data_bytes| InstructionTemplate { accounts, data_bytes };
    vec![
        Template {
            name: "sol-transfer".to_owned(),
            signers: 1,
            addresses: 3,
            instructions: vec![ix(2, 12)],
            lookups: Vec::new(),
            config_bits: 0,
        },
        Template {
            name: "spl-token-transfer".to_owned(),
            signers: 1,
            addresses: 4,
            instructions: vec![ix(3, 9)],
            lookups: Vec::new(),
            config_bits: 0,
        },
        Template {
            name: "two-instructions".to_owned(),
            signers: 1,
            addresses: 6,
            instructions: vec![ix(4, 60), ix(3, 60)],
            lookups: Vec::new(),
            config_bits: 0,
        },
        Template {
            name: "three-signers".to_owned(),
            signers: 3,
            addresses: 8,
            instructions: vec![ix(6, 40), ix(4, 20)],
            lookups: Vec::new(),
            config_bits: 0,
        },
    ]
}
