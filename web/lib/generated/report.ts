/* eslint-disable */
// Generated from docs/schema/report.schema.json. Do not edit.
// Regenerate with `pnpm gen:types`.

/**
 * Solana address: 32 bytes in base58
 */
export type Address = string
/**
 * lamports as a decimal string (unsigned 64-bit)
 */
export type Lamports = string
/**
 * A Solana slot number. Serialised as a JSON number (slots stay far below 2^53).
 */
export type Slot = number

/**
 * A complete scan result.
 */
export interface Report {
/**
 * Findings, one per authority.
 */
findings: Finding[]
/**
 * Version of the scoring formula.
 */
formula_version: string
/**
 * Stated limits of this report.
 */
limitations: string[]
/**
 * Ordered migration plan.
 */
plan: PlanStep[]
/**
 * Version of this schema.
 */
schema_version: string
/**
 * Where the program may rely on Ed25519 signature checks. Not scored. Empty when the
 * check was not run or the target is not a program.
 */
signature_dependencies: SignatureDependency[]
/**
 * A Solana slot number. Serialised as a JSON number (slots stay far below 2^53).
 */
slot: number
target: Target
/**
 * Version of the tool that produced the report.
 */
tool_version: string
}
/**
 * One authority with its value, basis and score.
 */
export interface Finding {
authority: Authority
/**
 * Observed or heuristic.
 */
basis: ("observed" | "heuristic")
factors: ScoreFactors
/**
 * Stable identifier, such as `LODE-UPG-001`.
 */
id: string
/**
 * Risk score in basis points.
 */
score: number
/**
 * Value the authority can reach, if known.
 */
value?: (ValueExposure | null)
}
/**
 * The authority this finding is about.
 */
export interface Authority {
/**
 * How it is controlled.
 */
control: ({
class: "direct-key"
} | {
class: "spl-multisig"
/**
 * Signers.
 */
members: MultisigMember[]
/**
 * Signatures required.
 */
threshold: number
} | {
class: "pda"
/**
 * True when the controlling program is not identified.
 */
unresolved: boolean
} | {
class: "program"
} | {
class: "immutable"
} | {
class: "unknown"
/**
 * Why the account could not be classified.
 */
reason: string
})
/**
 * Evidence. Every authority has at least one entry in a real report.
 */
evidence: Evidence[]
/**
 * Authority address. Absent when the authority is immutable.
 */
key?: (Address | null)
/**
 * What the authority can do.
 */
role: ("upgrade-authority" | "mint-authority" | "freeze-authority" | "staker" | "withdrawer" | "token-owner" | "extension-authority" | "wallet-key" | "multisig-signer")
}
/**
 * A signer of a multisig and how that signer is itself classified.
 */
export interface MultisigMember {
/**
 * Classification of the signer.
 */
class: ("direct-key" | "spl-multisig" | "pda" | "program" | "immutable" | "unknown")
/**
 * Signer address.
 */
key: string
}
/**
 * One piece of on-chain evidence for a finding.
 */
export interface Evidence {
/**
 * Account that was read.
 */
account: string
/**
 * What this evidence shows.
 */
note: string
/**
 * JSON-RPC method used, such as `getAccountInfo`.
 */
rpc_method: string
/**
 * Slot of the response.
 */
slot: number
}
/**
 * The factors that produce `score`.
 */
export interface ScoreFactors {
/**
 * How directly one Ed25519 key controls the authority.
 */
control_factor: number
/**
 * Weight of the authority role.
 */
role_weight: number
/**
 * Factor from the value the authority can reach.
 */
value_factor: number
/**
 * Where the value factor came from.
 */
value_input: ("not-applicable" | "measured" | "unavailable")
}
/**
 * Value an authority can reach, in raw units. No price is ever assumed.
 */
export interface ValueExposure {
/**
 * SOL balance, if read.
 */
lamports?: (Lamports | null)
/**
 * Token holdings, if read.
 */
tokens: TokenAmount[]
}
/**
 * Token holding of one mint.
 */
export interface TokenAmount {
/**
 * Decimals of the mint. `None` when the mint was not read; the amount is then raw units only.
 */
decimals?: (number | null)
/**
 * Solana address: 32 bytes in base58
 */
mint: string
/**
 * Amount in the mint's smallest unit.
 */
raw_amount: string
}
/**
 * One ordered migration action.
 */
export interface PlanStep {
/**
 * What to do.
 */
action: string
/**
 * Finding this step addresses.
 */
finding_id: string
/**
 * Position in the plan, starting at 1.
 */
order: number
/**
 * Why, with a reference to the evidence.
 */
rationale: string
}
/**
 * One signature-dependency result.
 */
export interface SignatureDependency {
/**
 * Observed or heuristic.
 */
basis: ("observed" | "heuristic")
/**
 * Bytes of the program binary that were read. Present for `binary-reference`.
 */
bytes_examined?: (number | null)
/**
 * RPC calls behind the result.
 */
evidence: Evidence[]
/**
 * Stable identifier, such as `LODE-DEP-001`.
 */
id: string
/**
 * What the result describes.
 */
kind: ("ed25519-precompile-use" | "binary-reference")
/**
 * Pattern matches. Present for `binary-reference`; empty when nothing matched.
 */
references: BinaryReference[]
/**
 * Sample details. Present for `ed25519-precompile-use`.
 */
sample?: (SignatureSample | null)
/**
 * What was found and what it does not show.
 */
summary: string
}
/**
 * How many times one pattern appears in the binary.
 */
export interface BinaryReference {
/**
 * Number of matches. At least 1.
 */
matches: number
/**
 * The pattern.
 */
pattern: ("ed25519-program-id" | "instructions-sysvar-id" | "curve-syscall-name" | "ed25519-text" | "curve25519-text")
}
/**
 * What was sampled for an observed precompile result.
 */
export interface SignatureSample {
/**
 * Successful transactions that were read and checked.
 */
examined: number
/**
 * Examined transactions that contain an Ed25519 precompile instruction.
 */
matching: number
/**
 * Up to five signatures of matching transactions, newest first.
 */
matching_signatures: string[]
/**
 * Slot of the newest examined transaction.
 */
newest_slot?: (Slot | null)
/**
 * Slot of the oldest examined transaction.
 */
oldest_slot?: (Slot | null)
/**
 * Most recent signatures asked for.
 */
requested: number
}
/**
 * What was scanned.
 */
export interface Target {
/**
 * Solana address: 32 bytes in base58
 */
address: string
/**
 * Cluster scanned.
 */
cluster: ("mainnet-beta" | "devnet" | "custom")
/**
 * Kind of account found at the address.
 */
kind: ("system-wallet" | "upgradeable-program" | "token-mint" | "stake-account" | "multisig" | "unknown")
}
