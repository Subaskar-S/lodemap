//! Post-quantum signature sizes, transaction-fit analysis and benchmarks.
//!
//! This crate is independent of Solana RPC. It never implements a primitive; it
//! wraps the libraries chosen in ADR 0001 and measures what they really produce.
//!
//! Falcon-512 is labelled draft (FN-DSA, FIPS 206 pending). `ml-dsa` has not been
//! independently audited.

mod bench;
mod error;
mod fit;
mod lab;
mod registry;
mod schemes;

pub use bench::{BenchResult, LIBRARIES, Timing, bench};
pub use error::Error;
pub use fit::{
    FitModel, FitRow, FitTable, FormatFit, InstructionTemplate, LEGACY_LIMIT, LookupTemplate,
    NOTICE, Template, V1_LIMIT, analyze, examples,
};
pub use lab::{
    BenchReport, BenchRow, BuildProfile, LAB_SCHEMA_VERSION, LabData, LibraryVersion, SizeRow,
    TimingSummary, bench_report, lab_data, size_rows,
};
pub use registry::{Scheme, SchemeInfo, Status};
pub use schemes::{Keypair, Measurement, measure, verify};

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
