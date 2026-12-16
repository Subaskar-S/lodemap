'use client';
import { useState } from 'react';
import { AuthorityInspector } from '@/components/domain/AuthorityInspector';
import { AuthorityMapPanel } from '@/components/domain/AuthorityMapPanel';
import { useEvidence } from '@/components/domain/EvidenceProvider';
import { FacetRail } from '@/components/domain/FacetRail';
import { FindingsTable } from '@/components/domain/FindingsTable';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ALL_FACETS, applyFacets, facetCounts } from '@/lib/facets';
import { DEFAULT_VIEW, viewFindings } from '@/lib/findings';
import { allAuthoritiesRevoked } from '@/lib/report-stats';
import { useWideScreen } from '@/lib/use-wide-screen';
import type { Finding, Report } from '@/lib/generated/report';
import type { Facets } from '@/lib/facets';

interface ReportWorkspaceProps {
  readonly target: Report['target'];
  readonly findings: readonly Finding[];
}

/**
 * The working area of a report: filters on the left, the authority map with the findings table in
 * the middle and, on a wide screen, an inspector on the right that shows the selected authority.
 * One set of filters drives the map and the table. On a narrow screen the inspector is the
 * evidence drawer.
 */
export function ReportWorkspace({ target, findings }: ReportWorkspaceProps) {
  const [facets, setFacets] = useState<Facets>(ALL_FACETS);
  const shown = applyFacets(findings, facets);
  const revoked = allAuthoritiesRevoked({ findings });
  const wide = useWideScreen();
  const { selectedId } = useEvidence();
  const ordered = viewFindings(shown, DEFAULT_VIEW);
  const active = ordered.find((finding) => finding.id === selectedId) ?? ordered[0] ?? null;
  const highlightId = wide ? active?.id : undefined;
  return (
    <div className="grid gap-3">
      {revoked ? (
        <div role="note" className="border-border bg-card rounded-md border p-4 text-sm">
          <p className="font-medium">All authorities on this address are revoked.</p>
          <p className="text-muted-foreground">
            No key controls it, so there is nothing to migrate. The rows below show each revoked
            authority as the scan read it.
          </p>
        </div>
      ) : null}
      <div className="grid gap-3 xl:grid-cols-[260px_minmax(0,1fr)]">
        <FacetRail
          counts={facetCounts(findings)}
          facets={facets}
          onChange={setFacets}
          shown={shown.length}
          total={findings.length}
        />
        <div className="grid min-w-0 gap-3 xl:grid-cols-12">
          <div className="flex min-w-0 flex-col gap-3 xl:col-span-7">
            <AuthorityMapPanel target={target} findings={shown} selectedId={highlightId} />
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle className="text-base">Findings and evidence</CardTitle>
              </CardHeader>
              <CardContent>
                <FindingsTable
                  findings={shown}
                  total={findings.length}
                  selectedId={highlightId}
                  onReset={() => {
                    setFacets(ALL_FACETS);
                  }}
                />
              </CardContent>
            </Card>
          </div>
          <div className="hidden min-w-0 xl:col-span-5 xl:block">
            {wide ? <AuthorityInspector finding={active} /> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
