'use client';

import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import type { SyntheticEvent } from 'react';
import { checkAddress } from '@/lib/address';

interface AddressInputProps {
  /** Maps a valid address to the path of a recorded report, or `undefined` when none exists. */
  readonly recordedPaths: Readonly<Record<string, string>>;
}

/**
 * Address field with validation as you type. Live scanning needs the Lodemap API (task 8.1), so a
 * valid address without a recorded report gets an explicit message and nothing is sent anywhere.
 */
export function AddressInput({ recordedPaths }: AddressInputProps) {
  const router = useRouter();
  const inputId = useId();
  const messageId = useId();
  const [value, setValue] = useState('');
  const [touched, setTouched] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const check = checkAddress(value);
  const error = touched && value.trim() !== '' && !check.ok ? check.reason : null;

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    setNotice(null);
    if (!check.ok) return;
    const path = recordedPaths[check.address];
    if (path) {
      router.push(path);
      return;
    }
    setNotice(
      'Live scanning is not available yet. It needs the Lodemap API, which is not built. Open the recorded example to see a full report.',
    );
  }

  const message = error ?? notice;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2">
      <label htmlFor={inputId} className="font-medium">
        Solana address
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id={inputId}
          name="address"
          type="text"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setNotice(null);
          }}
          onBlur={() => {
            setTouched(true);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          placeholder="Paste a program, mint or wallet address"
          className="border-line-strong bg-panel placeholder:text-muted min-h-12 w-full flex-1 rounded border px-4 font-mono text-sm"
        />
        <button
          type="submit"
          className="bg-primary text-on-primary min-h-12 rounded px-6 font-medium hover:opacity-90"
        >
          Scan address
        </button>
      </div>
      <p
        id={messageId}
        role={error ? 'alert' : 'status'}
        className={`min-h-6 text-sm ${error ? 'text-risk-critical' : 'text-muted'}`}
      >
        {message}
      </p>
    </form>
  );
}
