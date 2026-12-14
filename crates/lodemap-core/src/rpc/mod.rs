//! Read-only Solana JSON-RPC access.
//!
//! Scanners depend on [`RpcClient`]. [`Rpc`] implements it over a [`Transport`]:
//! [`HttpTransport`] for the network or [`FixtureTransport`] for recorded responses.
//! No method here signs or sends a transaction.

mod client;
mod error;
mod fixture;
mod http;
mod recording;
mod types;

pub use client::{Rpc, RpcClient, Transport};
pub use error::RpcError;
pub use fixture::FixtureTransport;
pub use http::{HttpConfig, HttpTransport};
pub use recording::{RecordMeta, RecordingTransport};
pub use types::{Account, DataSlice, Response, SignatureInfo, TokenAccount, TransactionSummary};
