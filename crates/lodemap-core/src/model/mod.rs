//! Domain model. Pure data: no I/O, no Solana SDK, no floating point.
//!
//! Every type derives `Serialize`, `Deserialize` and `JsonSchema`. The committed
//! JSON Schema (`docs/schema/report.schema.json`) is generated from [`Report`] and
//! checked for drift by a test.

mod address;
mod authority;
mod dependency;
mod report;
mod units;

pub use address::{Address, AddressError};
pub use authority::{
    Authority, AuthorityClass, AuthorityRole, Basis, Cluster, ControlStructure, Evidence,
    MultisigMember, Target, TargetKind, TokenAmount, ValueExposure,
};
pub use dependency::{
    BinaryPattern, BinaryReference, DependencyKind, SignatureDependency, SignatureSample,
};
pub use report::{Finding, PlanStep, Report, SCHEMA_VERSION, ScoreFactors, ValueInput};
pub use units::{BasisPoints, Lamports, MAX_BASIS_POINTS, RawAmount, Slot};
