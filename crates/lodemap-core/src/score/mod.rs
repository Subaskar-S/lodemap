//! Risk scoring, formula `v0.1`. Documented in `docs/methodology.md`.
//!
//! ```text
//! score_bp = role_weight * control_factor * value_factor / 10_000^2   (integer, rounded down)
//! ```
//!
//! All factors are basis points. There is no floating point, no clock and no randomness,
//! so the same input gives the same score on every platform.
//!
//! A multisig of Ed25519 keys is still Ed25519. The multisig reduction models the
//! operational risk of several keys being compromised together. It is not quantum
//! immunity, and reports say so.
mod factors;

pub use factors::{control_factor, role_weight, value_factor};

use crate::model::{
    AuthorityRole, BasisPoints, ControlStructure, MAX_BASIS_POINTS, ScoreFactors, ValueExposure,
};

/// Version of the scoring formula. Embedded in every report.
pub const FORMULA_VERSION: &str = "v0.1";

/// Basis-point scale: 10,000 is a factor of 1.0.
const SCALE: u64 = 10_000;

/// Computes the score and its factors for one authority.
///
/// `value` is the value the authority can reach, if it was read.
#[must_use]
pub fn score_authority(
    role: AuthorityRole,
    control: &ControlStructure,
    value: Option<&ValueExposure>,
) -> (BasisPoints, ScoreFactors) {
    let role_bp = role_weight(role);
    let control_bp = control_factor(control);
    let (value_bp, value_input) = value_factor(role, value);
    let product = u64::from(role_bp)
        .saturating_mul(u64::from(control_bp))
        .saturating_mul(u64::from(value_bp))
        .checked_div(SCALE.saturating_mul(SCALE))
        .unwrap_or(0);
    let score = u16::try_from(product).unwrap_or(MAX_BASIS_POINTS);
    let factors = ScoreFactors {
        role_weight: BasisPoints::saturating(role_bp),
        control_factor: BasisPoints::saturating(control_bp),
        value_factor: BasisPoints::saturating(value_bp),
        value_input,
    };
    (BasisPoints::saturating(score), factors)
}

/// Whether the score of `role` depends on the balance the authority can reach.
#[must_use]
pub const fn is_value_bound(role: AuthorityRole) -> bool {
    matches!(
        role,
        AuthorityRole::Staker
            | AuthorityRole::Withdrawer
            | AuthorityRole::TokenOwner
            | AuthorityRole::WalletKey
    )
}
