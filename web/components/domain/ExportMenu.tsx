'use client';

import { useId } from 'react';
import { CopyButton } from '@/components/domain/CopyButton';
import { CLI_FORMATS, cliCommand, reportFileName } from '@/lib/export';

interface ExportMenuProps {
  readonly address: string;
  readonly cluster: string;
  /** The report exactly as parsed, serialised on the server. */
  readonly reportJson: string;
}

/**
 * Download, print and the CLI commands for the other formats. Markdown, HTML and SARIF come only
 * from the Rust renderers, so the page shows the command and does not imitate their output.
 */
export function ExportMenu({ address, cluster, reportJson }: ExportMenuProps) {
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
      <details className="text-sm">
        <summary className="text-primary min-h-11 cursor-pointer py-2 font-medium">
          Markdown, HTML and SARIF
        </summary>
        <p className="text-muted mt-2 max-w-[60ch]">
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
