'use client';

import { useId } from 'react';
import { CopyButton } from '@/components/domain/CopyButton';
import { CLI_FORMATS, cliCommand, exportPath, reportFileName } from '@/lib/export';

interface ExportMenuProps {
  readonly address: string;
  readonly cluster: string;
  /** The report exactly as parsed, serialised on the server. */
  readonly reportJson: string;
  /** True for a live scan: the server can write the other formats, so the menu links to them. */
  readonly liveDownloads?: boolean;
}

/** Formats a live scan can download, with the label shown on the link. */
const LIVE_DOWNLOADS = [
  { format: 'markdown', label: 'Markdown' },
  { format: 'html', label: 'HTML' },
  { format: 'sarif', label: 'SARIF' },
  { format: 'cbom', label: 'CycloneDX CBOM' },
] as const;

/**
 * Download, print and the CLI commands for the other formats. Markdown, HTML, SARIF and CBOM come only
 * from the Rust renderers, so the page shows the command and does not imitate their output.
 */
export function ExportMenu({
  address,
  cluster,
  reportJson,
  liveDownloads = false,
}: ExportMenuProps) {
  const headingId = useId();

  function download() {
    const url = URL.createObjectURL(new Blob([reportJson], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = reportFileName(address, cluster);
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section aria-labelledby={headingId} className="no-print flex flex-col gap-3">
      <h2 id={headingId} className="text-lg font-semibold">
        Export
      </h2>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={download}
          className="border-line-strong hover:bg-bg min-h-11 rounded border px-4 text-sm font-medium"
        >
          Download JSON
        </button>
        <button
          type="button"
          onClick={() => {
            window.print();
          }}
          className="border-line-strong hover:bg-bg min-h-11 rounded border px-4 text-sm font-medium"
        >
          Print this report
        </button>
      </div>
      {liveDownloads ? (
        <div className="text-sm">
          <p className="text-muted-foreground max-w-[60ch]">
            Other formats come from the Lodemap Rust renderers. Each download runs a new scan, so
            its slot can differ from the one shown here.
          </p>
          <ul className="mt-3 flex flex-wrap gap-3">
            {LIVE_DOWNLOADS.map(({ format, label }) => (
              <li key={format}>
                <a
                  href={exportPath(address, cluster, format)}
                  className="border-line-strong hover:bg-bg inline-flex min-h-11 items-center rounded border px-4 font-medium"
                >
                  Download {label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <details className="text-sm">
        <summary className="text-primary min-h-11 cursor-pointer py-2 font-medium">
          {liveDownloads ? 'Command line equivalents' : 'Markdown, HTML, SARIF and CBOM'}
        </summary>
        <p className="text-muted-foreground mt-2 max-w-[60ch]">
          These formats come from the Lodemap command line tool, so they match the Rust renderers
          exactly. Run the command for the format you need.
        </p>
        <ul className="mt-3 flex flex-col gap-3">
          {CLI_FORMATS.map((format) => {
            const command = cliCommand(address, cluster, format);
            return (
              <li key={format} className="flex flex-wrap items-center gap-2">
                <code className="bg-panel border-line rounded border px-2 py-1 font-mono text-xs break-all">
                  {command}
                </code>
                <CopyButton value={command} label={`Copy ${format} command`} />
              </li>
            );
          })}
        </ul>
      </details>
    </section>
  );
}
