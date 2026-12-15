'use client';

import { useId, useState } from 'react';
import { ByteBudget } from '@/components/domain/ByteBudget';
import { FitTableView } from '@/components/domain/FitTableView';
import type { LabData } from '@/lib/generated/pq-lab';

/** Picks one built-in template and shows its byte budget and the table behind it. */
export function PqLabExplorer({ data }: { readonly data: LabData }) {
  const selectId = useId();
  const [index, setIndex] = useState(0);
  const table = data.fits[index] ?? data.fits[0];

  if (!table) {
    return (
      <p className="border-line bg-panel rounded border p-6">
        No transaction templates were recorded.
      </p>
    );
  }
  const { template } = table;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <label htmlFor={selectId} className="font-medium">
          Transaction template
        </label>
        <select
          id={selectId}
          value={index}
          onChange={(event) => {
            setIndex(Number(event.target.value));
          }}
          className="border-line-strong bg-panel min-h-11 max-w-sm rounded border px-3 text-sm"
        >
          {data.fits.map((fit, i) => (
            <option key={fit.template.name} value={i}>
              {fit.template.name}
            </option>
          ))}
        </select>
        <p className="text-muted-foreground text-sm">
          {template.signers} signer{template.signers === 1 ? '' : 's'}, {template.addresses}{' '}
          addresses, {template.instructions.length} instruction
          {template.instructions.length === 1 ? '' : 's'}. Illustrative counts, not a real
          transaction.
        </p>
      </div>

      <p
        role="note"
        className="border-line-strong bg-panel rounded border border-dashed px-4 py-3 text-sm"
      >
        <strong className="font-semibold">Modelling assumptions.</strong> {table.notice}
      </p>

      <ByteBudget data={data} table={table} />

      <section aria-labelledby="fit-table-title" className="flex flex-col gap-3">
        <h3 id="fit-table-title" className="font-semibold">
          The same numbers as a table
        </h3>
        <FitTableView data={data} table={table} />
      </section>
    </div>
  );
}
