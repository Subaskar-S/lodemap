import { riskLabel } from '@/components/domain/RiskBadge';
import { shortAddress } from '@/lib/address';
import {
  MAP_CENTRE,
  MAP_SIZE,
  RING_LEVELS,
  RING_RADIUS,
  placeRingLabels,
  SATELLITE_RADIUS,
  TARGET_RADIUS,
  layoutNodes,
  markerPath,
  satellitePoints,
  summariseMap,
} from '@/lib/authority-map';
import { ROLE_LABELS, TARGET_KIND_SHORT_LABELS } from '@/lib/labels';
import { formatScore } from '@/lib/risk';
import type { Finding, Report } from '@/lib/generated/report';
import type { RiskLevel } from '@/lib/risk';

/** Role labels stay visible up to this many markers. Beyond it each marker shows its short id. */
const ROLE_LABELS_UP_TO = 8;
/** Distance from the left and right edge inside which a label is anchored inwards. */
const EDGE_MARGIN = 120;

// Static class names, because the Content-Security-Policy forbids inline style attributes.
const RING_DELAY = [
  '[animation-delay:0ms]',
  '[animation-delay:120ms]',
  '[animation-delay:240ms]',
] as const;
const NODE_DELAY = [
  '[animation-delay:450ms]',
  '[animation-delay:540ms]',
  '[animation-delay:630ms]',
  '[animation-delay:720ms]',
  '[animation-delay:810ms]',
  '[animation-delay:900ms]',
] as const;

const COLOUR: Readonly<Record<RiskLevel, string>> = {
  none: 'text-muted-foreground',
  low: 'text-risk-low',
  elevated: 'text-risk-elevated',
  high: 'text-risk-critical',
};

/** Labels near the left or right edge are anchored inwards so they stay inside the drawing. */
function labelAnchor(x: number): 'start' | 'middle' | 'end' {
  if (x < EDGE_MARGIN) return 'start';
  if (x > MAP_SIZE - EDGE_MARGIN) return 'end';
  return 'middle';
}

function labelX(x: number, radius: number): number {
  const anchor = labelAnchor(x);
  if (anchor === 'start') return -radius;
  if (anchor === 'end') return radius;
  return 0;
}

/** `LODE-EXT-003` becomes `EXT-003`. */
function shortId(id: string): string {
  return id.replace(/^LODE-/, '');
}

interface AuthorityMapViewProps {
  readonly target: Report['target'];
  readonly findings: readonly Finding[];
  /** Called with a finding id when a marker is activated. Without it the map is a picture only. */
  readonly onSelect?: (findingId: string) => void;
  /** Id of the marker to show as selected. Leave it out when the page has no selection. */
  readonly selectedId?: string | undefined;
  /** Heading above the map. Defaults to "Authority map". */
  readonly title?: string;
  /** Set to `false` when the page already shows the heading. The map keeps it for screen readers. */
  readonly showTitle?: boolean;
}

/**
 * The scanned address sits in the centre. Each authority is a marker on a ring by risk, with the
 * highest risk closest to the centre. Marker size follows the balance when one was read; otherwise
 * all markers have the same size and the caption says so. Small dots around a marker are the
 * signer keys of a multisig. With `onSelect`, each marker is a keyboard-operable button.
 */
export function AuthorityMapView({
  target,
  findings,
  onSelect,
  selectedId,
  title,
  showTitle = true,
}: AuthorityMapViewProps) {
  const nodes = layoutNodes(findings);
  const showRoles = findings.length <= ROLE_LABELS_UP_TO;
  const anySized = nodes.some((node) => node.sizedByValue);
  const anyMultisig = findings.some((f) => f.authority.control.class === 'spl-multisig');
  const summary = summariseMap(findings);
  const ringLabels = placeRingLabels(nodes, showRoles ? 120 : 56);
  const interactive = onSelect !== undefined;

  return (
    <figure className="flex flex-col gap-3" aria-labelledby="map-title">
      <figcaption id="map-title" className={showTitle ? 'text-lg font-semibold' : 'sr-only'}>
        {title ?? 'Authority map'}
      </figcaption>
      <svg
        viewBox={`0 0 ${String(MAP_SIZE)} ${String(MAP_SIZE)}`}
        role={interactive ? 'group' : 'img'}
        aria-label={`Authority map of ${target.address}. ${summary}`}
        className="bg-background border-line h-auto w-full rounded-md border"
      >
        <path
          d={`M${String(MAP_CENTRE)} 8V${String(MAP_SIZE - 8)}M8 ${String(MAP_CENTRE)}H${String(MAP_SIZE - 8)}`}
          className="stroke-line"
          strokeWidth={1}
          aria-hidden="true"
        />
        {RING_LEVELS.map((level, index) => {
          const label = ringLabels[level];
          return (
            <g key={level}>
              <circle
                cx={MAP_CENTRE}
                cy={MAP_CENTRE}
                r={RING_RADIUS[level]}
                className={`stroke-line map-ring fill-none ${RING_DELAY[index] ?? ''}`}
                strokeWidth={1}
                strokeDasharray="0.012 0.008"
                pathLength={1}
              />
              <text
                x={label.x}
                y={label.y + 5}
                textAnchor="middle"
                className="fill-muted-foreground stroke-background stroke-4 tracking-widest uppercase [paint-order:stroke]"
                fontSize={13}
                aria-hidden="true"
              >
                {riskLabel(level)}
              </text>
            </g>
          );
        })}

        {nodes.map((node) => (
          <line
            key={`edge-${node.id}`}
            x1={MAP_CENTRE}
            y1={MAP_CENTRE}
            x2={node.x}
            y2={node.y}
            className="stroke-line"
            strokeWidth={1}
          />
        ))}

        <circle cx={MAP_CENTRE} cy={MAP_CENTRE} r={TARGET_RADIUS} className="fill-primary" />
        <text
          x={MAP_CENTRE}
          y={MAP_CENTRE - 2}
          textAnchor="middle"
          className="fill-on-primary font-mono"
          fontSize={13}
        >
          {shortAddress(target.address)}
        </text>
        <text
          x={MAP_CENTRE}
          y={MAP_CENTRE + 14}
          textAnchor="middle"
          className="fill-on-primary"
          fontSize={12}
        >
          {TARGET_KIND_SHORT_LABELS[target.kind]}
        </text>

        {nodes.map((node, index) => {
          const finding = findings.find((f) => f.id === node.id);
          if (!finding) return null;
          const role = ROLE_LABELS[finding.authority.role];
          const name = `${finding.id}, ${role}, ${riskLabel(node.level)} ${formatScore(finding.score)}`;
          const signers =
            finding.authority.control.class === 'spl-multisig'
              ? satellitePoints(node, finding.authority.control.members.length)
              : [];
          const delay = NODE_DELAY[Math.min(index, NODE_DELAY.length - 1)] ?? '';
          const marker = (
            <>
              <title>{`${role}, ${riskLabel(node.level)} ${formatScore(finding.score)}`}</title>
              {signers.map((point) => (
                <circle
                  key={`${String(point.x)}-${String(point.y)}`}
                  cx={point.x}
                  cy={point.y}
                  r={SATELLITE_RADIUS}
                  fill="currentColor"
                  opacity={0.55}
                />
              ))}
              <circle
                r={node.radius + 7}
                className="stroke-primary fill-none opacity-0 transition-opacity duration-150 group-hover:opacity-60 group-focus-visible:opacity-100"
                strokeWidth={3}
              />
              {node.id === selectedId ? (
                <circle
                  r={node.radius + 7}
                  className="stroke-foreground fill-none"
                  strokeWidth={3}
                  data-selected="true"
                />
              ) : null}
              <circle r={node.radius + 10} className="fill-transparent" />
              <path d={markerPath(node.level, node.radius)} fill="currentColor" />
              <text
                x={labelX(node.x, node.radius)}
                y={node.radius + 22}
                textAnchor={labelAnchor(node.x)}
                fontSize={showRoles ? 16 : 15}
                className="fill-text stroke-background pointer-events-none stroke-4 [paint-order:stroke]"
              >
                {showRoles ? role : shortId(finding.id)}
              </text>
            </>
          );
          const common = {
            transform: `translate(${String(node.x)} ${String(node.y)})`,
            className: `group map-node ${COLOUR[node.level]} ${delay}`,
          };
          return interactive ? (
            <g
              key={node.id}
              {...common}
              role="button"
              tabIndex={0}
              aria-label={`${name}. Show details.`}
              aria-pressed={selectedId === undefined ? undefined : node.id === selectedId}
              className={`${common.className} cursor-pointer outline-none`}
              onClick={() => {
                onSelect(node.id);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelect(node.id);
                }
              }}
            >
              {marker}
            </g>
          ) : (
            <g key={node.id} {...common}>
              {marker}
            </g>
          );
        })}
      </svg>
      <p className="text-sm">{summary}</p>
      <p className="text-muted-foreground text-sm">
        {anySized
          ? 'Marker size follows the balance that was read, in steps of 1, 10, 100 and 1,000 SOL.'
          : 'All markers have the same size because no balance was read for these authorities.'}
        {anyMultisig ? ' Small dots around a marker are the signer keys of a multisig.' : ''}
        {interactive ? ' The findings table lists the same authorities.' : ''}
      </p>
    </figure>
  );
}
