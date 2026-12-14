'use client';

import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import type { SyntheticEvent } from 'react';
import { checkAddress } from '@/lib/address';

const CLUSTER_CHOICES = ['mainnet-beta', 'devnet'] as const;

interface AddressInputProps {
  /** Maps a valid address to the path of a recorded report, or `undefined` when none exists. */
  readonly recordedPaths: Readonly<Record<string, string>>;
  /** True when the server has a Lodemap API to scan with. Decided on the server, never guessed. */
  readonly liveEnabled?: boolean;
}

/**
 * Address field with validation as you type. With a Lodemap API a valid address opens a live scan.
 * Without one, a valid address opens its recorded report if there is one and otherwise gets an
 * explicit message. Nothing is sent from the browser: the scan page calls the API on the server.
 */
export function AddressInput({ recordedPaths, liveEnabled = false }: AddressInputProps) {
  const router = useRouter();
  const inputId = useId();
  const messageId = useId();
  const [value, setValue] = useState('');
  const [touched, setTouched] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [cluster, setCluster] = useState<(typeof CLUSTER_CHOICES)[number]>('mainnet-beta');
  const clusterId = useId();

  const check = checkAddress(value);
  const error = touched && value.trim() !== '' && !check.ok ? check.reason : null;

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    setNotice(null);
    if (!check.ok) return;
    if (liveEnabled) {
      router.push(`/scan/live?address=${encodeURIComponent(check.address)}&cluster=${cluster}`);
      return;
    }
    const path = recordedPaths[check.address];
    if (path) {
      router.push(path);
      return;
    }
    setNotice(
      'Live scanning is not available on this server, and this address has no recorded report. Open a recorded report below to see a full result.',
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
      {liveEnabled ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label htmlFor={clusterId} className="text-muted">
            Cluster
          </label>
          <select
            id={clusterId}
            value={cluster}
            onChange={(event) => {
              setCluster(event.target.value === 'devnet' ? 'devnet' : 'mainnet-beta');
            }}
            className="border-line-strong bg-panel min-h-11 rounded border px-3 sm:min-h-9"
          >
            {CLUSTER_CHOICES.map((choice) => (
              <option key={choice} value={choice}>
                {choice}
              </option>
            ))}
          </select>
        </div>
      ) : null}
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
