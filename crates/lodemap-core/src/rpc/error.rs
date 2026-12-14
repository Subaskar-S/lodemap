//! Errors returned by the RPC layer.

/// Failure while talking to a Solana JSON-RPC endpoint or its recording.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
#[non_exhaustive]
pub enum RpcError {
    /// The request could not be sent or the connection failed.
    #[error("network error: {0}")]
    Network(String),
    /// The endpoint did not answer within the timeout.
    #[error("request timed out after {0} ms")]
    Timeout(u64),
    /// The endpoint answered with an HTTP error status.
    #[error(
        "endpoint returned HTTP {status} after {attempts} attempt(s); try again later or use another endpoint"
    )]
    Http {
        /// HTTP status code.
        status: u16,
        /// Attempts made.
        attempts: u32,
    },
    /// The response body was larger than the configured limit.
    #[error("response is larger than the limit of {limit} bytes")]
    TooLarge {
        /// Limit in bytes.
        limit: usize,
    },
    /// The endpoint returned a JSON-RPC error object.
    #[error("RPC error {code}: {message}")]
    Rpc {
        /// JSON-RPC error code.
        code: i64,
        /// Message from the endpoint.
        message: String,
    },
    /// The response did not have the expected shape. Never guessed.
    #[error("malformed RPC response: {0}")]
    Malformed(String),
    /// A fixture transport has no recording for the request.
    #[error("no recorded fixture for {method} {params}")]
    NoFixture {
        /// RPC method.
        method: String,
        /// Request parameters as JSON.
        params: String,
    },
    /// The endpoint URL or configuration is not acceptable.
    #[error("invalid RPC configuration: {0}")]
    Config(String),
}
