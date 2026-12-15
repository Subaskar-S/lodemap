import { riskLevel } from '@/lib/risk';
import type { Finding } from '@/lib/generated/report';

/** Risk levels a facet can select. A score of zero counts as `low`, as on the authority map. */
export type FacetLevel = 'high' | 'elevated' | 'low';
export type FacetBasis = Finding['basis'];

export const FACET_LEVELS: readonly FacetLevel[] = ['high', 'elevated', 'low'];
export const FACET_BASES: readonly FacetBasis[] = ['observed', 'heuristic'];

/** The facets that are switched on. A finding is shown when both of its values are selected. */
export interface Facets {
  readonly levels: readonly FacetLevel[];
  readonly bases: readonly FacetBasis[];
}

/** Everything selected, so every finding is shown. */
export const ALL_FACETS: Facets = { levels: FACET_LEVELS, bases: FACET_BASES };

/** Risk level of a finding as a facet value. */
export function facetLevel(finding: Finding): FacetLevel {
  const level = riskLevel(finding.score);
  return level === 'none' ? 'low' : level;
}

export interface FacetCounts {
  readonly levels: Readonly<Record<FacetLevel, number>>;
  readonly bases: Readonly<Record<FacetBasis, number>>;
}

/** Counts findings per facet value. The counts do not change when facets are switched. */
export function facetCounts(findings: readonly Finding[]): FacetCounts {
  const levels: Record<FacetLevel, number> = { high: 0, elevated: 0, low: 0 };
  const bases: Record<FacetBasis, number> = { observed: 0, heuristic: 0 };
  for (const finding of findings) {
    levels[facetLevel(finding)] += 1;
    bases[finding.basis] += 1;
  }
  return { levels, bases };
}

/** Findings whose level and basis are both selected, in the order given. */
export function applyFacets(findings: readonly Finding[], facets: Facets): Finding[] {
  return findings.filter(
    (finding) =>
      facets.levels.includes(facetLevel(finding)) && facets.bases.includes(finding.basis),
  );
}

/** Adds the value when it is missing and removes it when present. Keeps the canonical order. */
export function toggleValue<T extends string>(
  selected: readonly T[],
  all: readonly T[],
  value: T,
): T[] {
  const next = selected.includes(value)
    ? selected.filter((item) => item !== value)
    : [...selected, value];
  return all.filter((item) => next.includes(item));
}

/** True when every facet is selected. */
export function isUnfiltered(facets: Facets): boolean {
  return facets.levels.length === FACET_LEVELS.length && facets.bases.length === FACET_BASES.length;
}
