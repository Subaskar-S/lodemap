//! Error type for the `lodemap-pq` crate.

/// Failure while generating keys, signing or verifying.
#[derive(Debug, thiserror::Error)]
#[non_exhaustive]
pub enum Error {
    /// The operating system could not provide random bytes.
    #[error("could not read random bytes from the operating system: {0}")]
    Random(String),
    /// A library rejected key generation or signing for the named scheme.
    #[error("{scheme} {operation} failed: {reason}")]
    Operation {
        /// Scheme name.
        scheme: &'static str,
        /// Operation that failed, such as `sign`.
        operation: &'static str,
        /// Reason reported by the library.
        reason: String,
    },
    /// A valid signature failed to verify, or a tampered message verified.
    #[error("{scheme} self-check failed: {reason}")]
    SelfCheck {
        /// Scheme name.
        scheme: &'static str,
        /// What went wrong.
        reason: &'static str,
    },
    /// A transaction template is malformed or outside protocol limits.
    #[error("invalid transaction template: {0}")]
    InvalidTemplate(String),
}
