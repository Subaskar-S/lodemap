'use client';

import { LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { checkAddress } from '@/lib/address';
import type { SyntheticEvent } from 'react';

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
  const [pending, startTransition] = useTransition();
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
      const href = `/scan/live?address=${encodeURIComponent(check.address)}&cluster=${cluster}`;
      startTransition(() => {
        router.push(href);
      });
      return;
    }
    const path = recordedPaths[check.address];
    if (path) {
      startTransition(() => {
        router.push(path);
      });
      return;
    }
    setNotice(
      'Live scanning is not available on this server, and this address has no recorded report. Open a recorded report below to see a full result.',
    );
  }

  const message =
    error ??
    notice ??
    (pending
      ? 'Scan started. A wallet or mint takes a few seconds. An upgradeable program can take about 30 seconds.'
      : null);

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2">
      <label htmlFor={inputId} className="sr-only">
        Solana address
      </label>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <Input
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
          className="h-11 font-mono text-sm sm:h-10"
        />
        {liveEnabled ? (
          <>
            <label htmlFor={clusterId} className="sr-only">
              Cluster
            </label>
            <select
              id={clusterId}
              value={cluster}
              onChange={(event) => {
                setCluster(event.target.value === 'devnet' ? 'devnet' : 'mainnet-beta');
              }}
              className="border-input bg-background h-11 rounded-md border px-3 text-sm sm:h-10"
            >
              {CLUSTER_CHOICES.map((choice) => (
                <option key={choice} value={choice}>
                  {choice}
                </option>
              ))}
            </select>
          </>
        ) : null}
        <Button type="submit" size="lg" disabled={pending} className="h-11 min-w-36 px-5 sm:h-10">
          {pending ? (
            <>
              <LoaderCircle aria-hidden="true" className="animate-spin" />
              Opening scan
            </>
          ) : (
            'Scan address'
          )}
        </Button>
      </div>
      <p
        id={messageId}
        role={error ? 'alert' : 'status'}
        className={`min-h-5 text-sm ${error ? 'text-risk-critical' : 'text-muted-foreground'}`}
      >
        {message}
      </p>
    </form>
  );
}
