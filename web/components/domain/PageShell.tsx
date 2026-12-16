import { Panel } from '@/components/domain/Panel';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
/** One entry of the "On this page" list. `id` is the id of a heading on the page. */
export interface PageContentsItem {
  readonly id: string;
  readonly label: string;
}
interface PageShellProps {
  readonly children: ReactNode;
  /** Classes for the content column: the gap between blocks and similar. */
  readonly contentClassName?: string;
  /** Headings to list in a "On this page" rail. Without it, the content uses the full width. */
  readonly contents?: readonly PageContentsItem[];
}
/**
 * The frame of a text page: the full-width main area with one deck panel that holds the content.
 * Long pages pass `contents`, which adds a sticky list of their headings beside the text on wide
 * screens and above it on narrow ones. Pages with a dashboard layout build their own panels.
 */
export function PageShell({ children, contentClassName, contents }: PageShellProps) {
  return (
    <main id="main" className="mx-auto w-full max-w-[1440px] px-3 py-3 sm:px-4">
      <Panel className="p-4 sm:p-6">
        <div className={cn(contents ? 'lg:grid lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-12' : '')}>
          {contents ? (
            <nav
              aria-label="On this page"
              className="no-print mb-6 lg:sticky lg:top-4 lg:mb-0 lg:self-start"
            >
              <p className="text-muted-foreground sr-only mb-2 text-xs font-semibold tracking-wider uppercase lg:not-sr-only">
                On this page
              </p>
              <ul className="flex gap-x-5 overflow-x-auto lg:flex-col lg:gap-0 lg:overflow-visible">
                {contents.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className="text-muted-foreground hover:text-foreground hover:border-primary inline-flex min-h-11 items-center border-l-2 border-transparent text-sm whitespace-nowrap lg:min-h-9 lg:pl-3"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
          <div className={cn('flex min-w-0 flex-col gap-10', contentClassName)}>{children}</div>
        </div>
      </Panel>
    </main>
  );
}
