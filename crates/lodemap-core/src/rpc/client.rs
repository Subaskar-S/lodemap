//! Typed, read-only RPC methods on top of a [`Transport`].

use super::{
    Account, DataSlice, Response, RpcError, SignatureInfo, TokenAccount, TransactionSummary,
};
use crate::model::{Address, Slot};
use base64::Engine as _;
use base64::engine::general_purpose::STANDARD;
use serde::Deserialize;
use serde_json::{Value, json};
use std::future::Future;

/// Name of the commitment level used for every request.
const COMMITMENT: &str = "finalized";

/// Carries one JSON-RPC request and returns the full JSON-RPC response document.
///
/// Implemented by the HTTP transport and by the fixture transport.
pub trait Transport: Send + Sync {
    /// Sends `method` with `params` and returns the response body as JSON.
    ///
    /// # Errors
    ///
    /// Returns [`RpcError`] if the request cannot be completed.
    fn call(
        &self,
        method: &str,
        params: &Value,
    ) -> impl Future<Output = Result<Value, RpcError>> + Send;
}

impl<T: Transport> Transport for &T {
    fn call(
        &self,
        method: &str,
        params: &Value,
    ) -> impl Future<Output = Result<Value, RpcError>> + Send {
        (**self).call(method, params)
    }
}

/// The read-only RPC methods Lodemap needs. Scanners depend on this trait only.
pub trait RpcClient: Send + Sync {
    /// `getSlot` at finalized commitment.
    ///
    /// # Errors
    ///
    /// Returns [`RpcError`] on transport failure or an unexpected response.
    fn get_slot(&self) -> impl Future<Output = Result<Slot, RpcError>> + Send;

    /// `getAccountInfo` with base64 encoding. The value is `None` if the account does not exist.
    ///
    /// # Errors
    ///
    /// Returns [`RpcError`] on transport failure or an unexpected response.
    fn get_account(
        &self,
        address: &Address,
        slice: Option<DataSlice>,
    ) -> impl Future<Output = Result<Response<Option<Account>>, RpcError>> + Send;

    /// `getTokenAccountsByOwner` for one token program, with base64 encoding.
    ///
    /// # Errors
    ///
    /// Returns [`RpcError`] on transport failure or an unexpected response.
    fn get_token_accounts_by_owner(
        &self,
        owner: &Address,
        token_program: &Address,
    ) -> impl Future<Output = Result<Response<Vec<TokenAccount>>, RpcError>> + Send;
    /// `getSignaturesForAddress`: the most recent signatures that involve `address`, newest first.
    ///
    /// # Errors
    ///
    /// Returns [`RpcError`] on transport failure or an unexpected response.
    fn get_signatures_for_address(
        &self,
        address: &Address,
        limit: u32,
    ) -> impl Future<Output = Result<Vec<SignatureInfo>, RpcError>> + Send;
    /// `getTransaction`, reduced to a [`TransactionSummary`]. `None` if the cluster no longer
    /// has the transaction.
    ///
    /// # Errors
    ///
    /// Returns [`RpcError`] on transport failure or an unexpected response.
    fn get_transaction_summary(
        &self,
        signature: &str,
    ) -> impl Future<Output = Result<Option<TransactionSummary>, RpcError>> + Send;
}

/// [`RpcClient`] implementation over any [`Transport`].
#[derive(Debug, Clone)]
pub struct Rpc<T> {
    transport: T,
}

impl<T: Transport> Rpc<T> {
    /// Wraps a transport.
    pub const fn new(transport: T) -> Self {
        Self { transport }
    }

    async fn result(&self, method: &str, params: Value) -> Result<Value, RpcError> {
        let mut document = self.transport.call(method, &params).await?;
        if let Some(error) = document.get("error") {
            let code = error.get("code").and_then(Value::as_i64).unwrap_or(0);
            let message =
                error.get("message").and_then(Value::as_str).unwrap_or("no message").to_owned();
            return Err(RpcError::Rpc { code, message });
        }
        document
            .get_mut("result")
            .map(Value::take)
            .ok_or_else(|| RpcError::Malformed("response has neither result nor error".to_owned()))
    }
}

#[derive(Deserialize)]
struct RawContext {
    slot: u64,
}

#[derive(Deserialize)]
struct RawResponse<V> {
    context: RawContext,
    value: V,
}

#[derive(Deserialize)]
struct RawAccount {
    data: (String, String),
    executable: bool,
    lamports: u64,
    owner: String,
}

#[derive(Deserialize)]
struct RawTokenAccount {
    pubkey: String,
    account: RawAccount,
}

#[derive(Deserialize)]
struct RawSignature {
    signature: String,
    slot: u64,
    err: Option<Value>,
}
#[derive(Deserialize)]
struct RawInstruction {
    #[serde(rename = "programIdIndex")]
    program_id_index: usize,
}
#[derive(Deserialize)]
struct RawMessage {
    #[serde(rename = "accountKeys")]
    account_keys: Vec<String>,
    instructions: Vec<RawInstruction>,
}
#[derive(Deserialize)]
struct RawTransactionBody {
    message: RawMessage,
}
#[derive(Deserialize)]
struct RawMeta {
    err: Option<Value>,
}
#[derive(Deserialize)]
struct RawTransaction {
    slot: u64,
    transaction: RawTransactionBody,
    meta: Option<RawMeta>,
}
/// A signature is base58 text of 64 bytes, which is 64 to 88 characters. Anything else
/// is refused before it is put into a request.
fn valid_signature(text: &str) -> bool {
    const ALPHABET: &str = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
    (64..=88).contains(&text.len()) && text.chars().all(|c| ALPHABET.contains(c))
}
fn parse<V: for<'de> Deserialize<'de>>(value: Value, what: &str) -> Result<V, RpcError> {
    serde_json::from_value(value).map_err(|e| RpcError::Malformed(format!("{what}: {e}")))
}

fn address(text: &str, what: &str) -> Result<Address, RpcError> {
    text.parse().map_err(|e| RpcError::Malformed(format!("{what}: {e}")))
}

impl RawAccount {
    fn into_account(self) -> Result<Account, RpcError> {
        let (data, encoding) = self.data;
        if encoding != "base64" {
            return Err(RpcError::Malformed(format!("expected base64 data, got {encoding}")));
        }
        Ok(Account {
            lamports: self.lamports,
            owner: address(&self.owner, "account owner")?,
            executable: self.executable,
            data: STANDARD
                .decode(data)
                .map_err(|e| RpcError::Malformed(format!("account data is not base64: {e}")))?,
        })
    }
}

impl<T: Transport> RpcClient for Rpc<T> {
    async fn get_slot(&self) -> Result<Slot, RpcError> {
        let value = self.result("getSlot", json!([{ "commitment": COMMITMENT }])).await?;
        value
            .as_u64()
            .map(Slot)
            .ok_or_else(|| RpcError::Malformed("getSlot result is not an integer".to_owned()))
    }

    async fn get_account(
        &self,
        address: &Address,
        slice: Option<DataSlice>,
    ) -> Result<Response<Option<Account>>, RpcError> {
        let mut config = json!({ "commitment": COMMITMENT, "encoding": "base64" });
        if let (Some(slice), Some(map)) = (slice, config.as_object_mut()) {
            map.insert(
                "dataSlice".to_owned(),
                json!({ "offset": slice.offset, "length": slice.length }),
            );
        }
        let value = self.result("getAccountInfo", json!([address.to_string(), config])).await?;
        let raw: RawResponse<Option<RawAccount>> = parse(value, "getAccountInfo")?;
        Ok(Response {
            slot: Slot(raw.context.slot),
            value: raw.value.map(RawAccount::into_account).transpose()?,
        })
    }

    async fn get_token_accounts_by_owner(
        &self,
        owner: &Address,
        token_program: &Address,
    ) -> Result<Response<Vec<TokenAccount>>, RpcError> {
        let params = json!([
            owner.to_string(),
            { "programId": token_program.to_string() },
            { "commitment": COMMITMENT, "encoding": "base64" }
        ]);
        let value = self.result("getTokenAccountsByOwner", params).await?;
        let raw: RawResponse<Vec<RawTokenAccount>> = parse(value, "getTokenAccountsByOwner")?;
        let accounts = raw
            .value
            .into_iter()
            .map(|t| {
                Ok(TokenAccount {
                    address: address(&t.pubkey, "token account address")?,
                    account: t.account.into_account()?,
                })
            })
            .collect::<Result<Vec<_>, RpcError>>()?;
        Ok(Response { slot: Slot(raw.context.slot), value: accounts })
    }
    async fn get_signatures_for_address(
        &self,
        address: &Address,
        limit: u32,
    ) -> Result<Vec<SignatureInfo>, RpcError> {
        let params = json!([address.to_string(), { "limit": limit, "commitment": COMMITMENT }]);
        let value = self.result("getSignaturesForAddress", params).await?;
        let raw: Vec<RawSignature> = parse(value, "getSignaturesForAddress")?;
        raw.into_iter()
            .map(|item| {
                if !valid_signature(&item.signature) {
                    return Err(RpcError::Malformed(
                        "getSignaturesForAddress: a signature is not valid base58".to_owned(),
                    ));
                }
                Ok(SignatureInfo {
                    signature: item.signature,
                    slot: Slot(item.slot),
                    failed: item.err.is_some(),
                })
            })
            .collect()
    }
    async fn get_transaction_summary(
        &self,
        signature: &str,
    ) -> Result<Option<TransactionSummary>, RpcError> {
        if !valid_signature(signature) {
            return Err(RpcError::Malformed("the signature is not valid base58".to_owned()));
        }
        let params = json!([
            signature,
            { "encoding": "json", "maxSupportedTransactionVersion": 0, "commitment": COMMITMENT }
        ]);
        let value = self.result("getTransaction", params).await?;
        if value.is_null() {
            return Ok(None);
        }
        let raw: RawTransaction = parse(value, "getTransaction")?;
        let keys = &raw.transaction.message.account_keys;
        let program_ids = raw
            .transaction
            .message
            .instructions
            .iter()
            .map(|instruction| {
                let key = keys.get(instruction.program_id_index).ok_or_else(|| {
                    RpcError::Malformed(
                        "getTransaction: an instruction points outside the account keys".to_owned(),
                    )
                })?;
                address(key, "instruction program id")
            })
            .collect::<Result<Vec<_>, RpcError>>()?;
        Ok(Some(TransactionSummary {
            slot: Slot(raw.slot),
            failed: raw.meta.is_none_or(|meta| meta.err.is_some()),
            program_ids,
        }))
    }
}
