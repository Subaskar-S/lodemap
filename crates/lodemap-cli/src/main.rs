//! Command-line interface for Lodemap.

// The CLI is the only crate allowed to write to standard output and standard error.
#![allow(clippy::print_stdout, clippy::print_stderr)]

mod cluster;
mod fixtures;
mod scan;

use anyhow::{Context, Result};
use clap::{Parser, Subcommand};
use lodemap_pq::{
    FitTable, FormatFit, LIBRARIES, Scheme, Status, Template, analyze, bench, bench_report,
    examples, lab_data, measure,
};
use std::path::PathBuf;
use std::process::ExitCode;

/// Open, verifiable post-quantum key inventory for Solana.
#[derive(Debug, Parser)]
#[command(name = "lodemap", version)]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Debug, Subcommand)]
enum Command {
    /// Scan an address (or a list) for authorities, score them and write a report.
    ///
    /// Exit codes: 0 done, 1 a finding reached --fail-on, 2 error.
    Scan(scan::ScanArgs),
    /// Post-quantum signature tools.
    #[command(subcommand)]
    Pq(Pq),
    /// Record real RPC responses as test fixtures.
    #[command(subcommand)]
    Fixtures(Fixtures),
}

#[derive(Debug, Subcommand)]
enum Fixtures {
    /// Scan an address on a live cluster and save the RPC responses it needed.
    Record {
        /// Address to scan.
        address: String,
        /// Directory to write fixtures into. Existing files are never overwritten.
        #[arg(long)]
        out: PathBuf,
        /// Cluster to read from.
        #[arg(long, value_enum, default_value = "mainnet-beta")]
        cluster: cluster::ClusterArg,
        /// RPC endpoint URL. May contain an API key, so prefer the environment variable.
        #[arg(long, env = "LODEMAP_RPC_URL", hide_env_values = true)]
        rpc: Option<String>,
    },
}

#[derive(Debug, Subcommand)]
enum Pq {
    /// Generate real keys and signatures and print the measured sizes.
    Sizes,
    /// Check whether PQ signatures fit a transaction template, under labelled models.
    Fit {
        /// JSON template file (counts only: signers, addresses, instructions).
        #[arg(long, conflicts_with = "example")]
        template: Option<PathBuf>,
        /// Name of a built-in illustrative template. Default: all of them.
        #[arg(long)]
        example: Option<String>,
        /// Print JSON instead of a table.
        #[arg(long)]
        json: bool,
    },
    /// Print sizes, fit tables and optional timings as one JSON document for the web app.
    Lab {
        /// Include timings with this many runs per operation (1 to 1000). Use a release build.
        #[arg(long, value_parser = clap::value_parser!(u32).range(1..=1000))]
        bench_iterations: Option<u32>,
        /// Write the JSON to this file instead of standard output.
        #[arg(long)]
        out: Option<PathBuf>,
    },
    /// Time keygen, sign and verify and print the machine and library versions.
    Bench {
        /// Runs per operation (1 to 1000). Medians are reported.
        #[arg(long, default_value_t = 10, value_parser = clap::value_parser!(u32).range(1..=1000))]
        iterations: u32,
    },
}

fn main() -> ExitCode {
    match run() {
        Ok(code) => code,
        Err(error) => {
            eprintln!("error: {error:#}");
            ExitCode::from(2)
        }
    }
}
fn run() -> Result<ExitCode> {
    let done = || Ok(ExitCode::SUCCESS);
    match Cli::parse().command {
        Command::Scan(args) => scan::run(&args),
        Command::Fixtures(Fixtures::Record { address, out, cluster, rpc }) => {
            fixtures::record(&address, &out, cluster, rpc.as_deref())?;
            done()
        }
        Command::Pq(Pq::Sizes) => sizes().and_then(|()| done()),
        Command::Pq(Pq::Lab { bench_iterations, out }) => {
            run_lab(bench_iterations, out.as_deref()).and_then(|()| done())
        }
        Command::Pq(Pq::Bench { iterations }) => run_bench(iterations).and_then(|()| done()),
        Command::Pq(Pq::Fit { template, example, json }) => {
            run_fit(template, example, json).and_then(|()| done())
        }
    }
}

fn run_lab(bench_iterations: Option<u32>, out: Option<&std::path::Path>) -> Result<()> {
    let timings = bench_iterations
        .map(|n| bench_report(n, machine(), !cfg!(debug_assertions)))
        .transpose()
        .context("timing the schemes")?;
    let data = lab_data(timings).context("building the lab data")?;
    let mut text = serde_json::to_string_pretty(&data).context("encoding JSON")?;
    text.push('\n');
    match out {
        Some(path) => {
            std::fs::write(path, text).with_context(|| format!("writing {}", path.display()))?;
        }
        None => print!("{text}"),
    }
    Ok(())
}
fn sizes() -> Result<()> {
    println!("{:<20} {:>12} {:>16}  status", "scheme", "public key", "signature");
    for scheme in Scheme::ALL {
        let info = scheme.info();
        let m = measure(scheme).with_context(|| format!("measuring {}", info.name))?;
        let status = match info.status {
            Status::Final => "final",
            _ => "draft",
        };
        println!(
            "{:<20} {:>10} B {:>14} B  {} ({})",
            info.name, m.public_key_len, m.signature_len, status, info.standard
        );
    }
    println!("sizes are measured from real keys; Falcon-512 is a draft standard");
    Ok(())
}

fn run_bench(iterations: u32) -> Result<()> {
    println!("lodemap {}", env!("CARGO_PKG_VERSION"));
    println!("machine: {}", machine());
    println!(
        "build: {}",
        if cfg!(debug_assertions) {
            "debug (timings not representative; use --release)"
        } else {
            "release"
        }
    );
    for (name, version) in LIBRARIES {
        println!("library: {name} {version}");
    }
    println!("runs per operation: {iterations}; values are medians in microseconds");
    println!("{:<20} {:>10} {:>10} {:>10}", "scheme", "keygen", "sign", "verify");
    for scheme in Scheme::ALL {
        let info = scheme.info();
        let r = bench(scheme, iterations).with_context(|| format!("timing {}", info.name))?;
        println!(
            "{:<20} {:>10} {:>10} {:>10}",
            info.name,
            micros(r.keygen.median_ns),
            micros(r.sign.median_ns),
            micros(r.verify.median_ns)
        );
    }
    println!("single-process wall-clock timings; use `cargo bench -p lodemap-pq` for statistics");
    Ok(())
}

fn micros(ns: u128) -> String {
    ns.checked_div(1000).map_or_else(|| "n/a".to_owned(), |us| us.to_string())
}

/// Best-effort description of the machine: OS, architecture, cores and CPU model.
fn machine() -> String {
    let cores = std::thread::available_parallelism().map_or(0, std::num::NonZero::get);
    format!(
        "{} {}, {} logical cores, cpu {}",
        std::env::consts::OS,
        std::env::consts::ARCH,
        cores,
        cpu_model().unwrap_or_else(|| "unknown".to_owned())
    )
}

fn cpu_model() -> Option<String> {
    if cfg!(target_os = "macos") {
        let out = std::process::Command::new("sysctl")
            .args(["-n", "machdep.cpu.brand_string"])
            .output()
            .ok()?;
        return Some(String::from_utf8(out.stdout).ok()?.trim().to_owned());
    }
    let info = std::fs::read_to_string("/proc/cpuinfo").ok()?;
    let line = info.lines().find(|l| l.starts_with("model name"))?;
    Some(line.split_once(':')?.1.trim().to_owned())
}

fn run_fit(template: Option<PathBuf>, example: Option<String>, json: bool) -> Result<()> {
    let templates = match (template, example) {
        (Some(path), _) => {
            let text = std::fs::read_to_string(&path)
                .with_context(|| format!("reading template {}", path.display()))?;
            vec![Template::from_json(&text).context("parsing template")?]
        }
        (None, Some(name)) => {
            let found = examples().into_iter().find(|t| t.name == name);
            vec![found.with_context(|| {
                let names: Vec<String> = examples().into_iter().map(|t| t.name).collect();
                format!("unknown example {name:?}; available: {}", names.join(", "))
            })?]
        }
        (None, None) => examples(),
    };
    let tables: Vec<FitTable> =
        templates.iter().map(analyze).collect::<Result<_, _>>().context("analysing template")?;
    if json {
        println!("{}", serde_json::to_string_pretty(&tables).context("encoding JSON")?);
        return Ok(());
    }
    for table in &tables {
        print_fit(table);
    }
    if let Some(table) = tables.first() {
        println!("{}", table.notice);
    }
    Ok(())
}

fn cell(f: &FormatFit) -> String {
    let verdict = if f.fits { "fits" } else { "NO" };
    let flag = if f.violation.is_some() { "*" } else { " " };
    format!("{:>6} {:<4}{} {:>+7}", f.size, verdict, flag, f.headroom)
}

fn print_fit(table: &FitTable) {
    let t = &table.template;
    println!(
        "template {}: {} signer(s), {} addresses, {} instruction(s)",
        t.name,
        t.signers,
        t.addresses,
        t.instructions.len()
    );
    println!(
        "{:<20} {:<5} {:>6} {:>6} | {:^19} | {:^19} | {:^19}",
        "scheme", "model", "sig B", "key B", "legacy (1232)", "v0 (1232)", "v1 (4096)"
    );
    for r in &table.rows {
        let model = r.model.map_or_else(|| "real".to_owned(), |m| m.letter().to_string());
        println!(
            "{:<20} {:<5} {:>6} {:>6} | {} | {} | {}",
            r.scheme.info().name,
            model,
            r.signature_len,
            r.public_key_len,
            cell(&r.legacy),
            cell(&r.v0),
            cell(&r.v1)
        );
        if let Some(reason) = &r.v1.violation {
            println!("  * {reason}");
        }
    }
    println!(
        "models: A signature only; B signature and key replace the address; C signature and key in addition"
    );
    println!();
}
