import { connectionPort, connectionPorts, selectedLinkColor } from './connector';
import { connectionSides, type Shape, type ConnectionSide } from './contract';
import type { Point } from './waypoints';

export type Snap = { id: string; port?: ConnectionSide };
export type WireDrag = { side: 'start' | 'end' | 'new'; point: Point; hit?: Snap; source?: Snap };
export const canStartWire = (s: Shape) =>
  !s.to && !['wire', 'comment', 'line', 'arrow', 'path', 'frame', 'button', 'topic'].includes(s.kind);

export function nearestPort(s: Shape, p: Point, range: number) {
  let side: ConnectionSide | undefined;
  for (const v of connectionPorts(s)) {
    const distance = Math.hypot(v.x - p.x, v.y - p.y);
    if (distance < range) {
      range = distance;
      side = v.side;
    }
  }
  return side;
}
export function ConnectionHandles({
  shape,
  zoom,
  source = false,
  highlight,
}: {
  shape: Shape;
  zoom: number;
  source?: boolean;
  highlight?: ConnectionSide;
}) {
  const c = Math.cos(shape.angle),
    t = Math.sin(shape.angle);
  return (
    <g className="pr-ports" aria-hidden="true">
      {connectionSides.map((side) => {
        const { x, y, normal: n } = connectionPort(shape, side);
        // Start just past the resize handles. Leave the rotation knob at top center.
        const shift = source && side === 'top' ? -24 : 0;
        const dx = source ? n.x * 24 + c * shift : 0,
          dy = source ? n.y * 24 + t * shift : 0;
        const active = highlight === side;
        return (
          <g key={side} transform={`translate(${x + dx / zoom} ${y + dy / zoom}) scale(${1 / zoom})`}>
            {active && <circle r="13" fill={selectedLinkColor} fillOpacity=".14" />}
            <circle
              r={active ? 6 : 5}
              stroke={source || active ? 'white' : selectedLinkColor}
              strokeWidth={2}
              fill={source || active ? selectedLinkColor : 'white'}
            />
            {source && (
              <circle
                data-port={side}
                r="11"
                fill="transparent"
                style={{ pointerEvents: 'all', cursor: 'crosshair' }}
              >
                <title>Drag to connect from {side}</title>
              </circle>
            )}
          </g>
        );
      })}
    </g>
  );
}
