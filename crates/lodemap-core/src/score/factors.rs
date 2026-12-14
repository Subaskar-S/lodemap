//! The weight table and factor functions of formula `v0.1`.
//!
//! Every number here has a written rationale in `docs/methodology.md`. A test checks that
//! the document lists each role weight, so the two cannot drift apart silently.
use super::is_value_bound;
use crate::model::{AuthorityClass, AuthorityRole, ControlStructure, ValueExposure, ValueInput};

const FULL: u16 = 10_000;

/// Lamports in one SOL.
const LAMPORTS_PER_SOL: u64 = 1_000_000_000;

/// Control factor of a PDA whose controlling program is not identified.
pub(super) const CONTROL_PDA_UNRESOLVED: u16 = 4_000;
/// Control factor of a PDA whose controlling program is identified. Not produced by any scanner yet.
pub(super) const CONTROL_PDA_RESOLVED: u16 = 3_000;
/// Control factor of an executable authority.
pub(super) const CONTROL_PROGRAM: u16 = 4_000;
/// Control factor of an authority that could not be classified. Never treated as safe.
pub(super) const CONTROL_UNKNOWN: u16 = 5_000;
/// Reduction per additional independent signer required by a multisig.
pub(super) const MULTISIG_STEP: u16 = 1_500;
/// Largest total multisig reduction. A multisig of Ed25519 keys is still Ed25519.
pub(super) const MULTISIG_MAX_REDUCTION: u16 = 4_000;

/// Value factor when a value-bound role has no balance information.
pub(super) const VALUE_UNAVAILABLE: u16 = 5_000;
/// Smallest value factor of a value-bound role with a measured balance.
pub(super) const VALUE_FLOOR: u16 = 2_500;
/// Lowest value factor when any token balance is above zero (tokens cannot be priced).
pub(super) const VALUE_TOKENS_PRESENT: u16 = 5_000;

/// SOL tiers: `(minimum whole SOL, value factor)`, ascending. Saturates at the last entry.
pub(super) const SOL_TIERS: [(u64, u16); 6] =
    [(0, 2_500), (1, 4_000), (10, 5_500), (100, 7_000), (1_000, 8_500), (10_000, 10_000)];

/// Weight of an authority role, in basis points.
#[must_use]
pub const fn role_weight(role: AuthorityRole) -> u16 {
    match role {
        AuthorityRole::UpgradeAuthority => 10_000,
        AuthorityRole::MintAuthority => 9_000,
        AuthorityRole::Withdrawer | AuthorityRole::WalletKey => 8_000,
        AuthorityRole::TokenOwner => 6_000,
        AuthorityRole::FreezeAuthority
        | AuthorityRole::Staker
        | AuthorityRole::ExtensionAuthority => 5_000,
        AuthorityRole::MultisigSigner => 4_000,
    }
}

/// Control factor of a control structure, in basis points.
///
/// A multisig is reduced by `MULTISIG_STEP` for each independent on-curve signer
/// beyond the first that the threshold requires, up to `MULTISIG_MAX_REDUCTION`.
/// Signers that are not direct keys do not count as independent.
#[must_use]
pub fn control_factor(control: &ControlStructure) -> u16 {
    match control {
        ControlStructure::DirectKey => FULL,
        ControlStructure::SplMultisig { threshold, members } => {
            let direct =
                members.iter().filter(|member| member.class == AuthorityClass::DirectKey).count();
            let effective = usize::from(*threshold).min(direct);
            let extra = u64::try_from(effective.saturating_sub(1)).unwrap_or(u64::MAX);
            let reduction = u64::from(MULTISIG_STEP)
                .saturating_mul(extra)
                .min(u64::from(MULTISIG_MAX_REDUCTION));
            FULL.saturating_sub(u16::try_from(reduction).unwrap_or(MULTISIG_MAX_REDUCTION))
        }
        ControlStructure::Pda { unresolved: true } => CONTROL_PDA_UNRESOLVED,
        ControlStructure::Pda { unresolved: false } => CONTROL_PDA_RESOLVED,
        ControlStructure::Program => CONTROL_PROGRAM,
        ControlStructure::Immutable => 0,
        ControlStructure::Unknown { .. } => CONTROL_UNKNOWN,
    }
}

/// Value factor in basis points, and where it came from.
///
/// Roles that do not depend on a balance (upgrade, mint, freeze, extension, multisig
/// signer) always get the full factor. Value-bound roles use the SOL tiers; any token
/// balance above zero raises the factor to at least `VALUE_TOKENS_PRESENT` because
/// tokens are not priced. The result never decreases when value increases.
#[must_use]
pub fn value_factor(role: AuthorityRole, value: Option<&ValueExposure>) -> (u16, ValueInput) {
    if !is_value_bound(role) {
        return (FULL, ValueInput::NotApplicable);
    }
    let Some(value) = value else {
        return (VALUE_UNAVAILABLE, ValueInput::Unavailable);
    };
    let Some(lamports) = value.lamports else {
        if has_tokens(value) {
            return (VALUE_TOKENS_PRESENT, ValueInput::Measured);
        }
        return (VALUE_UNAVAILABLE, ValueInput::Unavailable);
    };
    let sol_factor = SOL_TIERS
        .iter()
        .rev()
        .find(|(min_sol, _)| lamports.0 >= min_sol.saturating_mul(LAMPORTS_PER_SOL))
        .map_or(VALUE_FLOOR, |(_, factor)| *factor);
    let factor = if has_tokens(value) { sol_factor.max(VALUE_TOKENS_PRESENT) } else { sol_factor };
    (factor, ValueInput::Measured)
}

fn has_tokens(value: &ValueExposure) -> bool {
    value.tokens.iter().any(|token| token.raw_amount.0 > 0)
}
