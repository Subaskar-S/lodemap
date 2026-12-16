'use client';
import { RiskMarker, riskLabel } from '@/components/domain/RiskBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { FACET_BASES, FACET_LEVELS, isUnfiltered, toggleValue } from '@/lib/facets';
import type { FacetBasis, FacetCounts, FacetLevel, Facets } from '@/lib/facets';

interface FacetRailProps {
  readonly counts: FacetCounts;
  readonly facets: Facets;
  readonly onChange: (facets: Facets) => void;
  /** Findings that pass the facets, and all findings. */
  readonly shown: number;
  readonly total: number;
}

const LEVEL_TEXT: Readonly<Record<FacetLevel, string>> = {
  high: 'text-risk-critical',
  elevated: 'text-risk-elevated',
  low: 'text-risk-low',
};

const BASIS_LABEL: Readonly<Record<FacetBasis, string>> = {
  observed: 'Observed',
  heuristic: 'Heuristic',
};

/**
 * Filters by severity and basis, with a count beside each value. The counts always describe all
 * findings, so a value stays readable after it is switched off.
 */
export function FacetRail({ counts, facets, onChange, shown, total }: FacetRailProps) {
  return (
    <Card className="no-print self-start xl:sticky xl:top-3" aria-label="Filters">
      <CardHeader className="flex items-center justify-between gap-2">
        <CardTitle className="text-sm">Filters</CardTitle>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isUnfiltered(facets)}
          onClick={() => {
            onChange({ levels: FACET_LEVELS, bases: FACET_BASES });
          }}
        >
          Clear
        </Button>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
        <fieldset className="flex flex-col gap-2">
          <legend className="text-muted-foreground mb-2 text-sm font-medium">Severity</legend>
          {FACET_LEVELS.map((level) => (
            <FacetRow
              key={level}
              id={`facet-level-${level}`}
              checked={facets.levels.includes(level)}
              count={counts.levels[level]}
              onCheckedChange={() => {
                onChange({ ...facets, levels: toggleValue(facets.levels, FACET_LEVELS, level) });
              }}
            >
              <span className={`flex items-center gap-2 ${LEVEL_TEXT[level]}`}>
                <RiskMarker level={level} />
                <span className="text-foreground">{riskLabel(level)}</span>
              </span>
            </FacetRow>
          ))}
        </fieldset>
        <Separator className="hidden xl:block" />
        <fieldset className="flex flex-col gap-2">
          <legend className="text-muted-foreground mb-2 text-sm font-medium">Basis</legend>
          {FACET_BASES.map((basis) => (
            <FacetRow
              key={basis}
              id={`facet-basis-${basis}`}
              checked={facets.bases.includes(basis)}
              count={counts.bases[basis]}
              onCheckedChange={() => {
                onChange({ ...facets, bases: toggleValue(facets.bases, FACET_BASES, basis) });
              }}
            >
              {BASIS_LABEL[basis]}
            </FacetRow>
          ))}
        </fieldset>
        <p role="status" className="text-muted-foreground text-sm sm:col-span-2 xl:col-span-1">
          Showing {shown} of {total}
        </p>
      </CardContent>
    </Card>
  );
}

function FacetRow({
  id,
  checked,
  count,
  onCheckedChange,
  children,
}: {
  readonly id: string;
  readonly checked: boolean;
  readonly count: number;
  readonly onCheckedChange: () => void;
  readonly children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-11 items-center gap-3 sm:min-h-9">
      <Checkbox id={id} checked={checked} onCheckedChange={onCheckedChange} />
      <label htmlFor={id} className="flex flex-1 items-center justify-between gap-2 text-sm">
        <span>{children}</span>
        <span className="text-muted-foreground font-mono tabular-nums">{count}</span>
      </label>
    </div>
  );
}
