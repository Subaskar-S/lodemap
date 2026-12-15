import { Panel } from '@/components/domain/Panel';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

interface PageShellProps {
  readonly children: ReactNode;
  /** Classes for the content column: its maximum width and the gap between blocks. */
  readonly contentClassName?: string;
}

/**
 * The frame of a text page: the full-width main area with one deck panel that holds the content.
 * Pages with a dashboard layout build their own panels instead.
 */
export function PageShell({ children, contentClassName }: PageShellProps) {
  return (
    <main id="main" className="mx-auto w-full max-w-[1440px] px-3 py-3 sm:px-4">
      <Panel className="p-4 sm:p-6">
        <div className={cn('flex flex-col gap-10', contentClassName)}>{children}</div>
      </Panel>
    </main>
  );
}
