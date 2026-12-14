'use client';

import { AuthorityMapView } from '@/components/domain/AuthorityMapView';
import { useEvidence } from '@/components/domain/EvidenceProvider';
import type { Finding, Report } from '@/lib/generated/report';

interface AuthorityMapProps {
  readonly target: Report['target'];
  readonly findings: readonly Finding[];
}

/** The authority map of a report page. A marker opens the evidence drawer of its finding. */
export function AuthorityMap({ target, findings }: AuthorityMapProps) {
  const { open } = useEvidence();
  return <AuthorityMapView target={target} findings={findings} onSelect={open} />;
}
