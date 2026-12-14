//! Limitations generator. Every report states what it could not see.
use crate::model::{AuthorityRole, ControlStructure, Finding, TargetKind};
use crate::scan::ScanResult;

/// Builds the limitations of a report: what the scanners said, plus gaps that always
/// apply and gaps that apply to the findings present. Duplicates are removed and the
/// order is fixed.
#[must_use]
pub fn build_limitations(result: &ScanResult, findings: &[Finding]) -> Vec<String> {
    let mut out: Vec<String> = result.scanned.limitations.clone();
    out.push(
        "No USD value is shown. Prices are not read, so amounts are raw units and the value factor uses SOL balances only.".to_owned(),
    );
    out.push(
        "Key age and activity are not assessed. Timelocks are not detected, so no timelock reduction is applied.".to_owned(),
    );
    out.push(
        "Scores rank authorities for review. They do not predict an attack, and no quantum computer is known to break Ed25519 today.".to_owned(),
    );
    let controls = || findings.iter().map(|finding| &finding.authority.control);
    if controls().any(|control| matches!(control, ControlStructure::SplMultisig { .. })) {
        out.push("A multisig of Ed25519 keys is still Ed25519. The multisig reduction reflects the risk of several keys being compromised together, not quantum immunity. Signer accounts were classified by the curve check only; their accounts were not read.".to_owned());
    }
    if controls().any(|control| matches!(control, ControlStructure::Pda { .. })) {
        out.push("Some authorities are PDAs. The program that can sign for them was not identified, so their risk is indirect and unresolved.".to_owned());
    }
    if controls().any(|control| matches!(control, ControlStructure::Program)) {
        out.push("Some authorities are programs. The keys that control those programs were not followed.".to_owned());
    }
    if controls().any(|control| matches!(control, ControlStructure::Unknown { .. })) {
        out.push(
            "Some authorities could not be classified. They are scored conservatively and need manual review."
                .to_owned(),
        );
    }
    if findings.iter().any(|finding| {
        finding
            .value
            .as_ref()
            .is_some_and(|value| value.tokens.iter().any(|t| t.decimals.is_none()))
    }) {
        out.push("Token decimals were not read, so token amounts are raw units.".to_owned());
    }
    if findings.iter().any(|finding| finding.authority.role == AuthorityRole::Staker)
        || result.target.kind == TargetKind::StakeAccount
    {
        out.push("Stake lockup custodians are not reported.".to_owned());
    }
    if !result.dependencies.is_empty() {
        out.push("Signature-dependency results are not part of any score. They show where to look. The transaction sample covers only the most recent transactions, and the binary check is a byte-pattern search.".to_owned());
    }
    out.push(
        "The upgrade authority, mint authority and freeze authority scores do not include the value held by the program or token, because that value is not measured.".to_owned(),
    );
    let mut seen = std::collections::BTreeSet::new();
    out.retain(|line| seen.insert(line.clone()));
    out
}
