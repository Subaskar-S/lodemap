'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/', label: 'Scan' },
  { href: '/lab', label: 'PQ lab' },
  { href: '/method', label: 'Method' },
  { href: '/about', label: 'About' },
] as const;

/** True when a nav link points at the page being shown. The scan link also covers report pages. */
export function isCurrent(href: string, pathname: string): boolean {
  if (href === '/') return pathname === '/' || pathname.startsWith('/scan');
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** The four routes on one row. The current page is marked with colour, weight and `aria-current`. */
export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main">
      <ul className="text-muted-foreground flex items-center gap-x-0 text-sm sm:gap-x-3">
        {LINKS.map((link) => {
          const current = isCurrent(link.href, pathname);
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'hover:text-foreground inline-flex min-h-11 items-center border-b-2 border-transparent px-1 whitespace-nowrap sm:min-h-9 sm:px-2',
                  current && 'text-foreground border-primary font-medium',
                )}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
