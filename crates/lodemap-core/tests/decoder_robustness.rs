//! Decoders must never panic on hostile input, and must reject truncated real accounts.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::indexing_slicing)]

use base64::Engine as _;
use lodemap_core::scan::{
    decode_mint, decode_multisig, decode_program, decode_programdata_header, decode_stake,
    decode_token_account,
};
use proptest::prelude::*;

const FIXTURES: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/mainnet");

fn recorded(dir: &str, file: &str) -> Vec<u8> {
    let text = std::fs::read_to_string(format!("{FIXTURES}/{dir}/{file}")).unwrap();
    let doc: serde_json::Value = serde_json::from_str(&text).unwrap();
    let data = doc["response"]["result"]["value"]["data"][0].as_str().unwrap();
    base64::engine::general_purpose::STANDARD.decode(data).unwrap()
}

fn run_all(bytes: &[u8]) {
    let _ = decode_program(bytes);
    let _ = decode_programdata_header(bytes);
    let _ = decode_mint(bytes);
    let _ = decode_multisig(bytes);
    let _ = decode_stake(bytes);
    let _ = decode_token_account(bytes);
}

proptest! {
    #[test]
    fn decoders_never_panic_on_random_bytes(bytes in proptest::collection::vec(any::<u8>(), 0..1200)) {
        run_all(&bytes);
    }

    #[test]
    fn decoders_never_panic_on_mutated_real_accounts(
        which in 0usize..4,
        position in 0usize..900,
        value in any::<u8>(),
    ) {
        let files = [
            ("2026-12-12", "pyusd_token2022_mint_base64.json"),
            ("2026-12-12", "usdc_mint_authority_base64.json"),
            ("2026-12-12", "usdc_mint_base64.json"),
            ("2026-12-13", "stake_account_base64.json"),
        ];
        let (dir, file) = files[which];
        let mut bytes = recorded(dir, file);
        if let Some(byte) = bytes.get_mut(position) {
            *byte = value;
        }
        run_all(&bytes);
    }
}

#[test]
fn every_truncation_of_real_accounts_is_handled() {
    for (dir, file) in [
        ("2026-12-12", "pyusd_token2022_mint_base64.json"),
        ("2026-12-12", "usdc_mint_authority_base64.json"),
        ("2026-12-12", "usdc_mint_base64.json"),
        ("2026-12-12", "jupiter_program_base64.json"),
        ("2026-12-12", "jupiter_programdata_header_base64.json"),
        ("2026-12-13", "stake_account_base64.json"),
    ] {
        let full = recorded(dir, file);
        for length in 0..full.len() {
            run_all(&full[..length]);
        }
    }
}

#[test]
fn truncated_real_layouts_are_rejected_not_accepted() {
    let mint = recorded("2026-12-12", "usdc_mint_base64.json");
    assert!(decode_mint(&mint).is_ok());
    assert!(decode_mint(&mint[..81]).is_err());
    let multisig = recorded("2026-12-12", "usdc_mint_authority_base64.json");
    assert!(decode_multisig(&multisig).is_ok());
    assert!(decode_multisig(&multisig[..354]).is_err());
    let stake = recorded("2026-12-13", "stake_account_base64.json");
    assert!(decode_stake(&stake).is_ok());
    assert!(decode_stake(&stake[..75]).is_err());
    let header = recorded("2026-12-12", "jupiter_programdata_header_base64.json");
    assert!(decode_programdata_header(&header).is_ok());
    assert!(decode_programdata_header(&header[..44]).is_err());
    let program = recorded("2026-12-12", "jupiter_program_base64.json");
    assert!(decode_program(&program).is_ok());
    assert!(decode_program(&program[..35]).is_err());
}

#[test]
fn mint_with_a_cut_off_extension_is_rejected() {
    let pyusd = recorded("2026-12-12", "pyusd_token2022_mint_base64.json");
    assert!(decode_mint(&pyusd).is_ok());
    // Cutting inside a TLV value must fail rather than return partial authorities.
    assert!(decode_mint(&pyusd[..200]).is_err());
}

#[test]
fn immutable_program_header_has_no_authority() {
    // A header whose authority option is 0 means the program cannot be upgraded.
    let mut header = vec![0u8; 45];
    header[0] = 3;
    assert_eq!(decode_programdata_header(&header).unwrap().upgrade_authority, None);
    header[12] = 2; // option byte must be 0 or 1
    assert!(decode_programdata_header(&header).is_err());
}
