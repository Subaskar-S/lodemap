'use client';

import { useState } from 'react';

type CopyState = 'idle' | 'copied' | 'failed';

/** Copies a value to the clipboard and confirms the result in text. */
export function CopyButton({ value, label }: { readonly value: string; readonly label: string }) {
  const [state, setState] = useState<CopyState>('idle');

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
    } catch {
      setState('failed');
    }
    window.setTimeout(() => {
      setState('idle');
    }, 2000);
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      className="border-line-strong hover:bg-bg min-h-8 rounded border px-2 text-xs"
    >
      {state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : label}
    </button>
  );
}
