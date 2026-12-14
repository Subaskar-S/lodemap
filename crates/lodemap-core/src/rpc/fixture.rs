//! Replays recorded RPC responses so tests and demos are deterministic and offline.

use super::{RpcError, Transport};
use serde_json::Value;
use std::future::Future;
use std::path::Path;

#[derive(Debug, Clone)]
struct Entry {
    method: String,
    params: Value,
    response: Value,
}

/// A [`Transport`] that answers from recorded fixtures.
///
/// A request is answered only if a fixture has the same method and the same
/// parameters. Anything else is an error, never a guess.
#[derive(Debug, Clone, Default)]
pub struct FixtureTransport {
    entries: Vec<Entry>,
}

impl FixtureTransport {
    /// Loads every `*.json` fixture from the given directories.
    ///
    /// Each file holds `meta`, `request` (`method`, `params`) and `response`.
    ///
    /// # Errors
    ///
    /// Returns [`RpcError::Config`] if a directory or file cannot be read, a file is
    /// malformed, or two fixtures record the same request.
    pub fn from_dirs<P: AsRef<Path>>(dirs: &[P]) -> Result<Self, RpcError> {
        let mut documents = Vec::new();
        for dir in dirs {
            let dir = dir.as_ref();
            let listing = std::fs::read_dir(dir)
                .map_err(|e| RpcError::Config(format!("cannot read {}: {e}", dir.display())))?;
            let mut paths: Vec<_> = listing
                .filter_map(Result::ok)
                .map(|e| e.path())
                .filter(|p| p.extension().is_some_and(|x| x == "json"))
                .collect();
            paths.sort();
            for path in paths {
                let text = std::fs::read_to_string(&path).map_err(|e| {
                    RpcError::Config(format!("cannot read {}: {e}", path.display()))
                })?;
                let value = serde_json::from_str(&text).map_err(|e| {
                    RpcError::Config(format!("{} is not valid JSON: {e}", path.display()))
                })?;
                documents.push((path.display().to_string(), value));
            }
        }
        Self::from_documents(documents)
    }

    /// Builds a transport from `(name, document)` pairs.
    ///
    /// # Errors
    ///
    /// Returns [`RpcError::Config`] if a document lacks `request` or `response`, or two
    /// documents record the same request.
    pub fn from_documents(documents: Vec<(String, Value)>) -> Result<Self, RpcError> {
        let mut entries: Vec<(String, Entry)> = Vec::new();
        for (name, document) in documents {
            let bad = |what: &str| RpcError::Config(format!("fixture {name}: {what}"));
            let method = document
                .pointer("/request/method")
                .and_then(Value::as_str)
                .ok_or_else(|| bad("missing request.method"))?
                .to_owned();
            let params = document
                .pointer("/request/params")
                .cloned()
                .ok_or_else(|| bad("missing request.params"))?;
            let response =
                document.get("response").cloned().ok_or_else(|| bad("missing response"))?;
            if let Some((other, _)) =
                entries.iter().find(|(_, e)| e.method == method && e.params == params)
            {
                return Err(bad(&format!("records the same request as {other}")));
            }
            entries.push((name, Entry { method, params, response }));
        }
        Ok(Self { entries: entries.into_iter().map(|(_, e)| e).collect() })
    }

    /// Number of recorded requests.
    #[must_use]
    pub fn len(&self) -> usize {
        self.entries.len()
    }

    /// True if no fixture is loaded.
    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.entries.is_empty()
    }
}

impl Transport for FixtureTransport {
    fn call(
        &self,
        method: &str,
        params: &Value,
    ) -> impl Future<Output = Result<Value, RpcError>> + Send {
        let result = self
            .entries
            .iter()
            .find(|e| e.method == method && &e.params == params)
            .map(|e| e.response.clone())
            .ok_or_else(|| RpcError::NoFixture {
                method: method.to_owned(),
                params: params.to_string(),
            });
        std::future::ready(result)
    }
}
