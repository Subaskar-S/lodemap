import { apiBaseUrl } from '@/lib/api';
import { listExamples } from '@/lib/examples';
import { loadRecordedLab } from '@/lib/pq-lab-data';
import { smallestPqSignature } from '@/lib/pq-lab';

/** Data for the scan bar. Built on the server because it reads the recorded reports. */
export interface CommandData {
  /** True when the server has a Lodemap API to scan with. */
  readonly liveEnabled: boolean;
  /** Maps a valid address to the path of its recorded report. */
  readonly recordedPaths: Readonly<Record<string, string>>;
  /** Recorded reports offered as one-click samples. */
  readonly samples: readonly { readonly id: string; readonly label: string }[];
}

/** How many recorded reports are offered as one-click samples. */
const SAMPLE_COUNT = 3;

/** Loads what the scan bar needs. Server only. */
export function loadCommandData(): CommandData {
  const examples = listExamples();
  return {
    liveEnabled: apiBaseUrl() !== undefined,
    recordedPaths: Object.fromEntries(
      examples.map((example) => [example.report.target.address, `/scan/${example.id}`]),
    ),
    samples: examples
      .slice(0, SAMPLE_COUNT)
      .map((example) => ({ id: example.id, label: example.shortTitle })),
  };
}

/** The smallest measured post-quantum signature, from the recorded lab data. Server only. */
export function loadSmallestPq(): { readonly name: string; readonly bytes: number } | null {
  return smallestPqSignature(loadRecordedLab().data.sizes);
}
