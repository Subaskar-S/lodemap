import { ArrowUpRight, Braces, Globe, Terminal, Workflow } from 'lucide-react';
import Link from 'next/link';
import { CopyButton } from '@/components/domain/CopyButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { USE_CASES } from '@/lib/use-cases';
import type { UseCase, UseCaseLink, UseCaseState } from '@/lib/use-cases';
import type { LucideIcon } from 'lucide-react';

const ICONS: Readonly<Record<UseCase['id'], LucideIcon>> = {
  web: Globe,
  cli: Terminal,
  action: Workflow,
  api: Braces,
};

/** Live is filled. Works today has a primary outline. Untested is dashed and muted. */
const BADGE_CLASS: Readonly<Record<UseCaseState, string>> = {
  live: '',
  works: 'border-primary/60 text-primary',
  untested: 'border-dashed text-muted-foreground',
};

function UseCaseLinkItem({ link }: { readonly link: UseCaseLink }) {
  const className =
    'text-primary inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline';
  if (!link.external) {
    return (
      <Link href={link.href} className={className}>
        {link.label}
      </Link>
    );
  }
  return (
    <a href={link.href} target="_blank" rel="noopener noreferrer" className={className}>
      {link.label}
      <ArrowUpRight aria-hidden="true" className="size-3.5" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function UseCaseCard({ useCase }: { readonly useCase: UseCase }) {
  const Icon = ICONS[useCase.id];
  const titleId = `use-${useCase.id}-title`;
  return (
    <li className="flex min-w-0">
      <Card
        aria-labelledby={titleId}
        role="group"
        className="hover:border-primary/50 w-full transition-colors duration-150"
      >
        <CardHeader className="gap-2">
          <div className="flex items-center gap-2">
            <span className="bg-primary/15 text-primary flex size-8 items-center justify-center rounded-md">
              <Icon aria-hidden="true" className="size-4" />
            </span>
            <CardTitle id={titleId} className="text-base">
              {useCase.title}
            </CardTitle>
          </div>
          <Badge
            variant={useCase.state === 'live' ? 'default' : 'outline'}
            className={`h-auto min-h-5 py-0.5 text-left whitespace-normal ${BADGE_CLASS[useCase.state]}`}
          >
            {useCase.stateLabel}
          </Badge>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-3">
          <p>{useCase.summary}</p>
          {useCase.code === null ? null : (
            <div className="flex flex-col gap-2">
              <pre className="bg-background border-border rounded-md border p-3 font-mono text-xs break-words whitespace-pre-wrap">
                <code>{useCase.code}</code>
              </pre>
              <div>
                <CopyButton value={useCase.code} label={`Copy ${useCase.title} example`} />
              </div>
            </div>
          )}
          <p className="text-muted-foreground text-xs">{useCase.note}</p>
          <ul className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {useCase.links.map((link) => (
              <li key={link.href}>
                <UseCaseLinkItem link={link} />
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </li>
  );
}

/**
 * The four ways to use Lodemap: the website, the command line, the GitHub Action and the HTTP API.
 * Each card says how far along that way is, with the exact words from `lib/use-cases.ts`.
 */
export function UseCases() {
  return (
    <section aria-labelledby="use-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="use-title" className="text-lg font-semibold">
          Four ways to use Lodemap
        </h2>
        <p className="text-muted-foreground max-w-[68ch] text-sm">
          The same engine, scoring and report behind each one. Start on the website, then move the
          scan into your terminal or your CI when you want it to repeat.
        </p>
      </div>
      <ul className="grid gap-3 lg:grid-cols-2">
        {USE_CASES.map((useCase) => (
          <UseCaseCard key={useCase.id} useCase={useCase} />
        ))}
      </ul>
    </section>
  );
}
