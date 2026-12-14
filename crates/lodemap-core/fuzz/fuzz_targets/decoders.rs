#![no_main]
//! Feeds arbitrary bytes to every account decoder. A panic or hang is a bug.

use libfuzzer_sys::fuzz_target;
use lodemap_core::scan::{
    decode_mint, decode_multisig, decode_program, decode_programdata_header, decode_stake,
    decode_token_account,
};

fuzz_target!(|data: &[u8]| {
    let _ = decode_program(data);
    let _ = decode_programdata_header(data);
    let _ = decode_mint(data);
    let _ = decode_multisig(data);
    let _ = decode_stake(data);
    let _ = decode_token_account(data);
});
