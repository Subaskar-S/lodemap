import { formatBytes } from '@/lib/format';
import type { SizeRow } from '@/lib/generated/pq-lab';

/** Sizes measured from real keys and signatures, next to the values the standards fix. */
export function SizeTable({ rows }: { readonly rows: readonly SizeRow[] }) {
  return (
    <div className="border-line bg-panel overflow-x-auto rounded border">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <caption className="sr-only">
          Measured public key and signature sizes of each scheme, compared with its standard.
        </caption>
        <thead className="border-line text-muted-foreground border-b">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Scheme
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Public key
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Signature
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Standard
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Match
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.scheme} className="border-line border-b last:border-b-0">
              <th scope="row" className="px-4 py-3 font-medium">
                {row.name}
                <span className="text-muted-foreground block text-xs font-normal">
                  {row.status === 'final' ? 'Final standard' : 'Draft standard'}
                </span>
              </th>
              <td className="px-4 py-3 text-right font-mono tabular-nums">
                {formatBytes(row.public_key_len)}
              </td>
              <td className="px-4 py-3 text-right font-mono tabular-nums">
                {formatBytes(row.signature_len)}
              </td>
              <td className="px-4 py-3">
                {row.standard}
                <span className="text-muted-foreground block font-mono text-xs">
                  {formatBytes(row.expected_public_key_len)} key,{' '}
                  {formatBytes(row.expected_signature_len)} signature
                </span>
              </td>
              <td className="px-4 py-3">
                {row.matches_standard ? 'Matches the standard' : 'Differs from the standard'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
