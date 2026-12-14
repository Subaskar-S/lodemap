//! Errors returned by scanners.

use super::DecodeError;
use crate::model::Address;
use crate::rpc::RpcError;

/// Failure while scanning a target.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
#[non_exhaustive]
pub enum ScanError {
    /// An RPC call failed.
    #[error(transparent)]
    Rpc(#[from] RpcError),
    /// The target account does not exist on the cluster.
    #[error("account {address} does not exist on {cluster}; check the address and the cluster")]
    NotFound {
        /// Cluster name.
        cluster: &'static str,
        /// Address that was looked up.
        address: Address,
    },
    /// An account that a scanner needs is missing or has an unexpected owner.
    #[error("account {address} is not what {context} requires: {reason}")]
    Unexpected {
        /// Address of the account.
        address: Address,
        /// What the scanner was doing.
        context: &'static str,
        /// What was wrong.
        reason: String,
    },
    /// Account data did not match the expected layout.
    #[error("cannot decode account {address}: {source}")]
    Decode {
        /// Address of the account.
        address: Address,
        /// Decoder error.
        source: DecodeError,
    },
    /// Raw token amounts of one mint add up to more than 64 bits.
    #[error("token amounts for mint {mint} overflow 64 bits")]
    AmountOverflow {
        /// Mint whose amounts overflowed.
        mint: Address,
    },
}
