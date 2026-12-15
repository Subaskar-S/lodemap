import { RiskMarker, riskLabel } from '@/components/domain/RiskBadge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { shortAddress } from '@/lib/address';
import { ROLE_LABELS, describeControl } from '@/lib/labels';
import { riskLevel } from '@/lib/risk';
import type { Finding } from '@/lib/generated/report';

/**
 * The authority map as a table: the same authorities, with the ring each one sits on. This is the
 * map's text alternative, so it carries every fact the drawing shows.
 */
export function AuthorityTable({ findings }: { readonly findings: readonly Finding[] }) {
  if (findings.length === 0) {
    return <p className="text-muted-foreground text-sm">No authority matches the filters.</p>;
  }
  return (
    <Table>
      <caption className="sr-only">
        Authorities of this address and the ring each one sits on, from the highest risk inwards.
      </caption>
      <TableHeader>
        <TableRow>
          <TableHead>Ring</TableHead>
          <TableHead>Authority</TableHead>
          <TableHead>Control</TableHead>
          <TableHead>Address</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {findings.map((finding) => {
          const level = riskLevel(finding.score);
          const ring = level === 'none' ? 'low' : level;
          return (
            <TableRow key={finding.id}>
              <TableCell>
                <span className="flex items-center gap-2">
                  <RiskMarker level={ring} />
                  {riskLabel(ring)}
                </span>
              </TableCell>
              <TableCell>
                {ROLE_LABELS[finding.authority.role]}
                <span className="text-muted-foreground block font-mono text-xs">{finding.id}</span>
              </TableCell>
              <TableCell className="whitespace-normal">
                {describeControl(finding.authority.control)}
              </TableCell>
              <TableCell className="font-mono text-xs">
                {finding.authority.key ? shortAddress(finding.authority.key) : 'unavailable'}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
