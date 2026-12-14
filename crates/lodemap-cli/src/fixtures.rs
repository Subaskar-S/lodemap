//! `lodemap fixtures record`: scan an address live and save the RPC traffic as fixtures.

use anyhow::{Context, Result};
use clap::ValueEnum;
use lodemap_core::model::{Address, Cluster};
use lodemap_core::rpc::{HttpConfig, HttpTransport, RecordMeta, RecordingTransport, Rpc};
use lodemap_core::scan::scan;
use std::path::Path;
use time::OffsetDateTime;
use time::format_description::well_known::Rfc3339;

/// Clusters with a built-in public endpoint.
#[derive(Debug, Clone, Copy, ValueEnum)]
pub enum ClusterArg {
    /// Solana mainnet-beta.
    MainnetBeta,
    /// Solana devnet.
    Devnet,
}

impl ClusterArg {
    const fn cluster(self) -> Cluster {
        match self {
            Self::MainnetBeta => Cluster::MainnetBeta,
            Self::Devnet => Cluster::Devnet,
        }
    }

    const fn public_url(self) -> &'static str {
        match self {
            Self::MainnetBeta => "https://api.mainnet-beta.solana.com",
            Self::Devnet => "https://api.devnet.solana.com",
        }
    }

    const fn public_host(self) -> &'static str {
        match self {
            Self::MainnetBeta => "api.mainnet-beta.solana.com",
            Self::Devnet => "api.devnet.solana.com",
        }
    }
}

/// Scans `address` over HTTP, writes every RPC exchange to `out`, and prints a summary.
///
/// # Errors
///
/// Fails if the address is invalid, the scan fails, or the files cannot be written.
pub fn record(address: &str, out: &Path, cluster: ClusterArg, rpc_url: Option<&str>) -> Result<()> {
    let address: Address = address.parse().context("the address is not a valid Solana address")?;
    let url = rpc_url.unwrap_or_else(|| cluster.public_url());
    let endpoint_class = rpc_url.map_or_else(
        || format!("public ({})", cluster.public_host()),
        |_| "custom endpoint (URL not recorded)".to_owned(),
    );
    let transport = RecordingTransport::new(
        HttpTransport::new(url, HttpConfig::default()).context("configuring the RPC endpoint")?,
    );
    let runtime = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .context("starting the async runtime")?;
    let result = runtime
        .block_on(scan(&Rpc::new(&transport), &address, cluster.cluster()))
        .context("scanning the address")?;
    let meta = RecordMeta {
        cluster: cluster.cluster().as_str().to_owned(),
        recorded_at_utc: OffsetDateTime::now_utc()
            .replace_nanosecond(0)
            .context("reading the clock")?
            .format(&Rfc3339)
            .context("formatting the time")?,
        recorder: format!("lodemap fixtures record {}", env!("CARGO_PKG_VERSION")),
        rpc_endpoint_class: endpoint_class,
    };
    let paths = transport.write_to(out, &meta).context("writing fixtures")?;
    println!(
        "recorded {} request(s) for {} ({:?}) at slot {} into {}",
        paths.len(),
        address,
        result.target.kind,
        result.slot.0,
        out.display()
    );
    for path in &paths {
        println!("  {}", path.display());
    }
    println!("authorities found: {}", result.scanned.authorities.len());
    Ok(())
}
