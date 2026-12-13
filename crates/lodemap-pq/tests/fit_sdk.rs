//! Cross-checks the fit analyzer against the Solana SDK serializer.
//!
//! Legacy and v0 sizes must equal the bincode length of an SDK transaction with the
//! same shape. v1 has no SDK type, so it is checked against hand-computed values
//! taken from the SIMD-0385 layout.
#![allow(
    clippy::unwrap_used,
    clippy::expect_used,
    clippy::indexing_slicing,
    clippy::arithmetic_side_effects
)]

use lodemap_pq::{InstructionTemplate, LookupTemplate, Template, analyze, examples};
use solana_hash::Hash;
use solana_message::compiled_instruction::CompiledInstruction;
use solana_message::v0::{self, MessageAddressTableLookup};
use solana_message::{Message, MessageHeader, VersionedMessage};
use solana_pubkey::Pubkey;
use solana_signature::Signature;
use solana_transaction::Transaction;
use solana_transaction::versioned::VersionedTransaction;

fn keys(template: &Template) -> Vec<Pubkey> {
    (0..template.addresses)
        .map(|i| {
            let mut bytes = [0u8; 32];
            bytes[..2].copy_from_slice(&i.to_le_bytes());
            Pubkey::new_from_array(bytes)
        })
        .collect()
}

fn header(template: &Template) -> MessageHeader {
    MessageHeader {
        num_required_signatures: template.signers,
        num_readonly_signed_accounts: 0,
        num_readonly_unsigned_accounts: 0,
    }
}

fn compiled(template: &Template) -> Vec<CompiledInstruction> {
    let last = u8::try_from(template.addresses.saturating_sub(1)).unwrap_or(u8::MAX);
    template
        .instructions
        .iter()
        .map(|i| CompiledInstruction {
            program_id_index: last,
            accounts: (0..i.accounts).map(|n| n.checked_rem(last.max(1)).unwrap_or(0)).collect(),
            data: vec![7u8; usize::from(i.data_bytes)],
        })
        .collect()
}

fn sdk_legacy(template: &Template) -> u64 {
    let message = Message {
        header: header(template),
        account_keys: keys(template),
        recent_blockhash: Hash::default(),
        instructions: compiled(template),
    };
    let tx = Transaction {
        signatures: vec![Signature::default(); usize::from(template.signers)],
        message,
    };
    u64::try_from(wincode::serialize(&tx).unwrap().len()).unwrap()
}

fn sdk_v0(template: &Template) -> u64 {
    let message = v0::Message {
        header: header(template),
        account_keys: keys(template),
        recent_blockhash: Hash::default(),
        instructions: compiled(template),
        address_table_lookups: template
            .lookups
            .iter()
            .map(|l| MessageAddressTableLookup {
                account_key: Pubkey::new_from_array([9u8; 32]),
                writable_indexes: vec![1u8; usize::from(l.writable)],
                readonly_indexes: vec![2u8; usize::from(l.readonly)],
            })
            .collect(),
    };
    let tx = VersionedTransaction {
        signatures: vec![Signature::default(); usize::from(template.signers)],
        message: VersionedMessage::V0(message),
    };
    u64::try_from(wincode::serialize(&tx).unwrap().len()).unwrap()
}

fn edge_templates() -> Vec<Template> {
    let ix = |accounts, data_bytes| InstructionTemplate { accounts, data_bytes };
    let t = |name: &str, signers, addresses, instructions, lookups| Template {
        name: name.to_owned(),
        signers,
        addresses,
        instructions,
        lookups,
        config_bits: 0,
    };
    vec![
        t("data-over-127", 1, 5, vec![ix(2, 128)], vec![]),
        t("data-1000", 1, 5, vec![ix(2, 1000)], vec![]),
        t("accounts-over-127", 1, 200, vec![ix(200, 10)], vec![]),
        t("many-addresses", 2, 130, vec![ix(3, 10), ix(4, 20)], vec![]),
        t(
            "with-lookups",
            1,
            6,
            vec![ix(3, 30)],
            vec![
                LookupTemplate { writable: 2, readonly: 3 },
                LookupTemplate { writable: 0, readonly: 130 },
            ],
        ),
        t("many-instructions", 1, 8, vec![ix(2, 1); 130], vec![]),
        t("twelve-signers", 12, 20, vec![ix(5, 64)], vec![]),
    ]
}

#[test]
fn legacy_and_v0_sizes_match_sdk_serialization() {
    for template in examples().into_iter().chain(edge_templates()) {
        let (legacy, v0, _) = template.ed25519_sizes().unwrap();
        assert_eq!(legacy, sdk_legacy(&template), "{} legacy", template.name);
        assert_eq!(v0, sdk_v0(&template), "{} v0", template.name);
    }
}

#[test]
fn baseline_row_equals_ed25519_sizes() {
    for template in examples().into_iter().chain(edge_templates()) {
        let (legacy, v0, v1) = template.ed25519_sizes().unwrap();
        let table = analyze(&template).unwrap();
        let base = table.rows.first().unwrap();
        assert!(base.model.is_none());
        assert_eq!((base.legacy.size, base.v0.size, base.v1.size), (legacy, v0, v1));
    }
}

/// SOL transfer: 1 signature, 3 addresses, one instruction of 2 accounts and 12 data bytes.
/// Legacy: 1 + 64 + (3 + 1 + 96 + 32 + 1 + (1 + 1 + 2 + 1 + 12)) = 215 bytes.
/// v1: 42 + 96 + (4 + 2 + 12) + 64 = 220 bytes.
#[test]
fn sol_transfer_matches_hand_computed_sizes() {
    let template = examples().into_iter().find(|t| t.name == "sol-transfer").unwrap();
    assert_eq!(template.ed25519_sizes().unwrap(), (215, 217, 220));
}
