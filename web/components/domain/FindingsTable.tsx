'use client';
import { useState } from 'react';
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
import { DEFAULT_VIEW, groupSimilar, viewFindings } from '@/lib/findings';
import { ROLE_LABELS, describeControl } from '@/lib/labels';
import type { Finding } from '@/lib/generated/report';
import type { FindingGroup } from '@/lib/findings';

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

/**
 * Findings with their risk, basis and a button that opens the evidence drawer. Three or more
 * neighbouring findings that read the same (same role, score, basis and control) are folded into
 * one row with a count. A group opens with its button, or by itself when it holds the selected
 * finding. Every finding stays reachable.
 */
export function FindingsTable({ findings, total, onReset, selectedId }: FindingsTableProps) {
  const { open } = useEvidence();
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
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
  const groups = groupSimilar(shown);
  const isOpen = (group: FindingGroup): boolean =>
    opened.has(group.key) || group.findings.some((finding) => finding.id === selectedId);
  const toggle = (group: FindingGroup): void => {
    setOpened((current) => {
      const next = new Set(current);
      if (!next.delete(group.key)) next.add(group.key);
      return next;
    });
  };
  return (
    <>
      <ul className="flex flex-col gap-2 md:hidden" aria-label="Findings">
        {groups.flatMap((group) => {
          const [first] = group.findings;
          if (first === undefined) return [];
          if (group.findings.length === 1) {
            return [<FindingCard key={first.id} finding={first} onOpen={open} />];
          }
          const expanded = isOpen(group);
          return [
            <li
              key={group.key}
              className="border-border bg-muted/40 flex flex-col gap-2 rounded-md border p-3"
            >
              <GroupSummary
                group={group}
                expanded={expanded}
                onToggle={() => {
                  toggle(group);
                }}
              />
            </li>,
            ...(expanded
              ? group.findings.map((finding) => (
                  <FindingCard key={finding.id} finding={finding} onOpen={open} nested />
                ))
              : []),
          ];
        })}
      </ul>
      <div className="hidden md:block">
        <Table>
          <caption className="sr-only">
            Findings for this address. Each row has a button that opens its evidence. Identical
            findings are folded into one row that has a button to show them.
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
            {groups.flatMap((group) => {
              const [first] = group.findings;
              if (first === undefined) return [];
              if (group.findings.length === 1) {
                return [
                  <FindingRow
                    key={first.id}
                    finding={first}
                    onOpen={open}
                    selected={first.id === selectedId}
                  />,
                ];
              }
              const expanded = isOpen(group);
              return [
                <TableRow key={group.key} className="bg-muted/40">
                  <TableCell>
                    <RiskBadge scoreBp={first.score} />
                  </TableCell>
                  <TableCell colSpan={2} className="whitespace-normal">
                    <GroupSummary
                      group={group}
                      expanded={expanded}
                      onToggle={() => {
                        toggle(group);
                      }}
                    />
                  </TableCell>
                </TableRow>,
                ...(expanded
                  ? group.findings.map((finding) => (
                      <FindingRow
                        key={finding.id}
                        finding={finding}
                        onOpen={open}
                        selected={finding.id === selectedId}
                        nested
                      />
                    ))
                  : []),
              ];
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
function GroupSummary({
  group,
  expanded,
  onToggle,
}: {
  readonly group: FindingGroup;
  readonly expanded: boolean;
  readonly onToggle: () => void;
}) {
  const [first] = group.findings;
  if (first === undefined) return null;
  const count = group.findings.length;
  const role = ROLE_LABELS[first.authority.role];
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="font-medium">
          {role} <span className="text-muted-foreground font-mono text-sm">×{count}</span>
        </p>
        <p className="text-muted-foreground text-xs">
          {describeControl(first.authority.control)}. Same score and basis for all {count}.
        </p>
        <p className="mt-1 flex items-center gap-2">
          <span className="text-muted-foreground font-mono text-xs">
            {first.id} and {count - 1} more
          </span>
          <BasisBadge basis={first.basis} />
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-9 shrink-0 md:h-7"
        aria-expanded={expanded}
        aria-label={`${expanded ? 'Hide' : 'Show'} ${String(count)} ${role.toLowerCase()} findings`}
        onClick={onToggle}
      >
        {expanded ? 'Hide' : `Show ${String(count)}`}
      </Button>
    </div>
  );
}
function FindingCard({
  finding,
  onOpen,
  nested = false,
}: {
  readonly finding: Finding;
  readonly onOpen: (id: string) => void;
  readonly nested?: boolean;
}) {
  return (
    <li
      className={`border-border flex flex-col gap-2 rounded-md border p-3 ${nested ? 'ml-4' : ''}`}
    >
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
        <EvidenceButton finding={finding} onOpen={onOpen} />
      </div>
    </li>
  );
}
function FindingRow({
  finding,
  onOpen,
  selected,
  nested = false,
}: {
  readonly finding: Finding;
  readonly onOpen: (id: string) => void;
  readonly selected: boolean;
  readonly nested?: boolean;
}) {
  return (
    <TableRow data-state={selected ? 'selected' : undefined}>
      <TableCell>
        <RiskBadge scoreBp={finding.score} />
      </TableCell>
      <TableCell className={`whitespace-normal ${nested ? 'pl-8' : ''}`}>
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
        <EvidenceButton finding={finding} onOpen={onOpen} />
      </TableCell>
    </TableRow>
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
