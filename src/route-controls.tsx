import { Plus, Minus, RotateCcw } from 'lucide-react';
import type { Shape } from './contract';
import { Btn } from './controls';
import { selectedLinkColor, type wirePath } from './connector';

export const routes = ['curve', 'straight', 'elbow'] as const;
export function RouteIcon({ route }: { route: Shape['routing'] }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        d={route === 'straight' ? 'M3 19 21 5' : route === 'elbow' ? 'M3 19H12V5H21' : 'M3 19C15 19 9 5 21 5'}
      />
    </svg>
  );
}

export function WaypointTools({
  count,
  index,
  add,
  remove,
  reset,
  focus,
}: {
  count: number;
  index: number;
  add: () => void;
  remove: () => void;
  reset: () => void;
  focus: (i: number) => void;
}) {
  return (
    <div className="pr-point-tools">
      <Btn label="Add waypoint" disabled={count >= 32} run={add}>
        <Plus />
        {!count && <span>Waypoint</span>}
      </Btn>
      {!!count && (
        <>
          <select
            aria-label="Selected waypoint"
            value={index}
            onChange={(e) => focus(Number(e.target.value))}
          >
            {Array.from({ length: count }, (_, i) => (
              <option key={i} value={i}>
                Point {i + 1} / {count}
              </option>
            ))}
          </select>
          <Btn label="Remove waypoint" run={remove}>
            <Minus />
          </Btn>
          <Btn label="Reset connector path" run={reset}>
            <RotateCcw />
          </Btn>
        </>
      )}
    </div>
  );
}

export function WaypointHandles({
  path,
  index,
  zoom,
  text,
}: {
  path: ReturnType<typeof wirePath>;
  index: number;
  zoom: number;
  text: string;
}) {
  const { points, grips, mx, my } = path;
  const shift = (x: number, y: number) =>
    text && Math.abs(mx - x) < text.length * 4.5 + 12 / zoom && Math.abs(my - y) < 9 + 12 / zoom
      ? (my >= y ? -1 : 1) * (11 + 13 / zoom)
      : 0;
  return (
    <>
      {points.length < 32 &&
        grips.map(({ x, y }, i) => {
          const a = points[i - 1] ?? path,
            b = points[i] ?? { x: path.tx, y: path.ty };
          if (Math.min(Math.hypot(x - a.x, y - a.y), Math.hypot(x - b.x, y - b.y)) * zoom < 21 || shift(x, y))
            return null;
          return (
            <g key={'add' + i} transform={`translate(${x} ${y}) scale(${1 / zoom})`}>
              <circle r={5} fill="white" stroke={selectedLinkColor} strokeWidth={1.5} />
              <path stroke={selectedLinkColor} strokeWidth={1.3} d="M-2 0H2M0-2V2" />
              <circle
                data-add-point={i}
                fill="transparent"
                r={10}
                style={{ pointerEvents: 'all', cursor: 'copy' }}
              >
                <title>Drag to insert a waypoint</title>
              </circle>
            </g>
          );
        })}
      {points.map(({ x, y }, i) => {
        const dy = shift(x, y);
        return (
          <g key={i} transform={`translate(${x} ${y + dy}) scale(${1 / zoom})`}>
            {!!dy && <path d={`M0 0 V${-dy * zoom * 0.45}`} stroke={selectedLinkColor} strokeWidth="1" />}
            {i === index && <circle r="10" fill={selectedLinkColor} fillOpacity=".15" />}
            <circle r={i === index ? 6 : 5} fill={selectedLinkColor} stroke="white" strokeWidth="2" />
            <circle
              r="11"
              fill="transparent"
              data-waypoint={i}
              style={{ pointerEvents: 'all', cursor: 'move' }}
            >
              <title>Drag to move · Double-click to remove</title>
            </circle>
          </g>
        );
      })}
    </>
  );
}
