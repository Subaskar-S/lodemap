'use client';
import { FitBadge } from '@/components/domain/FitBadge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatBytes } from '@/lib/format';
import {
  MODEL_INFO,
  MODEL_ORDER,
  baselineRow,
  budgetAxisMax,
  formatHeadroom,
  percentOf,
  rowsForModel,
  schemeName,
} from '@/lib/pq-lab';
import type { FitRow, FitTable, LabData } from '@/lib/generated/pq-lab';

interface ByteBudgetProps {
  readonly data: LabData;
  readonly table: FitTable;
}

/**
 * Transaction size per scheme against the two limits, on one shared scale. The bar is the version 1
 * size. The dashed line is the legacy and v0 limit and the solid line is the version 1 limit.
 * A table with the same numbers follows the chart on the page.
 */
export function ByteBudget({ data, table }: ByteBudgetProps) {
  const axisMax = budgetAxisMax(table);
  const baseline = baselineRow(table);
  const legacyLimit = table.rows[0]?.legacy.limit ?? 0;
  const v1Limit = table.rows[0]?.v1.limit ?? 0;

  return (
    <div className="flex flex-col gap-8">
      <p className="text-muted-foreground flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <span>Bar: version 1 size</span>
        <span>Dashed line: legacy and v0 limit, {formatBytes(legacyLimit)}</span>
        <span>Solid line: version 1 limit, {formatBytes(v1Limit)}</span>
      </p>

      {baseline ? (
        <section aria-labelledby="budget-baseline" className="flex flex-col gap-3">
          <h3 id="budget-baseline" className="font-semibold">
            Today: Ed25519, the real format
          </h3>
          <ul className="flex flex-col gap-4">
            <BudgetRow
              data={data}
              row={baseline}
              axisMax={axisMax}
              legacyLimit={legacyLimit}
              v1Limit={v1Limit}
            />
          </ul>
        </section>
      ) : null}

      <Tabs defaultValue={MODEL_ORDER[0] ?? 'signature-only'} className="gap-4">
        <div className="flex flex-col gap-2">
          <p id="model-label" className="font-medium">
            Where would a post-quantum signature and key go?
          </p>
          <TabsList aria-labelledby="model-label" className="flex-wrap">
            {MODEL_ORDER.map((model) => (
              <TabsTrigger key={model} value={model}>
                Model {MODEL_INFO[model].letter}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {MODEL_ORDER.map((model) => (
          <TabsContent key={model} value={model}>
            <section aria-labelledby={`budget-${model}`} className="flex flex-col gap-3">
              <h3 id={`budget-${model}`} className="font-semibold">
                Model {MODEL_INFO[model].letter}: {MODEL_INFO[model].description}
              </h3>
              <ul className="flex flex-col gap-4">
                {rowsForModel(table, model).map((row) => (
                  <BudgetRow
                    key={row.scheme}
                    data={data}
                    row={row}
                    axisMax={axisMax}
                    legacyLimit={legacyLimit}
                    v1Limit={v1Limit}
                  />
                ))}
              </ul>
            </section>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

interface BudgetRowProps {
  readonly data: LabData;
  readonly row: FitRow;
  readonly axisMax: number;
  readonly legacyLimit: number;
  readonly v1Limit: number;
}

function BudgetRow({ data, row, axisMax, legacyLimit, v1Limit }: BudgetRowProps) {
  const name = schemeName(data, row.scheme);
  const summary = `${name}: version 1 size ${formatBytes(row.v1.size)} of ${formatBytes(row.v1.limit)}, legacy size ${formatBytes(row.legacy.size)} of ${formatBytes(row.legacy.limit)}.`;
  const barClass = row.v1.fits ? 'fill-risk-low' : 'fill-risk-critical';
  return (
    <li className="flex flex-col gap-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
        <span className="font-medium">{name}</span>
        <span className="text-muted-foreground font-mono tabular-nums">
          v1 {formatBytes(row.v1.size)}, legacy {formatBytes(row.legacy.size)}
        </span>
      </div>
      <svg
        viewBox="0 0 100 8"
        preserveAspectRatio="none"
        role="img"
        aria-label={summary}
        className="h-4 w-full"
      >
        <rect x="0" y="0" width="100" height="8" className="fill-line" />
        <rect x="0" y="1" width={percentOf(row.v1.size, axisMax)} height="6" className={barClass} />
        <line
          x1={percentOf(legacyLimit, axisMax)}
          x2={percentOf(legacyLimit, axisMax)}
          y1="0"
          y2="8"
          className="stroke-text"
          strokeWidth="1.5"
          strokeDasharray="2 1.5"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={percentOf(v1Limit, axisMax)}
          x2={percentOf(v1Limit, axisMax)}
          y1="0"
          y2="8"
          className="stroke-text"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        <span>
          Version 1: <FitBadge fit={row.v1} />{' '}
          <span className="text-muted-foreground font-mono tabular-nums">
            {formatHeadroom(row.v1.headroom)}
          </span>
        </span>
        <span>
          Legacy: <FitBadge fit={row.legacy} />{' '}
          <span className="text-muted-foreground font-mono tabular-nums">
            {formatHeadroom(row.legacy.headroom)}
          </span>
        </span>
      </p>
      {row.v1.violation ? (
        <p className="text-muted-foreground text-sm">{row.v1.violation}</p>
      ) : null}
    </li>
  );
}
