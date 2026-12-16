import { FileText, KeyRound, ListChecks } from 'lucide-react';
import Link from 'next/link';
import { AddressInput } from '@/components/domain/AddressInput';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { CommandData } from '@/lib/page-context';
import type { LucideIcon } from 'lucide-react';

const GAINS: readonly {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly text: string;
}[] = [
  {
    icon: KeyRound,
    title: 'Which keys control it',
    text: 'Upgrade, mint, freeze, withdraw and similar authorities, each read from the chain.',
  },
  {
    icon: ListChecks,
    title: 'How exposed each one is',
    text: 'A score from 0 to 100 with every factor shown, so you can recompute it by hand.',
  },
  {
    icon: FileText,
    title: 'What to migrate first',
    text: 'An ordered plan with evidence, and a report you can download.',
  },
];

interface HomeHeroProps {
  readonly data: CommandData;
}

/**
 * The top of the home page. It says in plain words what Lodemap does and for whom, then offers the
 * scan field. Samples are recordings, never live scans.
 */
export function HomeHero({ data }: HomeHeroProps) {
  const { liveEnabled, recordedPaths, samples, liveExamples } = data;
  return (
    <Card className="border-primary/40 no-print">
      <CardContent className="flex flex-col gap-5 sm:p-2">
        <div className="flex flex-col gap-2">
          <h1 className="max-w-none text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            Scan a Solana address for post-quantum risk
          </h1>
          <p className="text-muted-foreground max-w-[72ch] text-base">
            Paste a program, token mint or wallet address. Lodemap finds the Ed25519 keys that
            control it, scores how each is protected, and tells you what to migrate first. It reads
            the chain only and never asks for a key.
          </p>
        </div>
        <AddressInput recordedPaths={recordedPaths} liveEnabled={liveEnabled} />
        {liveExamples.length > 0 ? (
          <nav aria-label="Live example scans" className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground text-sm">
              No address at hand? Scan one live now:
            </span>
            {liveExamples.map((example) => (
              <Button key={example.href} asChild size="sm" className="h-9 sm:h-7">
                <Link href={example.href}>{example.label}</Link>
              </Button>
            ))}
            <span className="text-muted-foreground text-xs">
              Reads mainnet-beta. A program can take up to 30 seconds.
            </span>
          </nav>
        ) : null}
        <nav aria-label="Recorded sample reports" className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground text-sm">
            {liveExamples.length > 0 ? 'Or open a recorded report:' : 'Open a recorded report:'}
          </span>
          {samples.map((sample) => (
            <Button key={sample.id} asChild variant="outline" size="sm" className="h-9 sm:h-7">
              <Link href={`/scan/${sample.id}`}>{sample.label}</Link>
            </Button>
          ))}
        </nav>
        <ul className="grid gap-3 border-t pt-4 md:grid-cols-3">
          {GAINS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3">
              <span className="bg-primary/15 text-primary flex size-8 shrink-0 items-center justify-center rounded-md">
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <span className="flex flex-col text-sm">
                <strong className="font-semibold">{title}</strong>
                <span className="text-muted-foreground">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
