const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const ADDRESS_BYTES = 32;

export type AddressCheck =
  { readonly ok: true; readonly address: string } | { readonly ok: false; readonly reason: string };

/** Decodes a base58 string to bytes. Returns `null` when a character is outside the alphabet. */
export function decodeBase58(input: string): Uint8Array | null {
  let value = 0n;
  for (const char of input) {
    const digit = ALPHABET.indexOf(char);
    if (digit < 0) return null;
    value = value * 58n + BigInt(digit);
  }
  const bytes: number[] = [];
  while (value > 0n) {
    bytes.unshift(Number(value % 256n));
    value /= 256n;
  }
  let leadingZeros = 0;
  for (const char of input) {
    if (char !== '1') break;
    leadingZeros += 1;
  }
  return Uint8Array.from([...new Array<number>(leadingZeros).fill(0), ...bytes]);
}

/** Checks that text is a Solana address: base58 that decodes to exactly 32 bytes. */
export function checkAddress(raw: string): AddressCheck {
  const text = raw.trim();
  if (text === '') return { ok: false, reason: 'Enter a Solana address.' };
  let badChar: string | undefined;
  for (const char of text) {
    if (!ALPHABET.includes(char)) {
      badChar = char;
      break;
    }
  }
  if (badChar !== undefined) {
    return {
      ok: false,
      reason: `"${badChar}" is not a base58 character. Check for a typo or a copy error.`,
    };
  }
  const bytes = decodeBase58(text);
  if (bytes?.length !== ADDRESS_BYTES) {
    return {
      ok: false,
      reason: `An address decodes to ${String(ADDRESS_BYTES)} bytes. This one decodes to ${String(bytes?.length ?? 0)}.`,
    };
  }
  return { ok: true, address: text };
}

/** Shortens an address for tight spaces, for example `EPjF…Dt1v`. The full value stays in the DOM title. */
export function shortAddress(address: string): string {
  return address.length <= 12 ? address : `${address.slice(0, 4)}…${address.slice(-4)}`;
}
