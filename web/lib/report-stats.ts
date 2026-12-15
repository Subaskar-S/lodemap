import type { Finding, Report } from '@/lib/generated/report';

export interface KeyStats {
  /** Distinct addresses that are single Ed25519 keys, by the curve check, among authorities and multisig signers. */
  readonly ed25519Keys: number;
  /** Authorities that single keys or multisig signers back. A count of findings, not of keys. */
  readonly authoritiesWithKeys: number;
  /** Authorities controlled through a program-derived address, where no private key exists. */
  readonly programDerived: number;
}

/**
 * Counts the distinct Ed25519 keys behind a report. A key counts when the scan classified it as a
 * direct key: an authority that is a single key, or a signer of a multisig that is a single key.
 * Program-derived addresses have no private key and are counted apart. The result is as strong as
 * the curve check the report states in its limitations.
 */
export function keyStats(report: Pick<Report, 'findings'>): KeyStats {
  const keys = new Set<string>();
  let authoritiesWithKeys = 0;
  let programDerived = 0;
  for (const { authority } of report.findings) {
    const { control } = authority;
    if (control.class === 'direct-key' && authority.key) {
      keys.add(authority.key);
      authoritiesWithKeys += 1;
    } else if (control.class === 'spl-multisig') {
      for (const member of control.members) {
        if (member.class === 'direct-key') keys.add(member.key);
      }
      authoritiesWithKeys += 1;
    } else if (control.class === 'pda') {
      programDerived += 1;
    }
  }
  return { ed25519Keys: keys.size, authoritiesWithKeys, programDerived };
}

/**
 * True when the report has findings and every authority is revoked (control class `immutable`).
 * No key controls such a target, so there is nothing to migrate.
 */
export function allAuthoritiesRevoked(report: {
  readonly findings: Report['findings'] | readonly Finding[];
}): boolean {
  return (
    report.findings.length > 0 &&
    report.findings.every(({ authority }) => authority.control.class === 'immutable')
  );
}
