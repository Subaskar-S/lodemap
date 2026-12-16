'use client';

import { createContext, useContext, useMemo, useState } from 'react';
import { EvidenceDrawer } from '@/components/domain/EvidenceDrawer';
import { useWideScreen } from '@/lib/use-wide-screen';
import type { ReactNode } from 'react';
import type { Finding } from '@/lib/generated/report';

interface EvidenceContextValue {
  /**
   * Selects the finding with this id. On a narrow screen it also opens the evidence drawer. On a
   * wide screen the inspector beside the map shows it, so no drawer opens. Unknown ids are ignored.
   */
  readonly open: (findingId: string) => void;
  /** Id of the finding the reader selected, or `null` before any choice. */
  readonly selectedId: string | null;
  readonly formulaVersion: string;
  /** Path of the report page when its findings have pages of their own. */
  readonly findingBasePath: string | undefined;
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
  const wide = useWideScreen();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const selected = findings.find((finding) => finding.id === selectedId) ?? null;
  const value = useMemo<EvidenceContextValue>(
    () => ({
      open: (findingId) => {
        setSelectedId(findingId);
        setDrawerOpen(!wide);
      },
      selectedId,
      formulaVersion,
      findingBasePath,
    }),
    [wide, selectedId, formulaVersion, findingBasePath],
  );
  return (
    <EvidenceContext.Provider value={value}>
      {children}
      <EvidenceDrawer
        finding={drawerOpen && !wide ? selected : null}
        formulaVersion={formulaVersion}
        findingBasePath={findingBasePath}
        onClose={() => {
          setDrawerOpen(false);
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
