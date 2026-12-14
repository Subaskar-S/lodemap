import type { PlanStep } from '@/lib/generated/report';

/** Ordered migration plan. This is a real sequence, so the list is numbered. */
export function PlanList({ steps }: { readonly steps: readonly PlanStep[] }) {
  if (steps.length === 0) {
    return <p className="text-muted">No plan steps. Nothing was scored in this report.</p>;
  }
  return (
    <ol className="flex flex-col gap-6">
      {steps.map((step) => (
        <li
          key={`${String(step.order)}-${step.finding_id}`}
          className="border-line border-l-2 pl-5"
        >
          <p className="text-muted font-mono text-xs">
            Step {step.order}, for {step.finding_id}
          </p>
          <p className="mt-1 max-w-[68ch] [overflow-wrap:anywhere]">{step.action}</p>
          <p className="text-muted mt-2 max-w-[68ch] text-sm [overflow-wrap:anywhere]">
            {step.rationale}
          </p>
        </li>
      ))}
    </ol>
  );
}
