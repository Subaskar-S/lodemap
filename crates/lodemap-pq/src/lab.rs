//! One document with everything the PQ lab shows: measured sizes, transaction-fit tables and,
//! optionally, timings. The web app reads this document, and its types are generated from the
//! JSON Schema of [`LabData`] (`docs/schema/pq-lab.schema.json`), so nothing is typed by hand.
//!
//! Every number in it is measured or calculated by this crate. Nothing is estimated or copied.

use crate::Error;
use crate::bench::{LIBRARIES, bench};
use crate::fit::{FitTable, analyze, examples};
use crate::registry::{Scheme, Status};
use crate::schemes::measure;
use schemars::JsonSchema;
use serde::Serialize;

/// Version of the lab document format.
pub const LAB_SCHEMA_VERSION: &str = "0.1.0";

/// Sizes of one scheme: measured from a real key and signature, next to the standard's values.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, JsonSchema)]
#[non_exhaustive]
pub struct SizeRow {
    /// Scheme.
    pub scheme: Scheme,
    /// Display name.
    pub name: String,
    /// Defining document.
    pub standard: String,
    /// Whether the standard is final.
    pub status: Status,
    /// Public key length measured from a real key, in bytes.
    pub public_key_len: usize,
    /// Signature length measured from a real signature, in bytes.
    pub signature_len: usize,
    /// Public key length fixed by the standard, in bytes.
    pub expected_public_key_len: usize,
    /// Signature length fixed by the standard, in bytes. For Falcon-512 this is the padded maximum.
    pub expected_signature_len: usize,
    /// True when both measured lengths equal the standard's lengths.
    pub matches_standard: bool,
}

/// Fastest, median and slowest run of one operation, in nanoseconds.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, JsonSchema)]
#[non_exhaustive]
pub struct TimingSummary {
    /// Fastest run.
    pub min_ns: u64,
    /// Median run.
    pub median_ns: u64,
    /// Slowest run.
    pub max_ns: u64,
}

/// Timings of one scheme.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, JsonSchema)]
#[non_exhaustive]
pub struct BenchRow {
    /// Scheme timed.
    pub scheme: Scheme,
    /// Key generation.
    pub keygen: TimingSummary,
    /// Signing.
    pub sign: TimingSummary,
    /// Verification.
    pub verify: TimingSummary,
}

/// Build profile of the binary that produced the timings.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, JsonSchema)]
#[serde(rename_all = "kebab-case")]
#[non_exhaustive]
pub enum BuildProfile {
    /// Unoptimised. Timings are not representative.
    Debug,
    /// Optimised.
    Release,
}

/// A library that was timed, with its version.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, JsonSchema)]
#[non_exhaustive]
pub struct LibraryVersion {
    /// Crate name.
    pub name: String,
    /// Crate version.
    pub version: String,
}

/// Timings with the context needed to read them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, JsonSchema)]
#[non_exhaustive]
pub struct BenchReport {
    /// Runs behind each timing.
    pub iterations: u32,
    /// Build profile of the timed binary.
    pub build: BuildProfile,
    /// Operating system, architecture, cores and CPU model of the machine.
    pub machine: String,
    /// Libraries timed.
    pub libraries: Vec<LibraryVersion>,
    /// One row per scheme.
    pub rows: Vec<BenchRow>,
}

/// Everything the PQ lab page shows.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, JsonSchema)]
#[non_exhaustive]
pub struct LabData {
    /// Version of this document format.
    pub schema_version: String,
    /// Version of the tool that produced it.
    pub tool_version: String,
    /// Measured sizes, one row per scheme.
    pub sizes: Vec<SizeRow>,
    /// Fit tables for the built-in illustrative templates.
    pub fits: Vec<FitTable>,
    /// Timings, present only when they were requested.
    pub bench: Option<BenchReport>,
}

/// Measures every scheme and compares the result with its standard.
///
/// # Errors
///
/// Returns [`Error`] if a key, signature or self-check fails.
pub fn size_rows() -> Result<Vec<SizeRow>, Error> {
    Scheme::ALL
        .into_iter()
        .map(|scheme| {
            let info = scheme.info();
            let m = measure(scheme)?;
            Ok(SizeRow {
                scheme,
                name: info.name.to_owned(),
                standard: info.standard.to_owned(),
                status: info.status,
                public_key_len: m.public_key_len,
                signature_len: m.signature_len,
                expected_public_key_len: info.public_key_len,
                expected_signature_len: info.signature_len,
                matches_standard: m.public_key_len == info.public_key_len
                    && m.signature_len == info.signature_len,
            })
        })
        .collect()
}

/// Nanoseconds as `u64`. A `u64` holds about 584 years of nanoseconds, so saturating cannot happen
/// for a timing run. It is still not a silent default: the value would be obviously absurd.
fn nanos(value: u128) -> u64 {
    u64::try_from(value).unwrap_or(u64::MAX)
}

fn summary(t: crate::bench::Timing) -> TimingSummary {
    TimingSummary {
        min_ns: nanos(t.min_ns),
        median_ns: nanos(t.median_ns),
        max_ns: nanos(t.max_ns),
    }
}

/// Times every scheme for `iterations` runs.
///
/// `machine` and `release` describe the caller's environment. This crate cannot know the machine,
/// and the build profile belongs to the binary that runs the timings.
///
/// # Errors
///
/// Returns [`Error`] if a scheme cannot be timed.
pub fn bench_report(iterations: u32, machine: String, release: bool) -> Result<BenchReport, Error> {
    let rows = Scheme::ALL
        .into_iter()
        .map(|scheme| {
            let r = bench(scheme, iterations)?;
            Ok(BenchRow {
                scheme,
                keygen: summary(r.keygen),
                sign: summary(r.sign),
                verify: summary(r.verify),
            })
        })
        .collect::<Result<Vec<_>, Error>>()?;
    Ok(BenchReport {
        iterations,
        build: if release { BuildProfile::Release } else { BuildProfile::Debug },
        machine,
        libraries: LIBRARIES
            .iter()
            .map(|(name, version)| LibraryVersion {
                name: (*name).to_owned(),
                version: (*version).to_owned(),
            })
            .collect(),
        rows,
    })
}

/// Builds the lab document: sizes, fit tables for the built-in templates, and the given timings.
///
/// # Errors
///
/// Returns [`Error`] if measuring or analysing fails.
pub fn lab_data(bench: Option<BenchReport>) -> Result<LabData, Error> {
    Ok(LabData {
        schema_version: LAB_SCHEMA_VERSION.to_owned(),
        tool_version: crate::version().to_owned(),
        sizes: size_rows()?,
        fits: examples().iter().map(analyze).collect::<Result<_, _>>()?,
        bench,
    })
}

#[cfg(test)]
mod tests {
    use super::{lab_data, size_rows};

    #[test]
    fn measured_sizes_match_their_standards() {
        let rows = size_rows().unwrap();
        assert_eq!(rows.len(), 4);
        assert!(rows.iter().all(|r| r.matches_standard), "{rows:?}");
    }

    #[test]
    fn lab_data_has_sizes_fits_and_no_bench_by_default() {
        let data = lab_data(None).unwrap();
        assert_eq!(data.sizes.len(), 4);
        assert_ne!(data.fits.len(), 0);
        assert!(data.bench.is_none());
        assert_ne!(data.schema_version, "");
    }
}
