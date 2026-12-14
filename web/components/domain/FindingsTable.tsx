'use client';

import { useState } from 'react';
import { BasisBadge } from '@/components/domain/BasisBadge';
import { useEvidence } from '@/components/domain/EvidenceProvider';
import { RiskBadge } from '@/components/domain/RiskBadge';
import { DEFAULT_VIEW, rolesPresent, viewFindings } from '@/lib/findings';
import { ROLE_LABELS, describeControl } from '@/lib/labels';
import type { BasisFilter, FindingsView, RoleFilter, SortDirection } from '@/lib/findings';
import type { Finding } from '@/lib/generated/report';

interface FindingsTableProps {
  readonly findings: readonly Finding[];
}

const SELECT_CLASS = 'border-line-strong bg-panel min-h-11 rounded border px-3 text-sm sm:min-h-9';

/** Findings with filters and sort. A row opens its evidence in a drawer. */
export function FindingsTable({ findings }: FindingsTableProps) {
  const { open } = useEvidence();
  const [view, setView] = useState<FindingsView>(DEFAULT_VIEW);
  const shown = viewFindings(findings, view);

  if (findings.length === 0) {
    return (
      <p className="border-line bg-panel rounded border p-6">
        No authority was found for this address. That is a result of this scan only. See the
        limitations for what the scan does not cover.
      </p>
    );
  }

  return (
    <>
      <div className="no-print flex flex-wrap items-end gap-4 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-muted">Authority</span>
          <select
            className={SELECT_CLASS}
            value={view.role}
            onChange={(event) => {
              setView({ ...view, role: event.target.value as RoleFilter });
            }}
          >
            <option value="all">All authorities</option>
            {rolesPresent(findings).map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted">Basis</span>
          <select
            className={SELECT_CLASS}
            value={view.basis}
            onChange={(event) => {
              setView({ ...view, basis: event.target.value as BasisFilter });
            }}
          >
            <option value="all">Observed and heuristic</option>
            <option value="observed">Observed</option>
            <option value="heuristic">Heuristic</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted">Sort by risk</span>
          <select
            className={SELECT_CLASS}
            value={view.direction}
            onChange={(event) => {
              setView({ ...view, direction: event.target.value as SortDirection });
            }}
          >
            <option value="desc">Highest first</option>
            <option value="asc">Lowest first</option>
          </select>
        </label>
        <p role="status" className="text-muted pb-2">
          Showing {shown.length} of {findings.length}
        </p>
      </div>

      {shown.length === 0 ? (
        <div className="border-line bg-panel flex flex-col items-start gap-3 rounded border p-6">
          <p>No finding matches these filters.</p>
          <button
            type="button"
            onClick={() => {
              setView(DEFAULT_VIEW);
            }}
            className="border-line-strong text-primary min-h-11 rounded border px-4 font-medium"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-3 md:hidden" aria-label="Findings">
            {shown.map((finding) => (
              <li
                key={finding.id}
                className="border-line bg-panel flex flex-col gap-3 rounded border p-4"
              >
                <div>
                  <p className="font-medium">{ROLE_LABELS[finding.authority.role]}</p>
                  <p className="text-muted font-mono text-xs">{finding.id}</p>
                </div>
                <p className="text-sm">{describeControl(finding.authority.control)}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <RiskBadge scoreBp={finding.score} />
                  <BasisBadge basis={finding.basis} />
                </div>
                <EvidenceButton finding={finding} onOpen={open} />
              </li>
            ))}
          </ul>
          <div className="border-line bg-panel hidden overflow-x-auto rounded border md:block">
            <table className="w-full min-w-[30rem] text-left text-sm">
              <caption className="sr-only">
                Findings for this address. Each row has a button that opens its evidence.
              </caption>
              <thead className="border-line text-muted border-b">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Authority
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Risk
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Basis
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    <span className="sr-only">Evidence</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((finding) => (
                  <tr key={finding.id} className="border-line border-b last:border-b-0">
                    <th scope="row" className="px-4 py-3 font-medium">
                      {ROLE_LABELS[finding.authority.role]}
                      <span className="text-muted block text-sm font-normal">
                        {describeControl(finding.authority.control)}
                      </span>
                      <span className="text-muted block font-mono text-xs font-normal">
                        {finding.id}
                      </span>
                    </th>
                    <td className="px-4 py-3">
                      <RiskBadge scoreBp={finding.score} />
                    </td>
                    <td className="px-4 py-3">
                      <BasisBadge basis={finding.basis} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <EvidenceButton finding={finding} onOpen={open} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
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
    <button
      type="button"
      onClick={() => {
        onOpen(finding.id);
      }}
      aria-label={`Evidence for ${finding.id}, ${ROLE_LABELS[finding.authority.role]}`}
      className="border-line-strong text-primary hover:bg-bg min-h-11 rounded border px-4 font-medium max-md:w-full"
    >
      Evidence
    </button>
  );
}
