//! Plain-text helpers shared by every renderer.
use lodemap_core::model::{
    AuthorityClass, AuthorityRole, Basis, BasisPoints, BinaryPattern, ControlStructure, Finding,
    ScoreFactors, SignatureDependency, TargetKind, ValueExposure, ValueInput,
};
use serde::Serialize;

/// The serde name of a unit-like enum value, such as `upgrade-authority`.
pub(crate) fn kebab<T: Serialize>(value: &T) -> String {
    serde_json::to_value(value)
        .ok()
        .and_then(|v| v.as_str().map(str::to_owned))
        .unwrap_or_else(|| "unknown".to_owned())
}

/// One decimal place from basis points, for example 7650 gives `76.5`. Rounds down.
pub(crate) fn tenths(bp: BasisPoints) -> String {
    let value = bp.get();
    format!("{}.{}", value / 100, (value % 100) / 10)
}

/// A score for display: `76.5 of 100`.
pub(crate) fn score_text(bp: BasisPoints) -> String {
    format!("{} of 100", tenths(bp))
}

pub(crate) fn basis_text(basis: Basis) -> &'static str {
    match basis {
        Basis::Observed => "observed",
        Basis::Heuristic => "heuristic",
        _ => "unknown",
    }
}

pub(crate) fn target_kind_text(kind: TargetKind) -> String {
    kebab(&kind)
}

/// What the control structure of an authority is, in words.
pub(crate) fn control_text(control: &ControlStructure) -> String {
    match control {
        ControlStructure::DirectKey => "single Ed25519 key".to_owned(),
        ControlStructure::SplMultisig { threshold, members } => {
            let direct = members.iter().filter(|m| m.class == AuthorityClass::DirectKey).count();
            format!(
                "SPL multisig, {threshold} of {} signers ({direct} are on-curve Ed25519 keys; still Ed25519)",
                members.len()
            )
        }
        ControlStructure::Pda { unresolved: true } => {
            "PDA (off-curve), controlling program not identified".to_owned()
        }
        ControlStructure::Pda { unresolved: false } => {
            "PDA (off-curve), controlling program identified".to_owned()
        }
        ControlStructure::Program => "executable program".to_owned(),
        ControlStructure::Immutable => "not set (immutable)".to_owned(),
        ControlStructure::Unknown { reason } => format!("unknown: {reason}"),
        _ => "unrecognised control structure".to_owned(),
    }
}

/// Short description of what an authority role can do.
pub(crate) fn role_summary(role: AuthorityRole) -> &'static str {
    match role {
        AuthorityRole::UpgradeAuthority => "Can replace the code of a program.",
        AuthorityRole::MintAuthority => "Can mint new tokens.",
        AuthorityRole::FreezeAuthority => "Can freeze token accounts.",
        AuthorityRole::Staker => "Can delegate and manage a stake account.",
        AuthorityRole::Withdrawer => "Can withdraw funds from a stake account.",
        AuthorityRole::TokenOwner => "Owns a token account.",
        AuthorityRole::ExtensionAuthority => "Holds a Token-2022 extension authority.",
        AuthorityRole::WalletKey => "Controls the SOL and token accounts of a wallet.",
        AuthorityRole::MultisigSigner => "Is one signer of a multisig account.",
        _ => "Authority role not described.",
    }
}

/// Where the value factor came from, in words.
pub(crate) fn value_input_text(input: ValueInput) -> &'static str {
    match input {
        ValueInput::NotApplicable => "not applicable to this role",
        ValueInput::Measured => "from a balance that was read",
        ValueInput::Unavailable => "balance not read, neutral factor used",
        _ => "unknown",
    }
}

/// The factors behind a score on one line.
pub(crate) fn factors_text(factors: ScoreFactors) -> String {
    format!(
        "role weight {}%, control factor {}%, value factor {}% ({})",
        tenths(factors.role_weight),
        tenths(factors.control_factor),
        tenths(factors.value_factor),
        value_input_text(factors.value_input)
    )
}

/// Value an authority can reach. Raw units only; prices are never read.
pub(crate) fn value_lines(value: &ValueExposure) -> Vec<String> {
    let mut lines = Vec::new();
    if let Some(lamports) = value.lamports {
        lines.push(format!("{} lamports (USD value unavailable: prices are not read)", lamports.0));
    }
    for token in &value.tokens {
        let decimals = token.decimals.map_or_else(
            || "decimals not read".to_owned(),
            |decimals| format!("{decimals} decimals"),
        );
        lines.push(format!("token {}: {} raw units ({decimals})", token.mint, token.raw_amount.0));
    }
    lines
}

/// Address text of a finding's authority, or `none` when the authority is not set.
pub(crate) fn authority_key_text(finding: &Finding) -> String {
    finding.authority.key.map_or_else(|| "none".to_owned(), |key| key.to_string())
}

/// Description of a binary pattern.
pub(crate) const fn pattern_text(pattern: BinaryPattern) -> &'static str {
    match pattern {
        BinaryPattern::Ed25519ProgramId => "Ed25519 precompile program id (32 bytes)",
        BinaryPattern::InstructionsSysvarId => "Instructions sysvar id (32 bytes)",
        BinaryPattern::CurveSyscallName => "text \"sol_curve_\" (curve syscall names)",
        BinaryPattern::Ed25519Text => "text \"ed25519\", any case",
        BinaryPattern::Curve25519Text => "text \"curve25519\", any case",
        _ => "unrecognised pattern",
    }
}

/// Plain-text lines that describe one signature-dependency result.
pub(crate) fn dependency_lines(dependency: &SignatureDependency) -> Vec<String> {
    let mut lines =
        vec![format!("Basis: {}", basis_text(dependency.basis)), dependency.summary.clone()];
    if let Some(sample) = &dependency.sample {
        let window = match (sample.oldest_slot, sample.newest_slot) {
            (Some(oldest), Some(newest)) => format!(", slots {} to {}", oldest.0, newest.0),
            _ => String::new(),
        };
        lines.push(format!(
            "Sample: {} signatures requested, {} successful transactions read, {} contain an Ed25519 precompile instruction{window}",
            sample.requested, sample.examined, sample.matching
        ));
        for signature in &sample.matching_signatures {
            lines.push(format!("Example transaction: {signature}"));
        }
    }
    for reference in &dependency.references {
        lines.push(format!(
            "Binary pattern: {}, {} match(es)",
            pattern_text(reference.pattern),
            reference.matches
        ));
    }
    if let Some(bytes) = dependency.bytes_examined {
        lines.push(format!("Binary bytes read: {bytes}"));
    }
    for item in &dependency.evidence {
        lines.push(format!(
            "Evidence: {} on {} at slot {}: {}",
            item.rpc_method, item.account, item.slot.0, item.note
        ));
    }
    lines
}
