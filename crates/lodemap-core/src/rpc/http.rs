//! JSON-RPC over HTTPS with timeout, retry, backoff and a response size limit.

use super::{RpcError, Transport};
use serde_json::{Value, json};
use std::time::Duration;
use tokio::sync::Mutex;
use tokio::time::{Instant, sleep};

/// Settings for [`HttpTransport`].
#[derive(Debug, Clone)]
#[non_exhaustive]
pub struct HttpConfig {
    /// Timeout for one attempt.
    pub timeout: Duration,
    /// Attempts per request, at least 1.
    pub max_attempts: u32,
    /// Delay before the first retry. Doubles on each retry.
    pub base_delay: Duration,
    /// Upper bound for any retry delay, including `Retry-After`.
    pub max_delay: Duration,
    /// Largest accepted response body in bytes.
    pub max_response_bytes: usize,
    /// Minimum time between the start of two requests (rate limit).
    pub min_interval: Duration,
    /// Permit plain `http://` URLs. Only for local tests.
    pub allow_http: bool,
}

impl Default for HttpConfig {
    fn default() -> Self {
        Self {
            timeout: Duration::from_secs(20),
            max_attempts: 4,
            base_delay: Duration::from_millis(500),
            max_delay: Duration::from_secs(8),
            max_response_bytes: 4 * 1024 * 1024,
            min_interval: Duration::from_millis(100),
            allow_http: false,
        }
    }
}

/// [`Transport`] that sends JSON-RPC requests to an HTTP endpoint.
#[derive(Debug)]
pub struct HttpTransport {
    client: reqwest::Client,
    url: String,
    config: HttpConfig,
    next_slot: Mutex<Instant>,
}

impl HttpTransport {
    /// Creates a transport for `url`.
    ///
    /// # Errors
    ///
    /// Returns [`RpcError::Config`] if the URL is not `https://` (unless
    /// `allow_http` is set) or the HTTP client cannot be built.
    pub fn new(url: &str, config: HttpConfig) -> Result<Self, RpcError> {
        let allowed =
            url.starts_with("https://") || (config.allow_http && url.starts_with("http://"));
        if !allowed {
            return Err(RpcError::Config("RPC URL must start with https://".to_owned()));
        }
        let client = reqwest::Client::builder()
            .timeout(config.timeout)
            .build()
            .map_err(|e| RpcError::Config(format!("cannot build HTTP client: {e}")))?;
        Ok(Self { client, url: url.to_owned(), config, next_slot: Mutex::new(Instant::now()) })
    }

    /// Waits until the rate limit allows another request.
    async fn pace(&self) {
        let wait_until = {
            let mut next = self.next_slot.lock().await;
            let now = Instant::now();
            let start = (*next).max(now);
            *next = start.checked_add(self.config.min_interval).unwrap_or(start);
            start
        };
        sleep(wait_until.saturating_duration_since(Instant::now())).await;
    }

    fn delay(&self, retry: u32, retry_after: Option<Duration>) -> Duration {
        let exponential = self
            .config
            .base_delay
            .saturating_mul(2u32.saturating_pow(retry))
            .min(self.config.max_delay);
        let jitter_cap = u64::try_from(exponential.as_millis() / 2).unwrap_or(0);
        let jitter = if jitter_cap == 0 { 0 } else { rand::random_range(0..=jitter_cap) };
        let backoff = exponential.saturating_add(Duration::from_millis(jitter));
        retry_after.map_or(backoff, |r| r.max(backoff)).min(self.config.max_delay)
    }

    async fn attempt(&self, body: &str) -> Result<Value, Failure> {
        self.pace().await;
        let mut response = self
            .client
            .post(&self.url)
            .header("content-type", "application/json")
            .body(body.to_owned())
            .send()
            .await
            .map_err(|e| {
                if e.is_timeout() {
                    Failure::retry(RpcError::Timeout(
                        u64::try_from(self.config.timeout.as_millis()).unwrap_or(u64::MAX),
                    ))
                } else {
                    Failure::retry(RpcError::Network(e.without_url().to_string()))
                }
            })?;
        let status = response.status();
        let retry_after = response
            .headers()
            .get("retry-after")
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.trim().parse::<u64>().ok())
            .map(Duration::from_secs);
        if !status.is_success() {
            let retryable = status.as_u16() == 429 || status.is_server_error();
            let error = RpcError::Http { status: status.as_u16(), attempts: 0 };
            return Err(Failure { error, retryable, retry_after });
        }
        let mut bytes: Vec<u8> = Vec::new();
        while let Some(chunk) = response.chunk().await.map_err(|e| {
            Failure::retry(RpcError::Network(format!("reading response: {}", e.without_url())))
        })? {
            if bytes.len().saturating_add(chunk.len()) > self.config.max_response_bytes {
                return Err(Failure::fatal(RpcError::TooLarge {
                    limit: self.config.max_response_bytes,
                }));
            }
            bytes.extend_from_slice(&chunk);
        }
        serde_json::from_slice(&bytes)
            .map_err(|e| Failure::fatal(RpcError::Malformed(format!("response is not JSON: {e}"))))
    }
}

struct Failure {
    error: RpcError,
    retryable: bool,
    retry_after: Option<Duration>,
}

impl Failure {
    const fn retry(error: RpcError) -> Self {
        Self { error, retryable: true, retry_after: None }
    }

    const fn fatal(error: RpcError) -> Self {
        Self { error, retryable: false, retry_after: None }
    }
}

impl Transport for HttpTransport {
    async fn call(&self, method: &str, params: &Value) -> Result<Value, RpcError> {
        let body =
            json!({ "jsonrpc": "2.0", "id": 1, "method": method, "params": params }).to_string();
        let attempts = self.config.max_attempts.max(1);
        let mut made = 0u32;
        loop {
            made = made.saturating_add(1);
            match self.attempt(&body).await {
                Ok(value) => return Ok(value),
                Err(failure) => {
                    let mut error = failure.error;
                    if let RpcError::Http { attempts: a, .. } = &mut error {
                        *a = made;
                    }
                    if !failure.retryable || made >= attempts {
                        return Err(error);
                    }
                    let wait = self.delay(made.saturating_sub(1), failure.retry_after);
                    tracing::debug!(
                        method,
                        attempt = made,
                        wait_ms = wait.as_millis(),
                        "retrying RPC request"
                    );
                    sleep(wait).await;
                }
            }
        }
    }
}
