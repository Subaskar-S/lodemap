'use client';

import { useEffect, useRef } from 'react';
import { FindingDetail } from '@/components/domain/FindingDetail';
import type { Finding } from '@/lib/generated/report';

interface EvidenceDrawerProps {
  readonly finding: Finding | null;
  readonly formulaVersion: string;
  /** Path of the report page, when findings have pages of their own (recorded reports only). */
  readonly findingBasePath?: string | undefined;
  readonly onClose: () => void;
}

/** Side sheet with the evidence, the score factors and the signers behind one finding. */
export function EvidenceDrawer({
  finding,
  formulaVersion,
  findingBasePath,
  onClose,
}: EvidenceDrawerProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (finding && !dialog.open) dialog.showModal();
    if (!finding && dialog.open) dialog.close();
  }, [finding]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="evidence-title"
      className="bg-panel text-text border-line-strong my-0 mr-0 ml-auto h-dvh max-h-none w-full max-w-xl overflow-y-auto border-l p-0"
    >
      {finding ? (
        <div className="flex min-h-full flex-col gap-6 p-6">
          <FindingDetail
            finding={finding}
            formulaVersion={formulaVersion}
            titleId="evidence-title"
            titleLevel="h2"
            action={
              <button
                type="button"
                onClick={onClose}
                className="border-line-strong hover:bg-bg min-h-11 shrink-0 rounded border px-4 text-sm"
              >
                Close
              </button>
            }
          />
          {findingBasePath ? (
            <p className="text-sm">
              <a
                href={`${findingBasePath}/finding/${finding.id}`}
                className="text-primary font-medium underline underline-offset-4"
              >
                Open this finding on its own page
              </a>
            </p>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
