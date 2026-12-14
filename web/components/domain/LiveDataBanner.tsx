interface LiveDataBannerProps {
  readonly cluster: string;
  readonly slot: number;
}

/** Shown on live scans. A live page is a one-time read, not a saved snapshot. */
export function LiveDataBanner({ cluster, slot }: LiveDataBannerProps) {
  return (
    <div role="note" className="border-line-strong bg-panel rounded border px-4 py-3 text-sm">
      <strong className="font-semibold">Live data.</strong> Read from {cluster} at slot{' '}
      <span className="font-mono tabular-nums">{slot.toLocaleString('en-US')}</span>. This page is
      not a saved snapshot. Reload it to scan again, or download the JSON to keep this result.
    </div>
  );
}
