import Link from 'next/link';
import { ThemeToggle } from '@/components/domain/ThemeToggle';

/** Top bar with the wordmark and the routes that exist today. */
export function SiteHeader() {
  return (
    <header className="border-line bg-panel no-print border-b">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-4">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Lodemap
        </Link>
        <div className="flex items-center gap-6">
          <nav aria-label="Main">
            <ul className="text-muted flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <li>
                <Link href="/" className="hover:text-text underline-offset-4 hover:underline">
                  Scan
                </Link>
              </li>
              <li>
                <Link href="/lab" className="hover:text-text underline-offset-4 hover:underline">
                  PQ lab
                </Link>
              </li>
              <li>
                <Link href="/method" className="hover:text-text underline-offset-4 hover:underline">
                  Method
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-text underline-offset-4 hover:underline">
                  About
                </Link>
              </li>
            </ul>
          </nav>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
