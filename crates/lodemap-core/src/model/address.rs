//! A Solana address as 32 bytes, written in base58.

use schemars::JsonSchema;
use serde::de::Error as _;
use serde::{Deserialize, Deserializer, Serialize, Serializer};
use std::fmt;
use std::str::FromStr;

/// Reasons an address string is rejected.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
#[non_exhaustive]
pub enum AddressError {
    /// The text is not valid base58.
    #[error("address is not valid base58")]
    NotBase58,
    /// The decoded value is not 32 bytes long.
    #[error("address decodes to {0} bytes, expected 32")]
    WrongLength(usize),
}

/// A Solana account address (an Ed25519 public key or a program-derived address).
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Address([u8; 32]);

impl Address {
    /// Wraps 32 raw bytes.
    #[must_use]
    pub const fn new(bytes: [u8; 32]) -> Self {
        Self(bytes)
    }

    /// The raw bytes.
    #[must_use]
    pub const fn as_bytes(&self) -> &[u8; 32] {
        &self.0
    }
}

impl FromStr for Address {
    type Err = AddressError;

    fn from_str(text: &str) -> Result<Self, Self::Err> {
        let bytes = bs58::decode(text).into_vec().map_err(|_| AddressError::NotBase58)?;
        let array: [u8; 32] =
            bytes.try_into().map_err(|v: Vec<u8>| AddressError::WrongLength(v.len()))?;
        Ok(Self(array))
    }
}

impl fmt::Display for Address {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&bs58::encode(self.0).into_string())
    }
}

impl fmt::Debug for Address {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Address({self})")
    }
}

impl Serialize for Address {
    fn serialize<S: Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        s.collect_str(self)
    }
}

impl<'de> Deserialize<'de> for Address {
    fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let text = String::deserialize(d)?;
        text.parse().map_err(D::Error::custom)
    }
}

impl JsonSchema for Address {
    fn schema_name() -> std::borrow::Cow<'static, str> {
        "Address".into()
    }

    fn json_schema(_: &mut schemars::SchemaGenerator) -> schemars::Schema {
        schemars::json_schema!({
            "type": "string",
            "pattern": "^[1-9A-HJ-NP-Za-km-z]{32,44}$",
            "description": "Solana address: 32 bytes in base58"
        })
    }
}

#[cfg(test)]
mod tests {
    use super::{Address, AddressError};

    const USDC_MINT: &str = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

    #[test]
    fn parse_real_mainnet_address_round_trips() {
        let address: Address = USDC_MINT.parse().unwrap();
        assert_eq!(address.to_string(), USDC_MINT);
        let json = serde_json::to_string(&address).unwrap();
        assert_eq!(serde_json::from_str::<Address>(&json).unwrap(), address);
    }

    #[test]
    fn parse_system_program_is_all_zero_bytes() {
        let address: Address = "11111111111111111111111111111111".parse().unwrap();
        assert_eq!(address.as_bytes(), &[0u8; 32]);
    }

    #[test]
    fn parse_rejects_bad_input() {
        assert_eq!("0OIl".parse::<Address>(), Err(AddressError::NotBase58));
        assert_eq!("1111".parse::<Address>(), Err(AddressError::WrongLength(4)));
        assert!("".parse::<Address>().is_err());
        assert!(serde_json::from_str::<Address>("42").is_err());
    }
}
