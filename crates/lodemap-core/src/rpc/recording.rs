//! Records the requests and responses that pass through another transport.
//!
//! Used by `lodemap fixtures record`: run a scan through a [`RecordingTransport`], then
//! write the traffic as fixture files that [`FixtureTransport`](super::FixtureTransport)
//! can replay.

use super::{RpcError, Transport};
use serde_json::{Value, json};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

/// Information stored in the `meta` field of every recorded fixture.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RecordMeta {
    /// Cluster name, for example `mainnet-beta`.
    pub cluster: String,
    /// Time of recording, RFC 3339 in UTC.
    pub recorded_at_utc: String,
    /// Tool that recorded the data, for example `lodemap fixtures record 0.1.0`.
    pub recorder: String,
    /// Kind of endpoint. Never the URL: it may contain an API key.
    pub rpc_endpoint_class: String,
}

#[derive(Debug, Clone)]
struct Recorded {
    method: String,
    params: Value,
    response: Value,
}

/// A [`Transport`] that forwards to `inner` and remembers every successful exchange.
#[derive(Debug)]
pub struct RecordingTransport<T> {
    inner: T,
    recorded: Mutex<Vec<Recorded>>,
}

impl<T: Transport> RecordingTransport<T> {
    /// Wraps a transport.
    pub const fn new(inner: T) -> Self {
        Self { inner, recorded: Mutex::new(Vec::new()) }
    }

    /// Number of distinct requests recorded so far.
    #[must_use]
    pub fn len(&self) -> usize {
        self.recorded.lock().map_or(0, |r| r.len())
    }

    /// True if nothing has been recorded.
    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// Writes one JSON file per recorded request into `dir` and returns the paths.
    ///
    /// The directory is created if needed. Existing files are never overwritten.
    ///
    /// # Errors
    ///
    /// Returns [`RpcError::Config`] if a file already exists or cannot be written.
    pub fn write_to(&self, dir: &Path, meta: &RecordMeta) -> Result<Vec<PathBuf>, RpcError> {
        let io = |what: &str, path: &Path, e: std::io::Error| {
            RpcError::Config(format!("{what} {}: {e}", path.display()))
        };
        let recorded = self
            .recorded
            .lock()
            .map_err(|_| RpcError::Config("recording state is poisoned".to_owned()))?;
        std::fs::create_dir_all(dir).map_err(|e| io("cannot create", dir, e))?;
        let mut paths = Vec::new();
        for (index, item) in recorded.iter().enumerate() {
            let first = item.params.get(0).and_then(Value::as_str).unwrap_or("none");
            let short: String = first.chars().filter(char::is_ascii_alphanumeric).take(8).collect();
            let name = format!("{:03}_{}_{short}.json", index.saturating_add(1), item.method);
            let path = dir.join(name);
            let document = json!({
                "meta": {
                    "cluster": meta.cluster,
                    "commitment": "finalized",
                    "recorded_at_utc": meta.recorded_at_utc,
                    "recorder": meta.recorder,
                    "rpc_endpoint_class": meta.rpc_endpoint_class,
                },
                "request": {
                    "id": 1,
                    "jsonrpc": "2.0",
                    "method": item.method,
                    "params": item.params,
                },
                "response": item.response,
            });
            let mut text = serde_json::to_string_pretty(&document)
                .map_err(|e| RpcError::Config(format!("cannot encode fixture: {e}")))?;
            text.push('\n');
            let mut file = std::fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&path)
                .map_err(|e| io("cannot create", &path, e))?;
            std::io::Write::write_all(&mut file, text.as_bytes())
                .map_err(|e| io("cannot write", &path, e))?;
            paths.push(path);
        }
        Ok(paths)
    }
}

impl<T: Transport> Transport for RecordingTransport<T> {
    async fn call(&self, method: &str, params: &Value) -> Result<Value, RpcError> {
        let response = self.inner.call(method, params).await?;
        if response.get("error").is_none()
            && let Ok(mut recorded) = self.recorded.lock()
            && !recorded.iter().any(|r| r.method == method && &r.params == params)
        {
            recorded.push(Recorded {
                method: method.to_owned(),
                params: params.clone(),
                response: response.clone(),
            });
        }
        Ok(response)
    }
}
