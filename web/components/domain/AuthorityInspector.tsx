'use client';
import { useEvidence } from '@/components/domain/EvidenceProvider';
import { FindingDetail } from '@/components/domain/FindingDetail';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Finding } from '@/lib/generated/report';

interface AuthorityInspectorProps {
  /** The finding to show, or `null` when no finding passes the filters. */
  readonly finding: Finding | null;
}

/**
 * The details of one authority, always visible beside the map on a wide screen: role, control,
 * basis, the score calculation, evidence and signers. Clicking a marker or a row changes it.
 * On a narrow screen the same content opens in the evidence drawer instead.
 */
export function AuthorityInspector({ finding }: AuthorityInspectorProps) {
  const { formulaVersion, findingBasePath } = useEvidence();
  return (
    <Card className="min-w-0 self-start xl:sticky xl:top-3">
      <CardHeader>
        <CardTitle className="text-base">Selected authority</CardTitle>
      </CardHeader>
      <CardContent>
        {finding === null ? (
          <p className="text-muted-foreground text-sm">
            No authority matches the filters. Clear them to see details.
          </p>
        ) : (
          <>
            <p role="status" className="sr-only">
              Showing details for {finding.id}
            </p>
            {}
            <div
              role="region"
              aria-label={`Details of ${finding.id}`}
              // A scrollable region must take focus so the keyboard can scroll it.
              // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
              tabIndex={0}
              className="max-h-[calc(100dvh-9rem)] overflow-y-auto pr-1"
            >
              <FindingDetail
                finding={finding}
                formulaVersion={formulaVersion}
                titleId="inspector-title"
                titleLevel="h2"
              />
              {findingBasePath ? (
                <p className="mt-6 text-sm">
                  <a
                    href={`${findingBasePath}/finding/${finding.id}`}
                    className="text-primary font-medium underline underline-offset-4"
                  >
                    Open this finding on its own page
                  </a>
                </p>
              ) : null}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
