//! Signature-dependency scanner: recorded mainnet data and a mock client for bounds and failures.
//!
//! Synthetic data here is labelled as such and is only used to exercise edge cases that real
//! data does not contain (no match, failed transactions, slow or failing RPC).
#![allow(
    clippy::unwrap_used,
    clippy::expect_used,
    clippy::indexing_slicing,
    clippy::panic,
    clippy::arithmetic_side_effects,
    clippy::assert_is_empty,
    clippy::unused_async,
    clippy::unused_async_trait_impl
)]
use lodemap_core::model::{
    Address, Basis, BinaryPattern, Cluster, DependencyKind, Slot, Target, TargetKind,
};
use lodemap_core::rpc::{
    Account, DataSlice, FixtureTransport, Response, Rpc, RpcClient, RpcError, SignatureInfo,
    TokenAccount, TransactionSummary,
};
use lodemap_core::scan::{
    ED25519_PROGRAM, INSTRUCTIONS_SYSVAR, ScanResult, Scanned, SignatureScanOptions,
    count_references, scan, scan_signature_dependencies,
};
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::Duration;

const FIXTURES: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/mainnet");
/// A program recorded on 14 Dec 2026 whose recent transactions contain the precompile.
const RECORDED_PROGRAM: &str = "DoVEsk76QybCEHQGzkvYPWLQu9gzNoZZZt3TPiL597e";
const PROGRAM: &str = "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4";
const PROGRAM_DATA: &str = "4Ec7ZxZS6Sbdg5UGSLHbAnM7GQHp2eFd4KYWRexAipQT";
const OTHER_PROGRAM: &str = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

fn addr(text: &str) -> Address {
    text.parse().unwrap()
}

fn signature(n: usize) -> String {
    // 88 base58 characters. The value is synthetic.
    format!("{n:0>88}").replace('0', "1")
}

#[tokio::test]
async fn recorded_program_shows_precompile_use_and_a_labelled_heuristic() {
    let rpc = Rpc::new(FixtureTransport::from_dirs(&[format!("{FIXTURES}/2026-12-14")]).unwrap());
    let mut result = scan(&rpc, &addr(RECORDED_PROGRAM), Cluster::MainnetBeta).await.unwrap();
    scan_signature_dependencies(&rpc, &mut result, &SignatureScanOptions::default()).await;
    assert_eq!(result.dependencies.len(), 2, "{:?}", result.scanned.limitations);
    let observed = &result.dependencies[0];
    assert_eq!(observed.id, "LODE-DEP-001");
    assert_eq!(observed.kind, DependencyKind::Ed25519PrecompileUse);
    assert_eq!(observed.basis, Basis::Observed);
    let sample = observed.sample.as_ref().unwrap();
    assert_eq!((sample.requested, sample.examined, sample.matching), (20, 20, 20));
    assert_eq!(sample.matching_signatures.len(), 5);
    assert!(sample.oldest_slot.unwrap() <= sample.newest_slot.unwrap());
    assert!(observed.evidence.len() >= 2);
    let heuristic = &result.dependencies[1];
    assert_eq!(heuristic.id, "LODE-DEP-002");
    assert_eq!(heuristic.kind, DependencyKind::BinaryReference);
    assert_eq!(heuristic.basis, Basis::Heuristic);
    // 456,272 bytes were read; the last 75,071 are zero padding and are not counted.
    assert_eq!(heuristic.bytes_examined, Some(381_201));
    assert!(heuristic.summary.contains("heuristic"));
    assert!(
        heuristic
            .references
            .iter()
            .any(|r| r.pattern == BinaryPattern::InstructionsSysvarId && r.matches == 1)
    );
}

#[test]
fn count_references_finds_each_pattern_and_ignores_the_rest() {
    let ed25519 = bs58_decode(ED25519_PROGRAM);
    let sysvar = bs58_decode(INSTRUCTIONS_SYSVAR);
    let mut binary = vec![7_u8; 100];
    binary.extend_from_slice(&ed25519);
    binary.extend_from_slice(&sysvar);
    binary.extend_from_slice(&sysvar);
    binary.extend_from_slice(b"..sol_curve_group_op..Ed25519..CURVE25519..curve25519");
    let found: HashMap<_, _> =
        count_references(&binary).into_iter().map(|r| (r.pattern, r.matches)).collect();
    assert_eq!(found[&BinaryPattern::Ed25519ProgramId], 1);
    assert_eq!(found[&BinaryPattern::InstructionsSysvarId], 2);
    assert_eq!(found[&BinaryPattern::CurveSyscallName], 1);
    assert_eq!(found[&BinaryPattern::Ed25519Text], 1);
    assert_eq!(found[&BinaryPattern::Curve25519Text], 2);
    assert!(count_references(&[0_u8; 4096]).is_empty());
    assert!(count_references(&[]).is_empty());
    assert!(count_references(b"sol_curve").is_empty(), "a prefix is not a match");
}

fn bs58_decode(id: &str) -> Vec<u8> {
    // Independent decoder so the test does not rely on the code under test.
    const ALPHABET: &str = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
    let mut bytes = vec![0_u8; 32];
    for ch in id.chars() {
        let mut carry = ALPHABET.find(ch).unwrap();
        for byte in bytes.iter_mut().rev() {
            carry += usize::from(*byte) * 58;
            *byte = u8::try_from(carry % 256).unwrap();
            carry /= 256;
        }
        assert_eq!(carry, 0);
    }
    bytes
}

/// A mock cluster. Synthetic: it exists to exercise bounds and failure handling.
struct Mock {
    signatures: Vec<SignatureInfo>,
    transactions: HashMap<String, Result<Option<TransactionSummary>, RpcError>>,
    /// Bytes of the `ProgramData` account, header included.
    program_data: Vec<u8>,
    signatures_error: Option<RpcError>,
    delay: Duration,
    limits_seen: Mutex<Vec<u32>>,
    reads_seen: Mutex<Vec<DataSlice>>,
}

impl Mock {
    fn new() -> Self {
        Self {
            signatures: Vec::new(),
            transactions: HashMap::new(),
            program_data: vec![0; 45],
            signatures_error: None,
            delay: Duration::ZERO,
            limits_seen: Mutex::new(Vec::new()),
            reads_seen: Mutex::new(Vec::new()),
        }
    }

    fn add_tx(&mut self, n: usize, failed: bool, with_precompile: bool) {
        let sig = signature(n);
        self.signatures.push(SignatureInfo {
            signature: sig.clone(),
            slot: Slot(1_000 - u64::try_from(n).unwrap()),
            failed,
        });
        let mut program_ids = vec![addr(PROGRAM)];
        if with_precompile {
            program_ids.push(addr(ED25519_PROGRAM));
        }
        self.transactions.insert(
            sig,
            Ok(Some(TransactionSummary {
                slot: Slot(1_000 - u64::try_from(n).unwrap()),
                failed,
                program_ids,
            })),
        );
    }
}

impl RpcClient for Mock {
    async fn get_slot(&self) -> Result<Slot, RpcError> {
        Ok(Slot(1_000))
    }

    async fn get_account(
        &self,
        _address: &Address,
        slice: Option<DataSlice>,
    ) -> Result<Response<Option<Account>>, RpcError> {
        let slice = slice.unwrap();
        self.reads_seen.lock().unwrap().push(slice);
        let start = slice.offset.min(self.program_data.len());
        let end = (slice.offset + slice.length).min(self.program_data.len());
        Ok(Response {
            slot: Slot(1_000),
            value: Some(Account {
                lamports: 1,
                owner: addr(OTHER_PROGRAM),
                executable: false,
                data: self.program_data[start..end].to_vec(),
            }),
        })
    }

    async fn get_token_accounts_by_owner(
        &self,
        _owner: &Address,
        _token_program: &Address,
    ) -> Result<Response<Vec<TokenAccount>>, RpcError> {
        Ok(Response { slot: Slot(1_000), value: Vec::new() })
    }

    async fn get_signatures_for_address(
        &self,
        _address: &Address,
        limit: u32,
    ) -> Result<Vec<SignatureInfo>, RpcError> {
        self.limits_seen.lock().unwrap().push(limit);
        if let Some(error) = &self.signatures_error {
            return Err(error.clone());
        }
        Ok(self.signatures.iter().take(usize::try_from(limit).unwrap()).cloned().collect())
    }

    async fn get_transaction_summary(
        &self,
        signature: &str,
    ) -> Result<Option<TransactionSummary>, RpcError> {
        tokio::time::sleep(self.delay).await;
        self.transactions.get(signature).cloned().unwrap_or(Ok(None))
    }
}

fn program_result() -> ScanResult {
    ScanResult {
        target: Target {
            address: addr(PROGRAM),
            kind: TargetKind::UpgradeableProgram,
            cluster: Cluster::MainnetBeta,
        },
        slot: Slot(1_000),
        scanned: Scanned { program_data: Some(addr(PROGRAM_DATA)), ..Scanned::default() },
        dependencies: Vec::new(),
    }
}

async fn run(mock: &Mock, options: &SignatureScanOptions) -> ScanResult {
    let mut result = program_result();
    scan_signature_dependencies(mock, &mut result, options).await;
    result
}

#[tokio::test]
async fn sample_with_no_precompile_reports_zero_matches_and_says_what_that_means() {
    let mut mock = Mock::new();
    for n in 0..3 {
        mock.add_tx(n, false, false);
    }
    let result = run(&mock, &SignatureScanOptions::default()).await;
    let sample = result.dependencies[0].sample.as_ref().unwrap();
    assert_eq!((sample.examined, sample.matching), (3, 0));
    assert!(sample.matching_signatures.is_empty());
    assert!(result.dependencies[0].summary.contains("cannot show that the program never does"));
}

#[tokio::test]
async fn failed_and_unavailable_transactions_are_left_out_and_reported() {
    let mut mock = Mock::new();
    mock.add_tx(0, true, true); // failed in the signature list: skipped before reading
    mock.add_tx(1, false, true);
    mock.add_tx(2, false, false);
    mock.signatures.push(SignatureInfo { signature: signature(3), slot: Slot(990), failed: false }); // no transaction available for it
    let result = run(&mock, &SignatureScanOptions::default()).await;
    let sample = result.dependencies[0].sample.as_ref().unwrap();
    assert_eq!((sample.examined, sample.matching), (2, 1));
    assert!(result.scanned.limitations.iter().any(|l| l.contains("1 sampled transaction(s)")));
}

#[tokio::test]
async fn sample_size_is_capped_at_the_maximum() {
    let mock = Mock::new();
    let options = SignatureScanOptions::default().with_sample(100_000);
    run(&mock, &options).await;
    assert_eq!(*mock.limits_seen.lock().unwrap(), [100]);
}

#[tokio::test]
async fn rpc_failure_in_the_sample_is_a_limitation_and_the_binary_check_still_runs() {
    let mut mock = Mock::new();
    mock.signatures_error = Some(RpcError::Http { status: 429, attempts: 4 });
    mock.program_data.extend_from_slice(b"xx ed25519 xx");
    let result = run(&mock, &SignatureScanOptions::default()).await;
    assert_eq!(result.dependencies.len(), 1);
    assert_eq!(result.dependencies[0].id, "LODE-DEP-001", "ids count the results that exist");
    assert_eq!(result.dependencies[0].kind, DependencyKind::BinaryReference);
    assert!(
        result
            .scanned
            .limitations
            .iter()
            .any(|l| l.contains("precompile check could not run") && l.contains("429")),
        "{:?}",
        result.scanned.limitations
    );
}

#[tokio::test]
async fn time_budget_stops_the_sample_and_keeps_what_was_read() {
    let mut mock = Mock::new();
    for n in 0..20 {
        mock.add_tx(n, false, true);
    }
    mock.delay = Duration::from_millis(40);
    let options = SignatureScanOptions::default().with_budget(Duration::from_millis(130));
    let result = run(&mock, &options).await;
    let notes = result.scanned.limitations.join(" ");
    assert!(notes.contains("stopped early") && notes.contains("time budget"), "{notes}");
    if let Some(first) = result.dependencies.first() {
        let sample = first.sample.as_ref().unwrap();
        assert!(sample.examined < 20 && sample.examined >= 1);
    } else {
        panic!("some transactions should have been read before the budget ran out");
    }
}

#[tokio::test]
async fn binary_check_stops_at_zero_padding() {
    let mut mock = Mock::new();
    let mut binary = vec![1_u8; 1024 * 1024]; // exactly one full chunk of content
    binary.extend_from_slice(b"curve25519");
    binary.resize(1024 * 1024 + 4096, 1);
    binary.push(2); // last real byte, so the content does not end in zeros
    mock.program_data.extend_from_slice(&binary);
    mock.program_data.extend(vec![0_u8; 3 * 1024 * 1024]); // padding
    let result = run(&mock, &SignatureScanOptions::default()).await;
    let heuristic = result.dependencies.last().unwrap();
    assert_eq!(heuristic.kind, DependencyKind::BinaryReference);
    assert_eq!(heuristic.bytes_examined, Some(u64::try_from(binary.len()).unwrap()));
    assert_eq!(heuristic.references[0].pattern, BinaryPattern::Curve25519Text);
    // Content chunk, tail chunk, then one all-zero chunk that ends the read.
    assert!(mock.reads_seen.lock().unwrap().len() <= 3);
}

#[tokio::test]
async fn binary_larger_than_the_limit_is_cut_and_reported() {
    let mut mock = Mock::new();
    mock.program_data.extend(vec![1_u8; 3 * 1024 * 1024]);
    let mut options = SignatureScanOptions::default();
    options.max_binary_bytes = 2 * 1024 * 1024;
    let result = run(&mock, &options).await;
    let heuristic = result.dependencies.last().unwrap();
    assert_eq!(heuristic.bytes_examined, Some(2 * 1024 * 1024));
    assert!(result.scanned.limitations.iter().any(|l| l.contains("larger than the")));
}

#[tokio::test]
async fn other_targets_are_left_alone() {
    let mock = Mock::new();
    let mut result = program_result();
    result.target.kind = TargetKind::TokenMint;
    scan_signature_dependencies(&mock, &mut result, &SignatureScanOptions::default()).await;
    assert!(result.dependencies.is_empty());
    assert!(mock.limits_seen.lock().unwrap().is_empty());
}

#[tokio::test]
async fn program_without_recent_successful_transactions_says_so() {
    let mut mock = Mock::new();
    mock.add_tx(0, true, false);
    let result = run(&mock, &SignatureScanOptions::default()).await;
    assert!(result.dependencies.iter().all(|d| d.kind == DependencyKind::BinaryReference));
    assert!(
        result.scanned.limitations.iter().any(|l| l.contains("no recent successful transactions"))
    );
}
