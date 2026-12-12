//! Command-line interface for Lodemap.
//!
//! Placeholder created in Phase 0. Commands arrive in Phases 1 to 5.

// The CLI is the only crate allowed to write to standard output.
#![allow(clippy::print_stdout)]

fn main() {
    println!("lodemap {}", lodemap_core::version());
}
