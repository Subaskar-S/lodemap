//! Recording a scan and replaying it must give the same result.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::indexing_slicing)]

use lodemap_core::model::Cluster;
use lodemap_core::rpc::{FixtureTransport, RecordMeta, RecordingTransport, Rpc};
use lodemap_core::scan::scan;

const FIXTURES: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../fixtures/mainnet");

fn meta() -> RecordMeta {
    RecordMeta {
        cluster: "mainnet-beta".to_owned(),
        recorded_at_utc: "2026-12-13T00:00:00Z".to_owned(),
        recorder: "test".to_owned(),
        rpc_endpoint_class: "fixture replay".to_owned(),
    }
}

fn source() -> FixtureTransport {
    FixtureTransport::from_dirs(&[
        format!("{FIXTURES}/2026-12-12"),
        format!("{FIXTURES}/2026-12-13"),
    ])
    .unwrap()
}

#[tokio::test]
async fn recorded_scan_replays_to_an_identical_result() {
    let address = "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo".parse().unwrap();
    let original = scan(&Rpc::new(source()), &address, Cluster::MainnetBeta).await.unwrap();

    let transport = RecordingTransport::new(source());
    let recorded = scan(&Rpc::new(&transport), &address, Cluster::MainnetBeta).await.unwrap();
    assert_eq!(original, recorded);
    // the mint, its multisig mint authority and the shared extension key
    assert_eq!(transport.len(), 3);
    let dir = tempfile::tempdir().unwrap();
    let paths = transport.write_to(dir.path(), &meta()).unwrap();
    assert_eq!(paths.len(), 3);
    assert!(
        paths[0].file_name().unwrap().to_str().unwrap().starts_with("001_getAccountInfo_2b1kV6Dk")
    );

    let replay = Rpc::new(FixtureTransport::from_dirs(&[dir.path()]).unwrap());
    assert_eq!(original, scan(&replay, &address, Cluster::MainnetBeta).await.unwrap());
}

#[tokio::test]
async fn writing_never_overwrites_existing_files() {
    let transport = RecordingTransport::new(source());
    let rpc = Rpc::new(&transport);
    let address = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v".parse().unwrap();
    scan(&rpc, &address, Cluster::MainnetBeta).await.unwrap();
    let dir = tempfile::tempdir().unwrap();
    transport.write_to(dir.path(), &meta()).unwrap();
    assert!(transport.write_to(dir.path(), &meta()).is_err());
}
