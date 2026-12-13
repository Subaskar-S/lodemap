//! Wall-clock timing of keygen, sign and verify, in integer nanoseconds.
//!
//! This is a quick, reproducible measurement for the CLI. Rigorous statistics
//! come from the Criterion benches in `benches/`. No timing figure may be quoted
//! in documentation unless one of these two tools produced it.

use crate::{Error, Keypair, Scheme, verify};
use std::time::Instant;

/// Libraries that provide the primitives, with the versions Lodemap is built against.
///
/// A test compares these values with `Cargo.lock`.
pub const LIBRARIES: [(&str, &str); 4] =
    [("ed25519-dalek", "3.0.0"), ("ml-dsa", "0.1.3"), ("slh-dsa", "0.2.0"), ("fn-dsa", "0.4.0")];

/// Message signed in every timing run.
const MESSAGE: &[u8] = b"lodemap benchmark message";

/// Summary of repeated timings of one operation.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[non_exhaustive]
pub struct Timing {
    /// Fastest run in nanoseconds.
    pub min_ns: u128,
    /// Median run in nanoseconds.
    pub median_ns: u128,
    /// Slowest run in nanoseconds.
    pub max_ns: u128,
}

impl Timing {
    fn from_samples(mut samples: Vec<u128>) -> Option<Self> {
        samples.sort_unstable();
        Some(Self {
            min_ns: *samples.first()?,
            median_ns: *samples.get(samples.len().checked_div(2)?)?,
            max_ns: *samples.last()?,
        })
    }
}

/// Timings for one scheme.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[non_exhaustive]
pub struct BenchResult {
    /// Scheme timed.
    pub scheme: Scheme,
    /// Number of runs behind each timing.
    pub iterations: u32,
    /// Key generation.
    pub keygen: Timing,
    /// Signing.
    pub sign: Timing,
    /// Verification.
    pub verify: Timing,
}

/// Times keygen, sign and verify for `iterations` runs (at least 1).
///
/// # Errors
///
/// Returns [`Error`] if a key cannot be generated, a signature cannot be made,
/// or a signature fails to verify.
pub fn bench(scheme: Scheme, iterations: u32) -> Result<BenchResult, Error> {
    let iterations = iterations.max(1);
    let cap = usize::try_from(iterations).unwrap_or(1);
    let (mut keygen, mut sign, mut verify_ns) =
        (Vec::with_capacity(cap), Vec::with_capacity(cap), Vec::with_capacity(cap));
    for _ in 0..iterations {
        let start = Instant::now();
        let mut pair = Keypair::generate(scheme)?;
        keygen.push(start.elapsed().as_nanos());

        let start = Instant::now();
        let signature = pair.sign(MESSAGE)?;
        sign.push(start.elapsed().as_nanos());

        let public_key = pair.public_key();
        let start = Instant::now();
        let ok = verify(scheme, &public_key, MESSAGE, &signature);
        verify_ns.push(start.elapsed().as_nanos());
        if !ok {
            return Err(Error::SelfCheck {
                scheme: scheme.info().name,
                reason: "valid signature did not verify",
            });
        }
    }
    let timing = |samples| {
        Timing::from_samples(samples)
            .ok_or(Error::SelfCheck { scheme: scheme.info().name, reason: "no timing samples" })
    };
    Ok(BenchResult {
        scheme,
        iterations,
        keygen: timing(keygen)?,
        sign: timing(sign)?,
        verify: timing(verify_ns)?,
    })
}

#[cfg(test)]
mod tests {
    use super::{LIBRARIES, Timing, bench};
    use crate::Scheme;

    #[test]
    fn timing_from_samples_returns_min_median_max() {
        let t = Timing::from_samples(vec![30, 10, 20]).unwrap();
        assert_eq!((t.min_ns, t.median_ns, t.max_ns), (10, 20, 30));
    }

    #[test]
    fn timing_from_no_samples_returns_none() {
        assert_eq!(Timing::from_samples(Vec::new()), None);
    }

    #[test]
    fn bench_ed25519_reports_ordered_timings() {
        let r = bench(Scheme::Ed25519, 3).unwrap();
        assert_eq!(r.iterations, 3);
        assert!(r.sign.min_ns <= r.sign.median_ns && r.sign.median_ns <= r.sign.max_ns);
    }

    #[test]
    fn bench_zero_iterations_runs_once() {
        assert_eq!(bench(Scheme::Ed25519, 0).unwrap().iterations, 1);
    }

    #[test]
    fn libraries_match_cargo_lock() {
        let lock =
            std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/../../Cargo.lock"))
                .unwrap();
        for (name, version) in LIBRARIES {
            let entry = format!("name = \"{name}\"\nversion = \"{version}\"");
            assert!(lock.contains(&entry), "{name} {version} not in Cargo.lock");
        }
    }
}
