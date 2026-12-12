//! Post-quantum signature sizes, transaction-fit analysis and benchmarks.
//!
//! This crate is independent of Solana RPC. It is a placeholder created in
//! Phase 0; functionality arrives in Phase 1.

/// Returns the version of this crate as set in `Cargo.toml`.
#[must_use]
pub const fn version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

#[cfg(test)]
mod tests {
    use super::version;

    #[test]
    fn version_is_not_empty() {
        assert_ne!(version(), "");
    }
}
