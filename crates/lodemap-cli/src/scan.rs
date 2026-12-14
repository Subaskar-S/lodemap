//! `lodemap scan`: scan one address or a list, render reports, set the exit code.
use crate::cluster::ClusterArg;
use anyhow::{Context, Result, bail};
use clap::{Args, ValueEnum};
use lodemap_core::analyze::build_report;
use lodemap_core::model::{Address, Cluster, Report};
use lodemap_core::rpc::{FixtureTransport, HttpConfig, HttpTransport, Rpc, Transport};
use lodemap_core::scan::{SignatureScanOptions, scan, scan_signature_dependencies};
use lodemap_report::{Format, RenderOptions, max_score, render};
use std::collections::BTreeSet;
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::sync::Arc;
use tokio::task::JoinSet;

/// Largest accepted address list file.
const MAX_LIST_BYTES: u64 = 1024 * 1024;
/// Most addresses accepted in one list.
const MAX_LIST_ADDRESSES: usize = 1000;

/// Output formats of `lodemap scan`.
#[derive(Debug, Clone, Copy, ValueEnum)]
pub enum FormatArg {
    /// Schema-versioned JSON.
    Json,
    /// Markdown.
    Md,
    /// One static HTML file.
    Html,
    /// SARIF 2.1.0.
    Sarif,
    /// Cryptographic bill of materials (CBOM) in CycloneDX 1.6.
    #[allow(
        clippy::doc_markdown,
        reason = "this text is shown in --help, where backticks would print literally"
    )]
    Cbom,
}

impl FormatArg {
    const fn format(self) -> Format {
        match self {
            Self::Json => Format::Json,
            Self::Md => Format::Markdown,
            Self::Html => Format::Html,
            Self::Sarif => Format::Sarif,
            Self::Cbom => Format::Cbom,
        }
    }
}

/// Arguments of `lodemap scan`.
#[derive(Debug, Args)]
pub struct ScanArgs {
    /// Address to scan.
    #[arg(required_unless_present = "list", conflicts_with = "list")]
    address: Option<String>,
    /// File with one address per line. Blank lines and lines starting with `#` are ignored.
    #[arg(long)]
    list: Option<PathBuf>,
    /// Cluster to read from.
    #[arg(long, value_enum, default_value = "mainnet-beta")]
    cluster: ClusterArg,
    /// RPC endpoint URL. May contain an API key, so prefer the environment variable.
    #[arg(long, env = "LODEMAP_RPC_URL", hide_env_values = true, conflicts_with = "fixtures")]
    rpc: Option<String>,
    /// Read recorded RPC responses from this directory instead of a live endpoint. Repeatable.
    /// Reports say they are an offline replay.
    #[arg(long)]
    fixtures: Vec<PathBuf>,
    /// Output format.
    #[arg(long, value_enum, default_value = "md")]
    format: FormatArg,
    /// Write the report to this file instead of standard output.
    #[arg(long)]
    out: Option<PathBuf>,
    /// Exit with code 1 when any finding scores at least this much (1 to 100, display scale).
    #[arg(long, value_parser = clap::value_parser!(u16).range(1..=100))]
    fail_on: Option<u16>,
    /// Addresses scanned at the same time with `--list` (1 to 16). RPC calls are still rate limited.
    #[arg(long, default_value_t = 4, value_parser = clap::value_parser!(u8).range(1..=16))]
    concurrency: u8,
    /// Recent transactions to sample for Ed25519 precompile use when scanning a program (1 to 100).
    #[arg(long, default_value_t = 20, value_parser = clap::value_parser!(u32).range(1..=100))]
    sample: u32,
    /// Do not run the signature-dependency checks (transaction sample and program binary).
    #[arg(long)]
    no_signature_scan: bool,
    /// SARIF only: repository file to attach to every result, for example the address list.
    #[arg(long)]
    sarif_artifact: Option<String>,
}

/// Runs the command. Exit code 0: done. 1: a finding reached `--fail-on`. Errors are `Err`.
///
/// # Errors
///
/// Fails on an invalid address or list, an unreadable fixture directory, or when no
/// address could be scanned. A list scan that fails for some addresses still writes the
/// reports it has and returns exit code 2.
pub fn run(args: &ScanArgs) -> Result<ExitCode> {
    let addresses = collect_addresses(args)?;
    let runtime = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .context("starting the async runtime")?;
    let cluster = args.cluster.cluster();
    let signature_options =
        (!args.no_signature_scan).then(|| SignatureScanOptions::default().with_sample(args.sample));
    let (mut reports, failures) = if args.fixtures.is_empty() {
        let url = args.rpc.as_deref().unwrap_or_else(|| args.cluster.public_url());
        let transport = HttpTransport::new(url, HttpConfig::default())
            .context("configuring the RPC endpoint")?;
        runtime.block_on(scan_all(
            transport,
            &addresses,
            &cluster,
            args.concurrency,
            signature_options.as_ref(),
        ))
    } else {
        let transport = FixtureTransport::from_dirs(&args.fixtures)
            .context("reading the fixture directories")?;
        runtime.block_on(scan_all(
            transport,
            &addresses,
            &cluster,
            args.concurrency,
            signature_options.as_ref(),
        ))
    };
    if !args.fixtures.is_empty() {
        let names: Vec<String> = args
            .fixtures
            .iter()
            .map(|dir| {
                dir.file_name().map_or_else(|| "?".to_owned(), |n| n.to_string_lossy().into_owned())
            })
            .collect();
        let note = format!(
            "Offline replay: this report was built from recorded RPC responses ({}), not from a live cluster.",
            names.join(", ")
        );
        for report in &mut reports {
            report.limitations.insert(0, note.clone());
        }
    }
    for (address, message) in &failures {
        eprintln!("error: could not scan {address}: {message}");
    }
    if reports.is_empty() {
        bail!("no address could be scanned");
    }
    let mut options = RenderOptions::default().with_batch(args.list.is_some());
    if let Some(uri) = &args.sarif_artifact {
        options = options.with_sarif_artifact_uri(uri.clone());
    }
    let text = render(&reports, args.format.format(), &options).context("rendering the report")?;
    write_output(args.out.as_deref(), &text)?;
    if !failures.is_empty() {
        return Ok(ExitCode::from(2));
    }
    let reached =
        args.fail_on.is_some_and(|limit| max_score(&reports) >= limit.saturating_mul(100));
    Ok(ExitCode::from(u8::from(reached)))
}

/// Addresses to scan, in input order, without duplicates.
fn collect_addresses(args: &ScanArgs) -> Result<Vec<Address>> {
    if let Some(text) = &args.address {
        let address = text.parse().context("the address is not a valid Solana address")?;
        return Ok(vec![address]);
    }
    let Some(path) = &args.list else {
        bail!("give an address or --list FILE");
    };
    let size =
        std::fs::metadata(path).with_context(|| format!("reading {}", path.display()))?.len();
    if size > MAX_LIST_BYTES {
        bail!("{} is {size} bytes; the limit is {MAX_LIST_BYTES}", path.display());
    }
    let text =
        std::fs::read_to_string(path).with_context(|| format!("reading {}", path.display()))?;
    parse_list(&text)
}

fn parse_list(text: &str) -> Result<Vec<Address>> {
    let mut seen = BTreeSet::new();
    let mut out = Vec::new();
    for (index, line) in text.lines().enumerate() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let address: Address = line.parse().with_context(|| {
            format!("line {}: {line:?} is not a valid Solana address", index.saturating_add(1))
        })?;
        if seen.insert(address.to_string()) {
            out.push(address);
        }
        if out.len() > MAX_LIST_ADDRESSES {
            bail!("the list has more than {MAX_LIST_ADDRESSES} addresses; split it");
        }
    }
    if out.is_empty() {
        bail!("the list has no addresses");
    }
    Ok(out)
}

/// Scans every address with at most `concurrency` in flight and returns reports in input
/// order plus the failures as `(address, message)`.
async fn scan_all<T: Transport + 'static>(
    transport: T,
    addresses: &[Address],
    cluster: &Cluster,
    concurrency: u8,
    signature_options: Option<&SignatureScanOptions>,
) -> (Vec<Report>, Vec<(Address, String)>) {
    let rpc = Arc::new(Rpc::new(transport));
    let limit = Arc::new(tokio::sync::Semaphore::new(usize::from(concurrency)));
    let mut tasks = JoinSet::new();
    for (index, address) in addresses.iter().copied().enumerate() {
        let rpc = Arc::clone(&rpc);
        let limit = Arc::clone(&limit);
        let cluster = cluster.clone();
        let signature_options = signature_options.cloned();
        tasks.spawn(async move {
            let outcome = match limit.acquire().await {
                Ok(_permit) => match scan(&*rpc, &address, cluster).await {
                    Ok(mut result) => {
                        if let Some(options) = &signature_options {
                            scan_signature_dependencies(&*rpc, &mut result, options).await;
                        }
                        Ok(build_report(&result, env!("CARGO_PKG_VERSION")))
                    }
                    Err(e) => Err(e.to_string()),
                },
                Err(e) => Err(e.to_string()),
            };
            (index, address, outcome)
        });
    }
    let mut done = Vec::new();
    while let Some(joined) = tasks.join_next().await {
        match joined {
            Ok(item) => done.push(item),
            Err(e) => eprintln!("error: a scan task stopped unexpectedly: {e}"),
        }
    }
    done.sort_by_key(|(index, _, _)| *index);
    let mut reports = Vec::new();
    let mut failures = Vec::new();
    for (_, address, outcome) in done {
        match outcome {
            Ok(report) => reports.push(report),
            Err(message) => failures.push((address, message)),
        }
    }
    (reports, failures)
}

fn write_output(out: Option<&Path>, text: &str) -> Result<()> {
    if let Some(path) = out {
        return std::fs::write(path, text).with_context(|| format!("writing {}", path.display()));
    }
    print!("{text}");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::parse_list;

    const A: &str = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
    const B: &str = "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4";

    #[test]
    fn parse_list_skips_comments_blanks_and_duplicates_in_order() {
        let text = format!("# targets\n\n{B}\n  {A}  \n{B}\n");
        let list = parse_list(&text).unwrap();
        let names: Vec<String> = list.iter().map(ToString::to_string).collect();
        assert_eq!(names, [B, A]);
    }

    #[test]
    fn parse_list_names_the_bad_line() {
        let err = parse_list(&format!("{A}\nnot-an-address\n")).unwrap_err();
        assert!(err.to_string().contains("line 2"), "{err}");
    }

    #[test]
    fn parse_list_rejects_empty_input() {
        assert!(parse_list("# only a comment\n\n").is_err());
    }
}
