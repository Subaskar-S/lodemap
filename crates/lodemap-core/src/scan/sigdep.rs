//! Signature-dependency scanner (R3): where a program may rely on Ed25519 signature checks.
//!
//! Two independent checks, both bounded:
//!
//! 1. **Observed.** Read a small sample of recent successful transactions that involve
//!    the program and count those that also contain an Ed25519 precompile instruction.
//!    This shows co-occurrence in one transaction. It does not prove that the program
//!    consumes the precompile's result.
//! 2. **Heuristic.** Search the program binary for byte patterns associated with
//!    signature checks. A match is never confirmation, and no match is not proof of absence.
//!
//! A failure in one check never hides the other. Every gap is added to the limitations.
use super::ScanResult;
use crate::model::{
    Address, Basis, BinaryPattern, BinaryReference, DependencyKind, Evidence, SignatureDependency,
    SignatureSample, Slot, TargetKind,
};
use crate::rpc::{DataSlice, RpcClient, RpcError};
use std::future::Future;
use std::time::Duration;
use tokio::time::{Instant, timeout_at};

/// Id of the Ed25519 signature-verification precompile.
pub const ED25519_PROGRAM: &str = "Ed25519SigVerify111111111111111111111111111";
/// Id of the Instructions sysvar.
pub const INSTRUCTIONS_SYSVAR: &str = "Sysvar1nstructions1111111111111111111111111";
/// Largest allowed `sample`.
pub const MAX_SAMPLE: u32 = 100;
/// Bytes read per request when reading a program binary.
const CHUNK: usize = 1024 * 1024;
/// Signatures kept as examples.
const EXAMPLES: usize = 5;
/// Where the program binary starts inside a `ProgramData` account.
const BINARY_OFFSET: usize = super::PROGRAMDATA_HEADER_LEN;

/// Bounds of the signature-dependency scan.
#[derive(Debug, Clone)]
#[non_exhaustive]
pub struct SignatureScanOptions {
    /// Recent signatures to ask for, 1 to [`MAX_SAMPLE`]. Failed transactions are skipped.
    pub sample: u32,
    /// Total time the whole scan may take. Each RPC call is cut off when it runs out.
    pub budget: Duration,
    /// Most bytes of the program binary to read.
    pub max_binary_bytes: usize,
}

impl Default for SignatureScanOptions {
    fn default() -> Self {
        Self { sample: 20, budget: Duration::from_secs(30), max_binary_bytes: 10 * 1024 * 1024 }
    }
}

impl SignatureScanOptions {
    /// Sets the sample size, clamped to 1 to [`MAX_SAMPLE`].
    #[must_use]
    pub fn with_sample(mut self, sample: u32) -> Self {
        self.sample = sample.clamp(1, MAX_SAMPLE);
        self
    }

    /// Sets the time budget.
    #[must_use]
    pub const fn with_budget(mut self, budget: Duration) -> Self {
        self.budget = budget;
        self
    }
}

/// Why a bounded call did not return a value.
enum Stop {
    Rpc(RpcError),
    Deadline,
}

async fn within<T>(
    deadline: Instant,
    call: impl Future<Output = Result<T, RpcError>>,
) -> Result<T, Stop> {
    match timeout_at(deadline, call).await {
        Ok(Ok(value)) => Ok(value),
        Ok(Err(error)) => Err(Stop::Rpc(error)),
        Err(_) => Err(Stop::Deadline),
    }
}

fn stop_text(stop: &Stop, budget: Duration) -> String {
    match stop {
        Stop::Rpc(error) => error.to_string(),
        Stop::Deadline => format!("the time budget of {} s ran out", budget.as_secs()),
    }
}

/// Runs both checks for a program target and adds the results to `result`.
///
/// Does nothing for other targets. RPC failures and an exhausted budget become
/// limitations. They never fail the scan.
pub async fn scan_signature_dependencies<R: RpcClient>(
    rpc: &R,
    result: &mut ScanResult,
    options: &SignatureScanOptions,
) {
    if result.target.kind != TargetKind::UpgradeableProgram {
        return;
    }
    let program = result.target.address;
    let now = Instant::now();
    let deadline = now.checked_add(options.budget).unwrap_or(now);
    let sample = options.sample.clamp(1, MAX_SAMPLE);
    let mut found: Vec<SignatureDependency> = Vec::new();
    let mut limitations: Vec<String> = Vec::new();

    match sample_precompile(rpc, &program, sample, deadline, options.budget).await {
        Ok((dependency, notes)) => {
            found.push(dependency);
            limitations.extend(notes);
        }
        Err(note) => limitations.push(note),
    }
    match result.scanned.program_data {
        Some(program_data) => match check_binary(rpc, &program_data, deadline, options).await {
            Ok((dependency, notes)) => {
                found.push(dependency);
                limitations.extend(notes);
            }
            Err(note) => limitations.push(note),
        },
        None => limitations.push(
            "The program binary check was skipped because the ProgramData address is not known."
                .to_owned(),
        ),
    }
    for (index, dependency) in found.iter_mut().enumerate() {
        dependency.id = format!("LODE-DEP-{:03}", index.saturating_add(1));
    }
    result.dependencies.extend(found);
    result.scanned.limitations.extend(limitations);
}

/// Check 1: Ed25519 precompile in a sample of recent transactions.
async fn sample_precompile<R: RpcClient>(
    rpc: &R,
    program: &Address,
    sample: u32,
    deadline: Instant,
    budget: Duration,
) -> Result<(SignatureDependency, Vec<String>), String> {
    let skipped = |why: &str| format!("The Ed25519 precompile check could not run: {why}.");
    let signatures = within(deadline, rpc.get_signatures_for_address(program, sample))
        .await
        .map_err(|stop| skipped(&stop_text(&stop, budget)))?;
    let listed = signatures.len();
    let successful: Vec<_> = signatures.into_iter().filter(|s| !s.failed).collect();
    let Some(newest) = successful.first().map(|s| s.slot) else {
        return Err(skipped(
            "no recent successful transactions involve this program, so there was nothing to read",
        ));
    };

    let mut examined = 0_u32;
    let mut matching = 0_u32;
    let mut examples: Vec<String> = Vec::new();
    let mut slots: Vec<Slot> = Vec::new();
    let mut notes: Vec<String> = Vec::new();
    let mut unavailable = 0_u32;
    for info in &successful {
        match within(deadline, rpc.get_transaction_summary(&info.signature)).await {
            Ok(Some(tx)) if !tx.failed => {
                examined = examined.saturating_add(1);
                slots.push(tx.slot);
                if tx.program_ids.iter().any(|id| id.to_string() == ED25519_PROGRAM) {
                    matching = matching.saturating_add(1);
                    if examples.len() < EXAMPLES {
                        examples.push(info.signature.clone());
                    }
                }
            }
            Ok(_) => unavailable = unavailable.saturating_add(1),
            Err(stop) => {
                notes.push(format!(
                    "The Ed25519 precompile check stopped early after {examined} of {} transactions: {}.",
                    successful.len(),
                    stop_text(&stop, budget)
                ));
                break;
            }
        }
    }
    if unavailable > 0 {
        notes.push(format!(
            "{unavailable} sampled transaction(s) could not be read (no longer available or failed) and were left out of the Ed25519 precompile check."
        ));
    }
    if examined == 0 {
        return Err(notes.pop().unwrap_or_else(|| skipped("no transaction could be read")));
    }
    let newest_slot = slots.iter().copied().max();
    let oldest_slot = slots.iter().copied().min();
    let summary = format!(
        "{matching} of {examined} sampled successful transactions that involve this program also contain an Ed25519 precompile instruction. This shows the two appear in the same transaction. It does not show that the program uses the result, and a sample of recent transactions cannot show that the program never does.",
    );
    let evidence = vec![
        Evidence {
            rpc_method: "getSignaturesForAddress".to_owned(),
            account: *program,
            slot: newest,
            note: format!(
                "{listed} most recent signatures requested, {} successful",
                successful.len()
            ),
        },
        Evidence {
            rpc_method: "getTransaction".to_owned(),
            account: *program,
            slot: newest_slot.unwrap_or(newest),
            note: format!(
                "{examined} transactions read; instruction program ids compared with the Ed25519 precompile"
            ),
        },
    ];
    let dependency = SignatureDependency {
        id: String::new(),
        kind: DependencyKind::Ed25519PrecompileUse,
        basis: Basis::Observed,
        summary,
        sample: Some(SignatureSample {
            requested: sample,
            examined,
            matching,
            matching_signatures: examples,
            newest_slot,
            oldest_slot,
        }),
        references: Vec::new(),
        bytes_examined: None,
        evidence,
    };
    Ok((dependency, notes))
}

/// Check 2: byte patterns in the program binary. Returns the result and any notes.
async fn check_binary<R: RpcClient>(
    rpc: &R,
    program_data: &Address,
    deadline: Instant,
    options: &SignatureScanOptions,
) -> Result<(SignatureDependency, Vec<String>), String> {
    let skipped = |why: &str| format!("The program binary check could not run: {why}.");
    let mut binary: Vec<u8> = Vec::new();
    let mut slot = Slot(0);
    let mut notes: Vec<String> = Vec::new();
    loop {
        let remaining = options.max_binary_bytes.saturating_sub(binary.len());
        if remaining == 0 {
            notes.push(format!(
                "The program binary is larger than the {} byte limit, so only the first {} bytes were checked.",
                options.max_binary_bytes,
                binary.len()
            ));
            break;
        }
        let slice = DataSlice {
            offset: BINARY_OFFSET.saturating_add(binary.len()),
            length: CHUNK.min(remaining),
        };
        let response = match within(deadline, rpc.get_account(program_data, Some(slice))).await {
            Ok(response) => response,
            Err(stop) => {
                if binary.is_empty() {
                    return Err(skipped(&stop_text(&stop, options.budget)));
                }
                notes.push(format!(
                    "Reading the program binary stopped after {} bytes: {}.",
                    binary.len(),
                    stop_text(&stop, options.budget)
                ));
                break;
            }
        };
        slot = response.slot;
        let Some(account) = response.value else {
            return Err(skipped("the ProgramData account does not exist"));
        };
        let chunk = account.data;
        if chunk.is_empty() {
            break;
        }
        // Accounts are padded with zeros after the binary. Stop at the first all-zero chunk.
        let padding = chunk.iter().all(|byte| *byte == 0);
        if padding && !binary.is_empty() {
            break;
        }
        let full = chunk.len() == slice.length;
        binary.extend_from_slice(&chunk);
        if !full {
            break;
        }
    }
    // The account is padded with zeros after the binary. Do not count the padding.
    let used = binary.iter().rposition(|byte| *byte != 0).map_or(0, |last| last.saturating_add(1));
    binary.truncate(used);
    if binary.is_empty() {
        return Err(skipped("the ProgramData account holds no binary"));
    }
    let references = count_references(&binary);
    let summary = if references.is_empty() {
        "None of the byte patterns associated with Ed25519 signature checks were found in the program binary. This is a heuristic: it does not show that the program has no signature checks. Programs built for newer SBPF versions can call syscalls by number, which this check cannot see.".to_owned()
    } else {
        "The program binary contains byte patterns that can be associated with Ed25519 signature checks (see references). This is a heuristic: a match does not show that the program verifies signatures. Some programs read the Instructions sysvar for other reasons.".to_owned()
    };
    let dependency = SignatureDependency {
        id: String::new(),
        kind: DependencyKind::BinaryReference,
        basis: Basis::Heuristic,
        summary,
        sample: None,
        references,
        bytes_examined: u64::try_from(binary.len()).ok(),
        evidence: vec![Evidence {
            rpc_method: "getAccountInfo".to_owned(),
            account: *program_data,
            slot,
            note: format!(
                "{} bytes of the program binary read and searched, not counting trailing zero padding",
                binary.len()
            ),
        }],
    };
    Ok((dependency, notes))
}

/// Counts every pattern in `binary` and returns the ones that occur, in a fixed order.
#[must_use]
pub fn count_references(binary: &[u8]) -> Vec<BinaryReference> {
    let ed25519 = bs58::decode(ED25519_PROGRAM).into_vec().unwrap_or_default();
    let sysvar = bs58::decode(INSTRUCTIONS_SYSVAR).into_vec().unwrap_or_default();
    let patterns: [(BinaryPattern, u32); 5] = [
        (BinaryPattern::Ed25519ProgramId, count(binary, &ed25519, false)),
        (BinaryPattern::InstructionsSysvarId, count(binary, &sysvar, false)),
        (BinaryPattern::CurveSyscallName, count(binary, b"sol_curve_", false)),
        (BinaryPattern::Ed25519Text, count(binary, b"ed25519", true)),
        (BinaryPattern::Curve25519Text, count(binary, b"curve25519", true)),
    ];
    patterns
        .into_iter()
        .filter(|(_, matches)| *matches > 0)
        .map(|(pattern, matches)| BinaryReference { pattern, matches })
        .collect()
}

/// Number of (possibly overlapping) occurrences of `needle`. An empty needle matches nothing.
fn count(haystack: &[u8], needle: &[u8], ignore_case: bool) -> u32 {
    if needle.is_empty() {
        return 0;
    }
    let hits =
        haystack
            .windows(needle.len())
            .filter(|window| {
                if ignore_case { window.eq_ignore_ascii_case(needle) } else { *window == needle }
            })
            .count();
    u32::try_from(hits).unwrap_or(u32::MAX)
}
