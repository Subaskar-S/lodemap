//! Cluster selection shared by the commands that read from a live endpoint.
use clap::ValueEnum;
use lodemap_core::model::Cluster;

/// Clusters with a built-in public endpoint.
#[derive(Debug, Clone, Copy, ValueEnum)]
pub enum ClusterArg {
    /// Solana mainnet-beta.
    MainnetBeta,
    /// Solana devnet.
    Devnet,
}

impl ClusterArg {
    pub const fn cluster(self) -> Cluster {
        match self {
            Self::MainnetBeta => Cluster::MainnetBeta,
            Self::Devnet => Cluster::Devnet,
        }
    }

    pub const fn public_url(self) -> &'static str {
        match self {
            Self::MainnetBeta => "https://api.mainnet-beta.solana.com",
            Self::Devnet => "https://api.devnet.solana.com",
        }
    }

    pub const fn public_host(self) -> &'static str {
        match self {
            Self::MainnetBeta => "api.mainnet-beta.solana.com",
            Self::Devnet => "api.devnet.solana.com",
        }
    }
}
