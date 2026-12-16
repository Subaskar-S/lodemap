'use client';
import { BasisBadge } from '@/components/domain/BasisBadge';
import { useEvidence } from '@/components/domain/EvidenceProvider';
import { RiskBadge } from '@/components/domain/RiskBadge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DEFAULT_VIEW, viewFindings } from '@/lib/findings';
import { ROLE_LABELS, describeControl } from '@/lib/labels';
import type { Finding } from '@/lib/generated/report';

interface FindingsTableProps {
  /** The findings that pass the filters. They are sorted here, highest score first. */
  readonly findings: readonly Finding[];
  /** All findings of the report, before filters. */
  readonly total: number;
  /** Switches every filter back on. */
  readonly onReset: () => void;
  /** Id of the finding the inspector shows. Its row is highlighted. Leave it out without one. */
  readonly selectedId?: string | undefined;
}

/** Findings with their risk, basis and a button that opens the evidence drawer. */
export function FindingsTable({ findings, total, onReset, selectedId }: FindingsTableProps) {
  const { open } = useEvidence();
  const shown = viewFindings(findings, DEFAULT_VIEW);
  if (total === 0) {
    return (
      <p className="text-sm">
        No authority was found for this address. That is a result of this scan only. See the
        limitations for what the scan does not cover.
      </p>
    );
  }
  if (shown.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 text-sm">
        <p>No finding matches these filters.</p>
        <Button type="button" variant="outline" onClick={onReset}>
          Clear filters
        </Button>
      </div>
    );
  }
  return (
    <>
      <ul className="flex flex-col gap-2 md:hidden" aria-label="Findings">
        {shown.map((finding) => (
          <li key={finding.id} className="border-border flex flex-col gap-2 rounded-md border p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium">{ROLE_LABELS[finding.authority.role]}</p>
                <p className="text-muted-foreground font-mono text-xs">{finding.id}</p>
              </div>
              <RiskBadge scoreBp={finding.score} />
            </div>
            <p className="text-sm">{describeControl(finding.authority.control)}</p>
            <div className="flex items-center justify-between gap-2">
              <BasisBadge basis={finding.basis} />
              <EvidenceButton finding={finding} onOpen={open} />
            </div>
          </li>
        ))}
      </ul>
      <div className="hidden md:block">
        <Table>
          <caption className="sr-only">
            Findings for this address. Each row has a button that opens its evidence.
          </caption>
          <TableHeader>
            <TableRow>
              <TableHead>Risk</TableHead>
              <TableHead>Authority</TableHead>
              <TableHead>
                <span className="sr-only">Evidence</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((finding) => (
              <TableRow
                key={finding.id}
                data-state={finding.id === selectedId ? 'selected' : undefined}
              >
                <TableCell>
                  <RiskBadge scoreBp={finding.score} />
                </TableCell>
                <TableCell className="whitespace-normal">
                  <span className="font-medium">{ROLE_LABELS[finding.authority.role]}</span>
                  <span className="text-muted-foreground block text-xs">
                    {describeControl(finding.authority.control)}
                  </span>
                  <span className="mt-1 flex items-center gap-2">
                    <span className="text-muted-foreground font-mono text-xs">{finding.id}</span>
                    <BasisBadge basis={finding.basis} />
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <EvidenceButton finding={finding} onOpen={open} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

function EvidenceButton({
  finding,
  onOpen,
}: {
  readonly finding: Finding;
  readonly onOpen: (id: string) => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-9 md:h-7"
      onClick={() => {
        onOpen(finding.id);
      }}
      aria-label={`Evidence for ${finding.id}, ${ROLE_LABELS[finding.authority.role]}`}
    >
      Evidence
    </Button>
  );
}
