//! Typed values returned by the RPC client.

use crate::model::{Address, Slot};

/// An on-chain account as returned by `getAccountInfo`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Account {
    /// Balance in lamports.
    pub lamports: u64,
    /// Program that owns the account.
    pub owner: Address,
    /// Whether the account holds an executable program.
    pub executable: bool,
    /// Account data. Only the requested slice when a [`DataSlice`] was used.
    pub data: Vec<u8>,
}

/// A byte range of account data to request.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct DataSlice {
    /// First byte.
    pub offset: usize,
    /// Number of bytes.
    pub length: usize,
}

/// A value together with the slot of the RPC response that produced it.
///
/// The slot is the evidence anchor for every finding built from the value.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Response<T> {
    /// Slot reported in the response context.
    pub slot: Slot,
    /// The value.
    pub value: T,
}

/// A token account returned by `getTokenAccountsByOwner`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TokenAccount {
    /// Address of the token account.
    pub address: Address,
    /// Raw account.
    pub account: Account,
}
