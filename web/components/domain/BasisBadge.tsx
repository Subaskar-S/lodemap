import type { Finding } from '@/lib/generated/report';

/** Shows whether a finding was seen on-chain or inferred. Heuristics are never styled as confirmed. */
export function BasisBadge({ basis }: { readonly basis: Finding['basis'] }) {
  const observed = basis === 'observed';
  return (
    <span
      className={`inline-block rounded-sm border px-2 py-0.5 text-xs font-medium ${
        observed ? 'border-line-strong' : 'border-line-strong border-dashed italic'
      }`}
      title={observed ? 'Read directly from on-chain data.' : 'Inferred. Not confirmed on-chain.'}
    >
      {observed ? 'Observed' : 'Heuristic'}
    </span>
  );
}
