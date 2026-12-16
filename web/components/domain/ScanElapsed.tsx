'use client';
import { useEffect, useState } from 'react';

interface ScanElapsedProps {
  /** The longest the scan may take, in seconds. The scan stops at this limit. */
  readonly limitSeconds: number;
}

/**
 * Real elapsed time of the running scan, against its time limit. The scan runs on the server and
 * reports no steps, so this shows only what is measured here: seconds since the page opened.
 */
export function ScanElapsed({ limitSeconds }: ScanElapsedProps) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const id = window.setInterval(() => {
      setSeconds(Math.min(limitSeconds, Math.floor((Date.now() - started) / 1000)));
    }, 1000);
    return () => {
      window.clearInterval(id);
    };
  }, [limitSeconds]);
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="scan-elapsed" className="text-muted-foreground text-sm">
        Elapsed: {seconds} s of at most {limitSeconds} s
      </label>
      <progress
        id="scan-elapsed"
        value={seconds}
        max={limitSeconds}
        className="accent-primary h-2 w-full"
      />
    </div>
  );
}
