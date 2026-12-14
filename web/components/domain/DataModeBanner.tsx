interface DataModeBannerProps {
  readonly cluster: string;
  readonly slot: number;
  /** Date of the recording, when known. */
  readonly recordedOn?: string | undefined;
}

/** Always visible on recorded reports so they are never mistaken for live data. */
export function DataModeBanner({ cluster, slot, recordedOn }: DataModeBannerProps) {
  return (
    <div
      role="note"
      className="border-line-strong bg-panel rounded border border-dashed px-4 py-3 text-sm"
    >
      <strong className="font-semibold">Recorded data.</strong> Responses recorded from {cluster}
      {recordedOn ? ` on ${recordedOn}` : ''}, at slot{' '}
      <span className="font-mono tabular-nums">{slot.toLocaleString('en-US')}</span>. Nothing on
      this page was fetched live.
    </div>
  );
}
