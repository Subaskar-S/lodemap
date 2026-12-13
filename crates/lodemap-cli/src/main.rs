//! Command-line interface for Lodemap.

// The CLI is the only crate allowed to write to standard output.
#![allow(clippy::print_stdout)]

use anyhow::{Context, Result};
use clap::{Parser, Subcommand};
use lodemap_pq::{LIBRARIES, Scheme, Status, bench, measure};

/// Open, verifiable post-quantum key inventory for Solana.
#[derive(Debug, Parser)]
#[command(name = "lodemap", version)]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Debug, Subcommand)]
enum Command {
    /// Post-quantum signature tools.
    #[command(subcommand)]
    Pq(Pq),
}

#[derive(Debug, Subcommand)]
enum Pq {
    /// Generate real keys and signatures and print the measured sizes.
    Sizes,
    /// Time keygen, sign and verify and print the machine and library versions.
    Bench {
        /// Runs per operation (1 to 1000). Medians are reported.
        #[arg(long, default_value_t = 10, value_parser = clap::value_parser!(u32).range(1..=1000))]
        iterations: u32,
    },
}

fn main() -> Result<()> {
    match Cli::parse().command {
        Command::Pq(Pq::Sizes) => sizes(),
        Command::Pq(Pq::Bench { iterations }) => run_bench(iterations),
    }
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
