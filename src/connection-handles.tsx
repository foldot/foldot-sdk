import { nearestConnectionPoint } from './perimeter';
import { connectionPort, connectionPorts, selectedLinkColor } from './connector';
import { connectionSides, type Shape, type ConnectionSide, type ConnectionPort } from './contract';
import type { Point } from './waypoints';

export type Snap = { id: string; port?: ConnectionPort };
export type WireDrag = { side: 'start' | 'end' | 'new'; point: Point; hit?: Snap; source?: Snap };
export const canStartWire = (s: Shape) =>
  !s.to && !['wire', 'comment', 'line', 'arrow', 'path', 'frame', 'button', 'topic'].includes(s.kind);

export function nearestPort(s: Shape, p: Point, range: number, magnet = range): ConnectionPort | undefined {
  const maxDistance = range;
  range = Math.min(range, magnet);
  let side: ConnectionSide | undefined;
  for (const v of connectionPorts(s)) {
    const distance = Math.hypot(v.x - p.x, v.y - p.y);
    if (distance < range) {
      range = distance;
      side = v.side;
    }
  }
  if (side) return side;
  if (['path', 'line', 'arrow', 'compound'].includes(s.kind) || !s.width || !s.height) return;
  const point = nearestConnectionPoint(s, p);
  const hit = connectionPort(s, point);
  if (Math.hypot(hit.x - p.x, hit.y - p.y) <= maxDistance) return point;
}
export function ConnectionHandles({
  shape,
  zoom,
  source = false,
  touch = false,
  quick,
  underlay,
  highlight,
}: {
  shape: Shape;
  zoom: number;
  source?: boolean;
  touch?: boolean;
  quick?: ConnectionSide;
  underlay?: 'light' | 'dark' | 'image';
  highlight?: ConnectionPort;
}) {
  const custom = typeof highlight === 'object' ? connectionPort(shape, highlight) : undefined;
  const c = Math.cos(shape.angle),
    t = Math.sin(shape.angle);
  return (
    <g className="pr-ports" aria-hidden="true" data-underlay={underlay}>
      {connectionSides.map((side) => {
        const { x, y, normal: n } = connectionPort(shape, side);
        // Start just past the resize handles. Leave the rotation knob at top center.
        const space = touch ? 48 : 28;
        const shift = source && side === 'top' ? -space : 0;
        const dx = source ? n.x * space + c * shift : 0,
          dy = source ? n.y * space + t * shift : 0;
        const active = highlight === side;
        return (
          <g key={side} transform={`translate(${x + dx / zoom} ${y + dy / zoom}) scale(${1 / zoom})`}>
            {active && <circle r="13" fill={selectedLinkColor} fillOpacity=".14" />}
            <circle
              r={4}
              stroke={source || active ? 'white' : selectedLinkColor}
              strokeWidth={2}
              fill={source || active ? selectedLinkColor : 'white'}
            />
            {quick === side && (
              <g className="pr-quick-plus" pointerEvents="none">
                <circle r="11" />
                <path d="M-5 0H5 M0 -5V5" stroke="var(--fd-ui-halo)" fill="none" strokeWidth="2" />
              </g>
            )}
            {source && (
              <circle
                data-port={side}
                r={touch ? 22 : 12}
                fill="transparent"
                style={{ pointerEvents: 'all', cursor: quick === side ? 'pointer' : 'crosshair' }}
              >
                <title>
                  {quick === side
                    ? 'Quick create · ' + side + ' · Drag to connect'
                    : 'Drag to connect from ' + side}
                </title>
              </circle>
            )}
          </g>
        );
      })}
      {custom && (
        <g data-edge-preview="" transform={`translate(${custom.x} ${custom.y}) scale(${1 / zoom})`}>
          <circle r="13" fill={selectedLinkColor} fillOpacity=".15" />
          <circle r="6" fill={selectedLinkColor} stroke="white" strokeWidth="2" />
        </g>
      )}
    </g>
  );
}
