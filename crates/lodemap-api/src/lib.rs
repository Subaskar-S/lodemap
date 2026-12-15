//! Scan endpoint logic for the Lodemap website, independent of the host it runs on.
//!
//! The contract is `docs/decisions/0009-web-live-scan-contract.md`: `POST /scan` with
//! `{"address": "...", "cluster": "mainnet-beta" | "devnet", "format": "json" | ...}` answers a
//! `Report` (JSON by default, or another export format) and a `x-lodemap-data-mode` header, or a status code the web app maps to a typed error.
//!
//! Nothing here reads a key or sends a transaction. The RPC endpoint is chosen by the server from
//! the cluster name, never from the request, so a caller cannot point the scan at another host.
mod openapi;
use lodemap_core::analyze::build_report;
use lodemap_core::model::{Address, Cluster};
use lodemap_core::rpc::{HttpConfig, HttpTransport, Rpc, RpcError, Transport};
use lodemap_core::scan::{ScanError, SignatureScanOptions, scan, scan_signature_dependencies};
use lodemap_report::{Format, RenderOptions, render};
pub use openapi::{API_SCHEMA_VERSION, openapi_document};
use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::json;
use std::time::Duration;
use subtle::ConstantTimeEq;
use tokio::sync::Semaphore;

/// Largest request body accepted, in bytes. A valid request is under 100 bytes.
pub const MAX_BODY_BYTES: usize = 1024;

/// Seconds a visitor is told to wait when the server is busy.
const BUSY_RETRY_SECONDS: u64 = 3;

/// Seconds a visitor is told to wait when the RPC endpoint rate limits the scan.
const RPC_RETRY_SECONDS: u64 = 10;

/// Output formats the endpoint can write. JSON is the default and the only one the web app parses.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Deserialize, JsonSchema)]
#[serde(rename_all = "kebab-case")]
#[non_exhaustive]
pub enum ApiFormat {
    /// The report as schema-versioned JSON.
    #[default]
    Json,
    /// Markdown.
    Markdown,
    /// One static HTML file.
    Html,
    /// SARIF 2.1.0.
    Sarif,
    /// `CycloneDX` 1.6 cryptographic bill of materials.
    Cbom,
}
impl ApiFormat {
    const fn format(self) -> Format {
        match self {
            Self::Json => Format::Json,
            Self::Markdown => Format::Markdown,
            Self::Html => Format::Html,
            Self::Sarif => Format::Sarif,
            Self::Cbom => Format::Cbom,
        }
    }
    /// Value of the `content-type` header for this format.
    #[must_use]
    pub const fn content_type(self) -> &'static str {
        match self {
            Self::Json | Self::Sarif | Self::Cbom => "application/json",
            Self::Markdown => "text/markdown; charset=utf-8",
            Self::Html => "text/html; charset=utf-8",
        }
    }
}
/// Clusters the endpoint accepts.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, JsonSchema)]
#[serde(rename_all = "kebab-case")]
#[non_exhaustive]
pub enum ApiCluster {
    /// Solana mainnet-beta.
    MainnetBeta,
    /// Solana devnet.
    Devnet,
}

impl ApiCluster {
    /// The core model value for this cluster.
    #[must_use]
    pub const fn cluster(self) -> Cluster {
        match self {
            Self::MainnetBeta => Cluster::MainnetBeta,
            Self::Devnet => Cluster::Devnet,
        }
    }

    /// Public endpoint of the cluster. It rate limits heavy use, so deployments set their own.
    #[must_use]
    pub const fn public_url(self) -> &'static str {
        match self {
            Self::MainnetBeta => "https://api.mainnet-beta.solana.com",
            Self::Devnet => "https://api.devnet.solana.com",
        }
    }

    /// Name of the environment variable that overrides the public endpoint.
    #[must_use]
    pub const fn env_name(self) -> &'static str {
        match self {
            Self::MainnetBeta => "LODEMAP_RPC_URL_MAINNET_BETA",
            Self::Devnet => "LODEMAP_RPC_URL_DEVNET",
        }
    }
}

/// Whether the data came from a live cluster or from a recording.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[non_exhaustive]
pub enum DataMode {
    /// Read from a cluster during this request.
    Live,
    /// Replayed from recorded responses. Used by tests only.
    Recorded,
}

impl DataMode {
    /// Value of the `x-lodemap-data-mode` header.
    #[must_use]
    pub const fn header_value(self) -> &'static str {
        match self {
            Self::Live => "live",
            Self::Recorded => "recorded",
        }
    }
}

/// What the host should send back.
#[derive(Debug, Clone, PartialEq, Eq)]
#[non_exhaustive]
pub struct ApiResponse {
    /// HTTP status code.
    pub status: u16,
    /// Seconds for the `retry-after` header, when the caller should wait.
    pub retry_after: Option<u64>,
    /// Value for the `x-lodemap-data-mode` header. Set only on a report.
    pub data_mode: Option<DataMode>,
    /// Body: JSON for the default format and for every error, or the requested format.
    pub body: String,
    /// Value for the `content-type` header.
    pub content_type: &'static str,
}

impl ApiResponse {
    /// A JSON error body `{"message": text}` with this status.
    #[must_use]
    pub fn message(status: u16, text: &str) -> Self {
        Self {
            status,
            retry_after: None,
            data_mode: None,
            body: json!({ "message": text }).to_string(),
            content_type: "application/json",
        }
    }

    fn waiting(status: u16, text: &str, seconds: u64) -> Self {
        Self { retry_after: Some(seconds), ..Self::message(status, text) }
    }
}

/// Checks the `Authorization: Bearer <token>` header against the server's secret.
///
/// The API is reachable from the internet, so it refuses every request that does not carry the
/// shared secret the web server holds. If the server has no secret configured it refuses too:
/// an unset variable must never mean "open to everyone".
///
/// # Errors
///
/// Returns the response to send: 503 when no secret is configured, 401 when the header is
/// missing, malformed or wrong.
pub fn authorize(header: Option<&str>, expected: Option<&str>) -> Result<(), ApiResponse> {
    let Some(expected) = expected.map(str::trim).filter(|token| !token.is_empty()) else {
        return Err(ApiResponse::message(503, "The API has no access token configured."));
    };
    let provided = header.and_then(|value| value.strip_prefix("Bearer ")).map(str::trim);
    match provided {
        Some(token) if bool::from(token.as_bytes().ct_eq(expected.as_bytes())) => Ok(()),
        _ => Err(ApiResponse::message(401, "The access token is missing or wrong.")),
    }
}

/// The accepted request body. Unknown fields are refused.
#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct ScanRequest {
    /// Solana address to scan, in base58.
    address: String,
    /// Cluster to read. The server chooses the RPC endpoint from this name.
    cluster: ApiCluster,
    /// Output format. Defaults to `json`.
    #[serde(default)]
    format: ApiFormat,
}

/// Limits that protect the RPC endpoint and the host.
#[derive(Debug)]
pub struct Gate {
    permits: Semaphore,
    deadline: Duration,
}

impl Gate {
    /// A gate that lets `concurrent` scans run at once in this process and stops each one after
    /// `deadline`.
    #[must_use]
    pub const fn new(concurrent: usize, deadline: Duration) -> Self {
        Self { permits: Semaphore::const_new(concurrent), deadline }
    }
}

/// Handles one scan request body.
///
/// `transport_for` builds the RPC transport for the requested cluster. The host decides the
/// endpoint, so the request cannot choose one.
pub async fn handle_scan<T, F>(
    body: &[u8],
    gate: &Gate,
    mode: DataMode,
    transport_for: F,
) -> ApiResponse
where
    T: Transport + 'static,
    F: FnOnce(ApiCluster) -> Result<T, RpcError>,
{
    if body.len() > MAX_BODY_BYTES {
        return ApiResponse::message(400, "The request is too large.");
    }
    let request: ScanRequest = match serde_json::from_slice(body) {
        Ok(request) => request,
        Err(_) => {
            return ApiResponse::message(
                400,
                "The body must be JSON with an address, a cluster (mainnet-beta or devnet) and, if you want, a format (json, markdown, html, sarif or cbom).",
            );
        }
    };
    let address: Address = match request.address.parse() {
        Ok(address) => address,
        Err(error) => {
            return ApiResponse::message(400, &format!("The address is not valid: {error}."));
        }
    };
    let Ok(_permit) = gate.permits.try_acquire() else {
        return ApiResponse::waiting(
            429,
            "A scan is already running. Try again shortly.",
            BUSY_RETRY_SECONDS,
        );
    };
    let Ok(transport) = transport_for(request.cluster) else {
        return ApiResponse::message(500, "The RPC endpoint is not configured correctly.");
    };
    let work = run_scan(transport, &address, request.cluster, request.format, mode);
    tokio::time::timeout(gate.deadline, work)
        .await
        .unwrap_or_else(|_| ApiResponse::message(504, "The scan took too long."))
}

async fn run_scan<T: Transport + 'static>(
    transport: T,
    address: &Address,
    cluster: ApiCluster,
    format: ApiFormat,
    mode: DataMode,
) -> ApiResponse {
    let rpc = Rpc::new(transport);
    let mut result = match scan(&rpc, address, cluster.cluster()).await {
        Ok(result) => result,
        Err(error) => return describe_scan_error(&error),
    };
    scan_signature_dependencies(&rpc, &mut result, &SignatureScanOptions::default()).await;
    let report = build_report(&result, env!("CARGO_PKG_VERSION"));
    match render(&[report], format.format(), &RenderOptions::default()) {
        Ok(body) => ApiResponse {
            status: 200,
            retry_after: None,
            data_mode: Some(mode),
            body,
            content_type: format.content_type(),
        },
        Err(_) => ApiResponse::message(500, "The report could not be written."),
    }
}

/// Maps a scan failure to a status the web app understands. Messages say what to do next.
fn describe_scan_error(error: &ScanError) -> ApiResponse {
    match error {
        ScanError::NotFound { .. } => {
            ApiResponse::message(404, "The account does not exist on this cluster.")
        }
        ScanError::Rpc(rpc) => describe_rpc_error(rpc),
        ScanError::Unexpected { .. }
        | ScanError::Decode { .. }
        | ScanError::AmountOverflow { .. } => ApiResponse::message(
            422,
            "This account has a layout the scanner does not support. Nothing was guessed.",
        ),
        _ => ApiResponse::message(500, "The scan failed."),
    }
}

fn describe_rpc_error(error: &RpcError) -> ApiResponse {
    match error {
        RpcError::Http { status: 429, .. } => ApiResponse::waiting(
            429,
            "The RPC endpoint is rate limiting this scan. Try again shortly.",
            RPC_RETRY_SECONDS,
        ),
        RpcError::Timeout(_) => {
            ApiResponse::message(504, "The RPC endpoint did not answer in time.")
        }
        _ => ApiResponse::message(502, "The RPC endpoint failed. Try again shortly."),
    }
}

/// Builds the HTTP transport for a cluster. `override_url` comes from the host's environment, and
/// must be `https://`.
///
/// # Errors
///
/// Returns [`RpcError::Config`] when the URL is not acceptable.
pub fn http_transport(
    cluster: ApiCluster,
    override_url: Option<&str>,
) -> Result<HttpTransport, RpcError> {
    let url =
        override_url.filter(|url| !url.trim().is_empty()).unwrap_or_else(|| cluster.public_url());
    HttpTransport::new(url.trim(), HttpConfig::default())
}
