import { FitBadge } from '@/components/domain/FitBadge';
import { formatBytes } from '@/lib/format';
import { MODEL_INFO, formatHeadroom, schemeName } from '@/lib/pq-lab';
import type { FitTable, FormatFit, LabData } from '@/lib/generated/pq-lab';

function Cell({ fit }: { readonly fit: FormatFit }) {
  return (
    <td className="px-4 py-3 align-top">
      <span className="font-mono tabular-nums">{formatBytes(fit.size)}</span>
      <span className="block">
        <FitBadge fit={fit} />
      </span>
      <span className="text-muted-foreground font-mono text-xs tabular-nums">
        {formatHeadroom(fit.headroom)}
      </span>
    </td>
  );
}

/** The numbers behind the byte budget chart, as a table. */
export function FitTableView({
  data,
  table,
}: {
  readonly data: LabData;
  readonly table: FitTable;
}) {
  return (
    <div className="border-line bg-panel overflow-x-auto rounded border">
      <table className="w-full min-w-[44rem] text-left text-sm">
        <caption className="sr-only">
          Transaction size and fit per scheme and model, for each transaction format.
        </caption>
        <thead className="border-line text-muted-foreground border-b">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Scheme
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Model
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Signature and key
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Legacy
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Version 0
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Version 1
            </th>
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr
              key={`${row.scheme}-${row.model ?? 'real'}`}
              className="border-line border-b last:border-b-0"
            >
              <th scope="row" className="px-4 py-3 align-top font-medium">
                {schemeName(data, row.scheme)}
              </th>
              <td className="px-4 py-3 align-top">
                {row.model ? MODEL_INFO[row.model].letter : 'Real format'}
              </td>
              <td className="px-4 py-3 align-top font-mono text-xs tabular-nums">
                {formatBytes(row.signature_len)} signature
                <br />
                {formatBytes(row.public_key_len)} key
              </td>
              <Cell fit={row.legacy} />
              <Cell fit={row.v0} />
              <Cell fit={row.v1} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
