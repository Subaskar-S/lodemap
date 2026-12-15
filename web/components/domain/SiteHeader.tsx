import Link from 'next/link';
import { ThemeToggle } from '@/components/domain/ThemeToggle';

const LINKS = [
  { href: '/', label: 'Scan' },
  { href: '/lab', label: 'PQ lab' },
  { href: '/method', label: 'Method' },
  { href: '/about', label: 'About' },
] as const;

/** Top bar: the wordmark, the four routes on one row, and the theme button. */
export function SiteHeader() {
  return (
    <header className="border-border bg-card no-print border-b">
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2 px-3 py-2 sm:px-4">
        <Link href="/" className="text-base font-semibold tracking-tight sm:text-lg">
          Lodemap
        </Link>
        <div className="flex items-center gap-0.5 sm:gap-4">
          <nav aria-label="Main">
            <ul className="text-muted-foreground flex items-center gap-x-0 text-sm sm:gap-x-3">
              {LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="hover:text-foreground inline-flex min-h-11 items-center px-1 whitespace-nowrap underline-offset-4 hover:underline sm:min-h-9 sm:px-2"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
