'use client';
import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

type CopyState = 'idle' | 'copied' | 'failed';

/** How long the "Copied" confirmation stays, in milliseconds. */
const RESET_AFTER_MS = 2000;

interface CopyButtonProps {
  readonly value: string;
  readonly label: string;
}

/** Copies a value to the clipboard and confirms the result in text and with an icon. */
export function CopyButton({ value, label }: CopyButtonProps) {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
    } catch {
      setState('failed');
    }
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setState('idle');
    }, RESET_AFTER_MS);
  }
  const text = state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : label;
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => void copy()}
        className="min-h-8 gap-1.5 px-2 text-xs"
      >
        {state === 'copied' ? (
          <Check aria-hidden="true" className="text-primary size-3.5" />
        ) : (
          <Copy aria-hidden="true" className="size-3.5" />
        )}
        {text}
      </Button>
      <span role="status" className="sr-only">
        {state === 'idle' ? '' : text}
      </span>
    </>
  );
}
