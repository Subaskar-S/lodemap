'use client';

import { createContext, useContext, useMemo, useState } from 'react';
import { EvidenceDrawer } from '@/components/domain/EvidenceDrawer';
import type { ReactNode } from 'react';
import type { Finding } from '@/lib/generated/report';

interface EvidenceContextValue {
  /** Opens the evidence drawer for the finding with this id. Unknown ids are ignored. */
  readonly open: (findingId: string) => void;
}

const EvidenceContext = createContext<EvidenceContextValue | null>(null);

interface EvidenceProviderProps {
  readonly findings: readonly Finding[];
  readonly formulaVersion: string;
  /** Path of the report page when its findings have pages of their own. */
  readonly findingBasePath?: string | undefined;
  readonly children: ReactNode;
}

/** Holds the one evidence drawer of a report page, so the map and the table can both open it. */
export function EvidenceProvider({
  findings,
  formulaVersion,
  findingBasePath,
  children,
}: EvidenceProviderProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = findings.find((finding) => finding.id === selectedId) ?? null;
  const value = useMemo<EvidenceContextValue>(
    () => ({
      open: (findingId) => {
        setSelectedId(findingId);
      },
    }),
    [],
  );
  return (
    <EvidenceContext.Provider value={value}>
      {children}
      <EvidenceDrawer
        finding={selected}
        formulaVersion={formulaVersion}
        findingBasePath={findingBasePath}
        onClose={() => {
          setSelectedId(null);
        }}
      />
    </EvidenceContext.Provider>
  );
}

/** Returns the evidence controls. Must be used inside `EvidenceProvider`. */
export function useEvidence(): EvidenceContextValue {
  const value = useContext(EvidenceContext);
  if (value === null) throw new Error('useEvidence must be used inside EvidenceProvider.');
  return value;
}
