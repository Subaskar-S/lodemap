import Link from 'next/link';
import { NavLinks } from '@/components/domain/NavLinks';
import { ThemeToggle } from '@/components/domain/ThemeToggle';
import { REPO_URL } from '@/lib/links';

/** Top bar: the wordmark, the four routes on one row, the source link and the theme button. */
export function SiteHeader() {
  return (
    <header className="border-border bg-card no-print border-b">
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2 px-3 py-2 sm:px-4">
        <Link href="/" className="text-base font-semibold tracking-tight sm:text-lg">
          Lodemap
        </Link>
        <div className="flex items-center gap-0.5 sm:gap-4">
          <NavLinks />
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-foreground hidden min-h-9 items-center px-2 text-sm sm:inline-flex"
          >
            Source
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
