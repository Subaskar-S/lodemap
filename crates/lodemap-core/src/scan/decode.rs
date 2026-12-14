//! Decoders for the account layouts Lodemap reads.
//!
//! Every function takes raw account bytes and returns a typed value or a
//! [`DecodeError`]. They never index past the input, never panic and never guess.
//! Layouts were checked against real accounts in `fixtures/mainnet/`.

use crate::model::Address;

/// Why an account could not be decoded.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
#[non_exhaustive]
pub enum DecodeError {
    /// The data ends before the layout does.
    #[error("{what} needs at least {needed} bytes, got {got}")]
    TooShort {
        /// Layout being decoded.
        what: &'static str,
        /// Bytes required.
        needed: usize,
        /// Bytes present.
        got: usize,
    },
    /// A field holds a value the layout does not allow.
    #[error("{what}: {reason}")]
    Invalid {
        /// Layout being decoded.
        what: &'static str,
        /// What is wrong.
        reason: &'static str,
    },
}

/// Cursor over account bytes. All reads are bounds-checked.
struct Reader<'a> {
    what: &'static str,
    data: &'a [u8],
    position: usize,
}

impl<'a> Reader<'a> {
    const fn new(what: &'static str, data: &'a [u8]) -> Self {
        Self { what, data, position: 0 }
    }

    fn take(&mut self, count: usize) -> Result<&'a [u8], DecodeError> {
        let end = self.position.saturating_add(count);
        let slice = self.data.get(self.position..end).ok_or(DecodeError::TooShort {
            what: self.what,
            needed: end,
            got: self.data.len(),
        })?;
        self.position = end;
        Ok(slice)
    }

    fn array<const N: usize>(&mut self) -> Result<[u8; N], DecodeError> {
        let what = self.what;
        self.take(N)?
            .try_into()
            .map_err(|_| DecodeError::Invalid { what, reason: "internal length mismatch" })
    }

    fn u8(&mut self) -> Result<u8, DecodeError> {
        Ok(u8::from_le_bytes(self.array()?))
    }

    fn u32(&mut self) -> Result<u32, DecodeError> {
        Ok(u32::from_le_bytes(self.array()?))
    }

    fn u64(&mut self) -> Result<u64, DecodeError> {
        Ok(u64::from_le_bytes(self.array()?))
    }

    fn address(&mut self) -> Result<Address, DecodeError> {
        Ok(Address::new(self.array()?))
    }

    /// `COption<Pubkey>` as written by the SPL Token programs: a `u32` tag, then 32 bytes.
    fn coption_address(&mut self) -> Result<Option<Address>, DecodeError> {
        let tag = self.u32()?;
        let address = self.address()?;
        match tag {
            0 => Ok(None),
            1 => Ok(Some(address)),
            _ => Err(DecodeError::Invalid { what: self.what, reason: "option tag is not 0 or 1" }),
        }
    }
}

const ZERO_ADDRESS: [u8; 32] = [0u8; 32];

/// `OptionalNonZeroPubkey` used by Token-2022 extensions: 32 bytes, all zero means none.
fn optional_non_zero(bytes: &[u8]) -> Option<Address> {
    let array: [u8; 32] = bytes.get(..32)?.try_into().ok()?;
    (array != ZERO_ADDRESS).then(|| Address::new(array))
}

// ---------------------------------------------------------------------------
// BPF Loader Upgradeable
// ---------------------------------------------------------------------------

/// Decodes an upgradeable program account and returns its `ProgramData` address.
///
/// Layout: `u32` tag 2, then the 32-byte programdata address.
///
/// # Errors
///
/// Returns [`DecodeError`] if the data is shorter than 36 bytes or the tag is not 2.
pub fn decode_program(data: &[u8]) -> Result<Address, DecodeError> {
    let mut r = Reader::new("upgradeable program account", data);
    if r.u32()? != 2 {
        return Err(DecodeError::Invalid {
            what: "upgradeable program account",
            reason: "state tag is not 2 (Program)",
        });
    }
    r.address()
}

/// Number of bytes of the `ProgramData` header (tag, slot, authority option, authority).
pub const PROGRAMDATA_HEADER_LEN: usize = 45;

/// Header of a `ProgramData` account.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProgramDataHeader {
    /// Slot of the last deployment.
    pub slot: u64,
    /// Upgrade authority. `None` means the program is immutable.
    pub upgrade_authority: Option<Address>,
}

/// Decodes the first 45 bytes of a `ProgramData` account.
///
/// Layout: `u32` tag 3, `u64` slot, `u8` option, 32 bytes (zero when the option is 0).
///
/// # Errors
///
/// Returns [`DecodeError`] if the header is short, the tag is not 3 or the option byte is not 0 or 1.
pub fn decode_programdata_header(data: &[u8]) -> Result<ProgramDataHeader, DecodeError> {
    let what = "programdata header";
    let mut r = Reader::new(what, data);
    if r.u32()? != 3 {
        return Err(DecodeError::Invalid { what, reason: "state tag is not 3 (ProgramData)" });
    }
    let slot = r.u64()?;
    let option = r.u8()?;
    let address = r.address()?;
    let upgrade_authority = match option {
        0 => None,
        1 => Some(address),
        _ => return Err(DecodeError::Invalid { what, reason: "authority option is not 0 or 1" }),
    };
    Ok(ProgramDataHeader { slot, upgrade_authority })
}

// ---------------------------------------------------------------------------
// SPL Token and Token-2022
// ---------------------------------------------------------------------------

/// Length of a classic SPL Token mint.
pub const MINT_LEN: usize = 82;
/// Length of an SPL Token multisig account.
pub const MULTISIG_LEN: usize = 355;
/// Length of the base SPL Token account layout.
pub const TOKEN_ACCOUNT_LEN: usize = 165;
/// Largest number of signers in an SPL Token multisig.
const MAX_SIGNERS: usize = 11;

/// An authority held through a Token-2022 mint extension.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ExtensionAuthority {
    /// Extension name as used by the RPC `jsonParsed` output, for example `transferFeeConfig`.
    pub extension: &'static str,
    /// Which authority inside the extension, for example `withdrawWithheldAuthority`.
    pub role: &'static str,
    /// The authority. `None` when the extension has it unset.
    pub authority: Option<Address>,
}

/// A decoded SPL Token or Token-2022 mint.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Mint {
    /// Mint authority. `None` means the supply is fixed.
    pub mint_authority: Option<Address>,
    /// Total supply in raw units.
    pub supply: u64,
    /// Decimals.
    pub decimals: u8,
    /// Freeze authority. `None` means accounts cannot be frozen.
    pub freeze_authority: Option<Address>,
    /// Authorities found in Token-2022 extensions, in the order they appear.
    pub extension_authorities: Vec<ExtensionAuthority>,
    /// Extension type numbers present whose layout Lodemap does not read.
    pub unrecognised_extensions: Vec<u16>,
}

/// Reads the authorities of one known Token-2022 mint extension.
///
/// Type numbers and layouts were checked against the recorded PYUSD mint.
fn extension_authorities(kind: u16, value: &[u8], out: &mut Vec<ExtensionAuthority>) -> bool {
    let first = |extension, role| ExtensionAuthority {
        extension,
        role,
        authority: optional_non_zero(value),
    };
    match kind {
        1 => {
            out.push(first("transferFeeConfig", "transferFeeConfigAuthority"));
            out.push(ExtensionAuthority {
                extension: "transferFeeConfig",
                role: "withdrawWithheldAuthority",
                authority: value.get(32..).and_then(optional_non_zero),
            });
        }
        3 => out.push(first("mintCloseAuthority", "closeAuthority")),
        4 => out.push(first("confidentialTransferMint", "authority")),
        12 => out.push(first("permanentDelegate", "delegate")),
        14 => out.push(first("transferHook", "authority")),
        16 => out.push(first("confidentialTransferFeeConfig", "authority")),
        18 => out.push(first("metadataPointer", "authority")),
        19 => out.push(first("tokenMetadata", "updateAuthority")),
        _ => return false,
    }
    true
}

/// Decodes a mint owned by the SPL Token or Token-2022 program.
///
/// Layout: `COption` mint authority, `u64` supply, `u8` decimals, `u8` initialised,
/// `COption` freeze authority (82 bytes). Token-2022 mints may continue with zero
/// padding to byte 165, an account type byte (1 for a mint) and TLV extensions.
///
/// # Errors
///
/// Returns [`DecodeError`] if the data is short, uninitialised or malformed.
pub fn decode_mint(data: &[u8]) -> Result<Mint, DecodeError> {
    let what = "token mint";
    let mut r = Reader::new(what, data);
    let mint_authority = r.coption_address()?;
    let supply = r.u64()?;
    let decimals = r.u8()?;
    if r.u8()? != 1 {
        return Err(DecodeError::Invalid { what, reason: "mint is not initialised" });
    }
    let freeze_authority = r.coption_address()?;
    let mut mint = Mint {
        mint_authority,
        supply,
        decimals,
        freeze_authority,
        extension_authorities: Vec::new(),
        unrecognised_extensions: Vec::new(),
    };
    if data.len() == MINT_LEN {
        return Ok(mint);
    }
    // Token-2022 mint with extensions: padding up to the account type byte.
    let account_type = data.get(TOKEN_ACCOUNT_LEN).copied().ok_or(DecodeError::TooShort {
        what,
        needed: TOKEN_ACCOUNT_LEN.saturating_add(1),
        got: data.len(),
    })?;
    if account_type != 1 {
        return Err(DecodeError::Invalid { what, reason: "account type byte is not 1 (Mint)" });
    }
    let mut tlv = Reader::new(what, data.get(TOKEN_ACCOUNT_LEN.saturating_add(1)..).unwrap_or(&[]));
    while tlv.data.len().saturating_sub(tlv.position) >= 4 {
        let kind = u16::from_le_bytes(tlv.array()?);
        let length = usize::from(u16::from_le_bytes(tlv.array()?));
        if kind == 0 {
            break; // uninitialised padding
        }
        let value = tlv.take(length)?;
        if !extension_authorities(kind, value, &mut mint.extension_authorities) {
            mint.unrecognised_extensions.push(kind);
        }
    }
    Ok(mint)
}

/// A decoded SPL Token multisig.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Multisig {
    /// Signatures required.
    pub threshold: u8,
    /// Signers, `n` of them.
    pub signers: Vec<Address>,
}

/// Decodes an SPL Token multisig account (355 bytes).
///
/// Layout: `u8` m, `u8` n, `u8` initialised, then 11 slots of 32 bytes.
///
/// # Errors
///
/// Returns [`DecodeError`] unless the account is initialised, exactly 355 bytes and `1 <= m <= n <= 11`.
pub fn decode_multisig(data: &[u8]) -> Result<Multisig, DecodeError> {
    let what = "token multisig";
    if data.len() != MULTISIG_LEN {
        return Err(DecodeError::Invalid { what, reason: "length is not 355 bytes" });
    }
    let mut r = Reader::new(what, data);
    let threshold = r.u8()?;
    let count = usize::from(r.u8()?);
    if r.u8()? != 1 {
        return Err(DecodeError::Invalid { what, reason: "multisig is not initialised" });
    }
    if threshold == 0 || usize::from(threshold) > count || count > MAX_SIGNERS {
        return Err(DecodeError::Invalid {
            what,
            reason: "threshold and signer count are inconsistent",
        });
    }
    let mut signers = Vec::with_capacity(count);
    for _ in 0..count {
        signers.push(r.address()?);
    }
    Ok(Multisig { threshold, signers })
}

/// Fields of a token account that Lodemap reads.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TokenBalance {
    /// Mint of the token.
    pub mint: Address,
    /// Owner of the token account.
    pub owner: Address,
    /// Amount in raw units.
    pub amount: u64,
}

/// Decodes the base 165-byte layout shared by Token and Token-2022 accounts.
///
/// Layout: mint, owner, `u64` amount, `COption` delegate (36 bytes), `u8` state, and more.
///
/// # Errors
///
/// Returns [`DecodeError`] if the data is short or the account is uninitialised.
pub fn decode_token_account(data: &[u8]) -> Result<TokenBalance, DecodeError> {
    let what = "token account";
    let mut r = Reader::new(what, data);
    let mint = r.address()?;
    let owner = r.address()?;
    let amount = r.u64()?;
    r.take(36)?; // delegate COption
    if r.u8()? == 0 {
        return Err(DecodeError::Invalid { what, reason: "token account is not initialised" });
    }
    if data.len() < TOKEN_ACCOUNT_LEN {
        return Err(DecodeError::TooShort { what, needed: TOKEN_ACCOUNT_LEN, got: data.len() });
    }
    Ok(TokenBalance { mint, owner, amount })
}

// ---------------------------------------------------------------------------
// Stake
// ---------------------------------------------------------------------------

/// Length of a stake account.
pub const STAKE_LEN: usize = 200;

/// Authorities of a stake account.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StakeAuthorities {
    /// Can delegate and deactivate the stake.
    pub staker: Address,
    /// Can withdraw the stake.
    pub withdrawer: Address,
    /// True if the account is delegated (state 2), false if only initialised (state 1).
    pub delegated: bool,
}

/// Decodes the authorities of a stake account.
///
/// Layout: `u32` state (1 initialised, 2 stake), `u64` rent reserve, staker, withdrawer, lockup.
///
/// # Errors
///
/// Returns [`DecodeError`] if the account is short or its state holds no authorities
/// (uninitialised or rewards pool).
pub fn decode_stake(data: &[u8]) -> Result<StakeAuthorities, DecodeError> {
    let what = "stake account";
    let mut r = Reader::new(what, data);
    let state = r.u32()?;
    let delegated = match state {
        1 => false,
        2 => true,
        0 | 3 => {
            return Err(DecodeError::Invalid {
                what,
                reason: "state is uninitialised or rewards pool and has no authorities",
            });
        }
        _ => return Err(DecodeError::Invalid { what, reason: "unknown state tag" }),
    };
    r.u64()?; // rent-exempt reserve
    Ok(StakeAuthorities { staker: r.address()?, withdrawer: r.address()?, delegated })
}
