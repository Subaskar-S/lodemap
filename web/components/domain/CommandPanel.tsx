import Link from 'next/link';
import { AddressInput } from '@/components/domain/AddressInput';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { CommandData } from '@/lib/page-context';

const TITLE = 'Scan a Solana address for post-quantum risk';

/**
 * The scan bar at the top of every page: a one-line title, the address field with cluster and scan
 * button, and recorded reports that open with one click. Samples are recordings, never live scans.
 * `asHeading` makes the title the page's `h1`. Pages that have their own `h1` leave it off.
 */
interface CommandPanelProps {
  readonly data: CommandData;
  readonly asHeading?: boolean;
  /**
   * Hides the read-only note and the sample links on phones, so a report's result starts higher on
   * the screen. They come back from the `sm` breakpoint up.
   */
  readonly compact?: boolean;
}

export function CommandPanel({ data, asHeading = false, compact = false }: CommandPanelProps) {
  const { liveEnabled, recordedPaths, samples } = data;
  return (
    <Card className="no-print">
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          {asHeading ? (
            <h1 className="text-lg font-semibold tracking-tight">{TITLE}</h1>
          ) : (
            <p className="text-lg font-semibold tracking-tight">{TITLE}</p>
          )}
          <p className={`text-muted-foreground text-sm ${compact ? 'hidden sm:block' : ''}`}>
            Read-only RPC. Nothing is signed or sent.
          </p>
        </div>
        <AddressInput recordedPaths={recordedPaths} liveEnabled={liveEnabled} />
        <nav
          aria-label="Recorded sample reports"
          className={`flex-wrap items-center gap-2 ${compact ? 'hidden sm:flex' : 'flex'}`}
        >
          <span className="text-muted-foreground text-sm">Recorded samples:</span>
          {samples.map((sample) => (
            <Button key={sample.id} asChild variant="outline" size="sm" className="h-9 sm:h-7">
              <Link href={`/scan/${sample.id}`}>{sample.label}</Link>
            </Button>
          ))}
        </nav>
      </CardContent>
    </Card>
  );
}
