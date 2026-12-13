//! Integer newtypes for amounts, slots and scores. No floating point anywhere.

use schemars::JsonSchema;
use serde::de::Error as _;
use serde::{Deserialize, Deserializer, Serialize, Serializer};

/// Largest score value: 10,000 basis points is 100.00 on the display scale.
pub const MAX_BASIS_POINTS: u16 = 10_000;

/// A Solana slot number. Serialised as a JSON number (slots stay far below 2^53).
#[derive(
    Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize, JsonSchema,
)]
#[serde(transparent)]
pub struct Slot(pub u64);

/// An amount in lamports. Serialised as a decimal string because the value can
/// exceed the integer range of JavaScript numbers.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Lamports(pub u64);

/// A raw token amount in the mint's smallest unit. Serialised as a decimal string.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct RawAmount(pub u64);

macro_rules! decimal_string {
    ($ty:ident, $what:literal) => {
        impl Serialize for $ty {
            fn serialize<S: Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
                s.collect_str(&self.0)
            }
        }
        impl<'de> Deserialize<'de> for $ty {
            fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
                let text = String::deserialize(d)?;
                if text.is_empty() || !text.bytes().all(|b| b.is_ascii_digit()) {
                    return Err(D::Error::custom(concat!($what, " must be a decimal string")));
                }
                text.parse::<u64>()
                    .map(Self)
                    .map_err(|_| D::Error::custom(concat!($what, " does not fit in 64 bits")))
            }
        }
        impl JsonSchema for $ty {
            fn schema_name() -> std::borrow::Cow<'static, str> {
                stringify!($ty).into()
            }
            fn json_schema(_: &mut schemars::SchemaGenerator) -> schemars::Schema {
                schemars::json_schema!({
                    "type": "string",
                    "pattern": "^[0-9]{1,20}$",
                    "description": concat!($what, " as a decimal string (unsigned 64-bit)")
                })
            }
        }
    };
}
decimal_string!(Lamports, "lamports");
decimal_string!(RawAmount, "raw token amount");

/// A score or factor in basis points, from 0 to 10,000.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, JsonSchema)]
#[serde(transparent)]
pub struct BasisPoints(#[schemars(range(min = 0, max = 10000))] u16);

impl BasisPoints {
    /// Creates a value, or `None` if it exceeds 10,000.
    #[must_use]
    pub const fn new(value: u16) -> Option<Self> {
        if value <= MAX_BASIS_POINTS { Some(Self(value)) } else { None }
    }

    /// Creates a value, clamping anything above 10,000 to 10,000.
    #[must_use]
    pub const fn saturating(value: u16) -> Self {
        if value <= MAX_BASIS_POINTS { Self(value) } else { Self(MAX_BASIS_POINTS) }
    }

    /// The raw value in basis points.
    #[must_use]
    pub const fn get(self) -> u16 {
        self.0
    }
}

impl<'de> Deserialize<'de> for BasisPoints {
    fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let value = u16::deserialize(d)?;
        Self::new(value).ok_or_else(|| D::Error::custom("basis points must be at most 10000"))
    }
}

#[cfg(test)]
mod tests {
    use super::{BasisPoints, Lamports};

    #[test]
    fn basis_points_above_max_is_rejected() {
        assert!(BasisPoints::new(10_001).is_none());
        assert_eq!(BasisPoints::new(10_000).unwrap().get(), 10_000);
        assert_eq!(BasisPoints::saturating(u16::MAX).get(), 10_000);
        assert!(serde_json::from_str::<BasisPoints>("10001").is_err());
        assert!(serde_json::from_str::<BasisPoints>("-1").is_err());
    }

    #[test]
    fn lamports_round_trip_as_decimal_string_beyond_js_range() {
        let value = Lamports(u64::MAX);
        let json = serde_json::to_string(&value).unwrap();
        assert_eq!(json, "\"18446744073709551615\"");
        assert_eq!(serde_json::from_str::<Lamports>(&json).unwrap(), value);
    }

    #[test]
    fn lamports_rejects_numbers_signs_and_overflow() {
        assert!(serde_json::from_str::<Lamports>("5").is_err());
        assert!(serde_json::from_str::<Lamports>("\"-5\"").is_err());
        assert!(serde_json::from_str::<Lamports>("\"+5\"").is_err());
        assert!(serde_json::from_str::<Lamports>("\"\"").is_err());
        assert!(serde_json::from_str::<Lamports>("\"18446744073709551616\"").is_err());
    }
}
