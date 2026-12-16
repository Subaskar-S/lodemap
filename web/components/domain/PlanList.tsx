import type { PlanStep } from '@/lib/generated/report';

/** Steps shown before the rest fold into a disclosure. */
const VISIBLE_STEPS = 3;

/**
 * For each step, the order of the first earlier step with the same action text, or `null`. Many
 * findings share one long action (for example a multisig), so repeats are shown as a reference.
 */
export function repeatedActionOf(steps: readonly PlanStep[]): readonly (number | null)[] {
  return steps.map((step, index) => {
    const earlier = steps.slice(0, index).find((other) => other.action === step.action);
    return earlier ? earlier.order : null;
  });
}

/**
 * Ordered migration plan. This is a real sequence, so the list is numbered. Long plans show the
 * first steps and fold the rest, so the page stays short.
 */
export function PlanList({ steps }: { readonly steps: readonly PlanStep[] }) {
  if (steps.length === 0) {
    return (
      <p className="text-muted-foreground">No plan steps. Nothing was scored in this report.</p>
    );
  }
  const repeats = repeatedActionOf(steps);
  const first = steps.slice(0, VISIBLE_STEPS);
  const rest = steps.slice(VISIBLE_STEPS);
  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-4">
        {first.map((step, index) => (
          <PlanItem
            key={`${String(step.order)}-${step.finding_id}`}
            step={step}
            sameAs={repeats[index] ?? null}
          />
        ))}
      </ol>
      {rest.length > 0 ? (
        <details className="text-sm">
          <summary className="text-primary min-h-11 cursor-pointer py-2 font-medium sm:min-h-9">
            Show the other {rest.length} steps
          </summary>
          <ol start={VISIBLE_STEPS + 1} className="mt-3 flex flex-col gap-4">
            {rest.map((step, index) => (
              <PlanItem
                key={`${String(step.order)}-${step.finding_id}`}
                step={step}
                sameAs={repeats[VISIBLE_STEPS + index] ?? null}
              />
            ))}
          </ol>
        </details>
      ) : null}
    </div>
  );
}

function PlanItem({ step, sameAs }: { readonly step: PlanStep; readonly sameAs: number | null }) {
  return (
    <li className="border-border border-l-2 pl-4">
      <p className="text-muted-foreground font-mono text-xs">
        Step {step.order}, for {step.finding_id}
      </p>
      {sameAs === null ? (
        <p className="mt-1 max-w-[68ch] [overflow-wrap:anywhere]">{step.action}</p>
      ) : (
        <p className="mt-1 max-w-[68ch]">Same action as step {sameAs}.</p>
      )}
      <p className="text-muted-foreground mt-2 max-w-[68ch] text-sm [overflow-wrap:anywhere]">
        {step.rationale}
      </p>
    </li>
  );
}
