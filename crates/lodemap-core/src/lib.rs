//! Domain model, RPC abstraction, scanners, scoring and migration plan for Lodemap.

pub mod analyze;
pub mod limitations;
pub mod model;
pub mod plan;
pub mod rpc;
pub mod scan;
pub mod score;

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
