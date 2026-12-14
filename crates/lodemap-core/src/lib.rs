//! Domain model, RPC abstraction, scanners, scoring and migration plan for Lodemap.
//!
//! This crate is a placeholder created in Phase 0 so that every quality gate has
//! something real to check. Functionality arrives in later phases.

pub mod model;
pub mod rpc;
pub mod scan;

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
