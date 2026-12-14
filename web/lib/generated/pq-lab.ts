/* eslint-disable */
// Generated from docs/schema/pq-lab.schema.json. Do not edit.
// Regenerate with `pnpm gen:types`.

/**
 * Modelling assumption for carrying a post-quantum signature (ADR 0004).
 */
export type FitModel = ("signature-only" | "signature-and-key-replace-address" | "signature-and-key-in-addition")

/**
 * Everything the PQ lab page shows.
 */
export interface LabData {
/**
 * Timings, present only when they were requested.
 */
bench?: (BenchReport | null)
/**
 * Fit tables for the built-in illustrative templates.
 */
fits: FitTable[]
/**
 * Version of this document format.
 */
schema_version: string
/**
 * Measured sizes, one row per scheme.
 */
sizes: SizeRow[]
/**
 * Version of the tool that produced it.
 */
tool_version: string
}
/**
 * Timings with the context needed to read them.
 */
export interface BenchReport {
/**
 * Build profile of the timed binary.
 */
build: ("debug" | "release")
/**
 * Runs behind each timing.
 */
iterations: number
/**
 * Libraries timed.
 */
libraries: LibraryVersion[]
/**
 * Operating system, architecture, cores and CPU model of the machine.
 */
machine: string
/**
 * One row per scheme.
 */
rows: BenchRow[]
}
/**
 * A library that was timed, with its version.
 */
export interface LibraryVersion {
/**
 * Crate name.
 */
name: string
/**
 * Crate version.
 */
version: string
}
/**
 * Timings of one scheme.
 */
export interface BenchRow {
keygen: TimingSummary
/**
 * Scheme timed.
 */
scheme: ("ed25519" | "ml-dsa44" | "slh-dsa-sha2-128s" | "falcon512")
sign: TimingSummary1
verify: TimingSummary2
}
/**
 * Key generation.
 */
export interface TimingSummary {
/**
 * Slowest run.
 */
max_ns: number
/**
 * Median run.
 */
median_ns: number
/**
 * Fastest run.
 */
min_ns: number
}
/**
 * Signing.
 */
export interface TimingSummary1 {
/**
 * Slowest run.
 */
max_ns: number
/**
 * Median run.
 */
median_ns: number
/**
 * Fastest run.
 */
min_ns: number
}
/**
 * Verification.
 */
export interface TimingSummary2 {
/**
 * Slowest run.
 */
max_ns: number
/**
 * Median run.
 */
median_ns: number
/**
 * Fastest run.
 */
min_ns: number
}
/**
 * Fit results for one template.
 */
export interface FitTable {
/**
 * Modelling statement that must accompany any display of the rows.
 */
notice: string
/**
 * Baseline first, then each PQ scheme under models A, B and C.
 */
rows: FitRow[]
template: Template
}
/**
 * Result for one scheme under one model.
 */
export interface FitRow {
legacy: FormatFit
/**
 * Model. `None` for the Ed25519 baseline, which is the real format.
 */
model?: (FitModel | null)
/**
 * Public key length used, in bytes.
 */
public_key_len: number
/**
 * Scheme.
 */
scheme: ("ed25519" | "ml-dsa44" | "slh-dsa-sha2-128s" | "falcon512")
/**
 * Signature length used, in bytes.
 */
signature_len: number
v0: FormatFit1
v1: FormatFit2
}
/**
 * Legacy format.
 */
export interface FormatFit {
/**
 * True when the size is within the limit and no protocol constraint is violated.
 */
fits: boolean
/**
 * `limit - size`. Negative when over the limit.
 */
headroom: number
/**
 * Limit of the format in bytes.
 */
limit: number
/**
 * Serialized size in bytes.
 */
size: number
/**
 * Protocol constraint the template violates in this format, if any.
 */
violation?: (string | null)
}
/**
 * Version 0 format.
 */
export interface FormatFit1 {
/**
 * True when the size is within the limit and no protocol constraint is violated.
 */
fits: boolean
/**
 * `limit - size`. Negative when over the limit.
 */
headroom: number
/**
 * Limit of the format in bytes.
 */
limit: number
/**
 * Serialized size in bytes.
 */
size: number
/**
 * Protocol constraint the template violates in this format, if any.
 */
violation?: (string | null)
}
/**
 * Version 1 format (SIMD-0385).
 */
export interface FormatFit2 {
/**
 * True when the size is within the limit and no protocol constraint is violated.
 */
fits: boolean
/**
 * `limit - size`. Negative when over the limit.
 */
headroom: number
/**
 * Limit of the format in bytes.
 */
limit: number
/**
 * Serialized size in bytes.
 */
size: number
/**
 * Protocol constraint the template violates in this format, if any.
 */
violation?: (string | null)
}
/**
 * Template analysed.
 */
export interface Template {
/**
 * Static addresses in the message, including signers and programs.
 */
addresses: number
/**
 * v1 configuration bits set in the mask (4 bytes each). Ignored by legacy and v0.
 */
config_bits?: number
/**
 * Instructions in order.
 */
instructions: InstructionTemplate[]
/**
 * v0 address table lookups. Ignored by legacy and v1.
 */
lookups?: LookupTemplate[]
/**
 * Short name shown in output.
 */
name: string
/**
 * Required signatures (one per signing address).
 */
signers: number
}
/**
 * One instruction of a template.
 */
export interface InstructionTemplate {
/**
 * Number of account indexes the instruction lists.
 */
accounts: number
/**
 * Length of the instruction data in bytes.
 */
data_bytes: number
}
/**
 * One v0 address table lookup of a template.
 */
export interface LookupTemplate {
/**
 * Read-only indexes loaded from the table.
 */
readonly: number
/**
 * Writable indexes loaded from the table.
 */
writable: number
}
/**
 * Sizes of one scheme: measured from a real key and signature, next to the standard's values.
 */
export interface SizeRow {
/**
 * Public key length fixed by the standard, in bytes.
 */
expected_public_key_len: number
/**
 * Signature length fixed by the standard, in bytes. For Falcon-512 this is the padded maximum.
 */
expected_signature_len: number
/**
 * True when both measured lengths equal the standard's lengths.
 */
matches_standard: boolean
/**
 * Display name.
 */
name: string
/**
 * Public key length measured from a real key, in bytes.
 */
public_key_len: number
/**
 * Scheme.
 */
scheme: ("ed25519" | "ml-dsa44" | "slh-dsa-sha2-128s" | "falcon512")
/**
 * Signature length measured from a real signature, in bytes.
 */
signature_len: number
/**
 * Defining document.
 */
standard: string
/**
 * Whether the standard is final.
 */
status: ("final" | "draft")
}
