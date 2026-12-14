import recorded from '@/fixtures/pq-lab.json';
import { parsePqLab } from '@/lib/pq-lab-parse';
import type { LabData } from '@/lib/generated/pq-lab';

/** The recorded PQ lab document, produced by `lodemap pq lab --bench-iterations 20`. */
export interface RecordedLab {
  readonly data: LabData;
  /** Date of the run. */
  readonly recordedOn: string;
}

/** Loads and validates the recorded lab data. Throws if it does not match the schema. */
export function loadRecordedLab(): RecordedLab {
  return { data: parsePqLab(recorded), recordedOn: '14 Dec 2026' };
}
