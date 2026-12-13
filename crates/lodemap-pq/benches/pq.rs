//! Criterion benchmarks for keygen, sign and verify. Not run in CI.
//!
//! Run `cargo bench -p lodemap-pq` and record the machine and library versions
//! printed by `lodemap pq bench` next to any result.
#![allow(missing_docs)]

use criterion::{Criterion, criterion_group, criterion_main};
use lodemap_pq::{Keypair, Scheme, verify};
use std::hint::black_box;

const MESSAGE: &[u8] = b"lodemap benchmark message";

fn pq(c: &mut Criterion) {
    for scheme in Scheme::ALL {
        let name = scheme.info().name;
        let mut group = c.benchmark_group(name);
        group.sample_size(10);
        group.bench_function("keygen", |b| {
            b.iter(|| Keypair::generate(black_box(scheme)).map(|k| k.public_key().len()));
        });
        if let Ok(mut pair) = Keypair::generate(scheme) {
            let public_key = pair.public_key();
            if let Ok(signature) = pair.sign(MESSAGE) {
                group.bench_function("sign", |b| b.iter(|| pair.sign(black_box(MESSAGE))));
                group.bench_function("verify", |b| {
                    b.iter(|| verify(scheme, &public_key, black_box(MESSAGE), &signature));
                });
            }
        }
        group.finish();
    }
}

criterion_group!(benches, pq);
criterion_main!(benches);
