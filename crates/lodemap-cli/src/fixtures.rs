//! `lodemap fixtures record`: scan an address live and save the RPC traffic as fixtures.

use crate::cluster::ClusterArg;
use anyhow::{Context, Result};
use lodemap_core::model::Address;
use lodemap_core::rpc::{HttpConfig, HttpTransport, RecordMeta, RecordingTransport, Rpc};
use lodemap_core::scan::{SignatureScanOptions, scan, scan_signature_dependencies};
use std::path::Path;
use time::OffsetDateTime;
use time::format_description::well_known::Rfc3339;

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
    let rpc = Rpc::new(&transport);
    let mut result = runtime
        .block_on(scan(&rpc, &address, cluster.cluster()))
        .context("scanning the address")?;
    // Programs also need the signature-dependency requests, so a replay finds them.
    runtime.block_on(scan_signature_dependencies(
        &rpc,
        &mut result,
        &SignatureScanOptions::default(),
    ));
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
    println!("signature-dependency results: {}", result.dependencies.len());
    Ok(())
}
