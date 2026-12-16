import { JetBrains_Mono, Schibsted_Grotesk } from 'next/font/google';
import { connection } from 'next/server';
import { SiteHeader } from '@/components/domain/SiteHeader';
import { REPO_URL, SITE_URL } from '@/lib/links';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

const grotesk = Schibsted_Grotesk({
  subsets: ['latin'],
  variable: '--font-grotesk',
  display: 'swap',
});
const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});

const DESCRIPTION =
  'Open, verifiable post-quantum key inventory for Solana. Read-only. Every number links to evidence.';
const PREVIEW_ALT =
  'Lodemap home page: a scan bar for a Solana address and a recorded example of an authority map.';
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Lodemap', template: '%s | Lodemap' },
  description: DESCRIPTION,
  openGraph: {
    type: 'website',
    siteName: 'Lodemap',
    title: 'Lodemap: which Solana keys matter most for post-quantum readiness',
    description: DESCRIPTION,
    images: [{ url: '/og.png', width: 1200, height: 630, alt: PREVIEW_ALT }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Lodemap: which Solana keys matter most for post-quantum readiness',
    description: DESCRIPTION,
    images: [{ url: '/og.png', alt: PREVIEW_ALT }],
  },
};

export default async function RootLayout({ children }: { readonly children: ReactNode }) {
  // Render per request so Next.js can apply the CSP nonce from proxy.ts to its scripts.
  await connection();
  return (
    <html
      lang="en"
      className={`${grotesk.variable} ${jetbrains.variable}`}
      data-theme="dark"
      suppressHydrationWarning
    >
      <head>
        {/* A plain blocking script: it must run before first paint, which next/script does not
            promise. The server already sends data-theme="dark", the default, so only a visitor
            who chose light or a light system theme is switched here. */}
        <script src="/theme-init.js" />
      </head>
      <body>
        <a
          href="#main"
          className="bg-primary text-on-primary fixed top-2 left-2 z-50 -translate-y-20 rounded px-4 py-2 focus:translate-y-0"
        >
          Skip to content
        </a>
        <SiteHeader />
        {children}
        <footer className="border-border bg-card text-muted-foreground no-print mt-3 border-t py-4 text-sm">
          <p className="mx-auto w-full max-w-[1440px] px-3 sm:px-4">
            Lodemap is open source (Apache-2.0), read-only, and never asks for a private key. A
            score describes how an authority is controlled. It does not claim that any quantum
            computer can break Ed25519 today.{' '}
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary inline-flex min-h-11 items-center underline underline-offset-4 sm:hidden"
            >
              Source
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        </footer>
      </body>
    </html>
  );
}
