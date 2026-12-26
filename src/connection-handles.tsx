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
  editing = false,
  touch = false,
  coversObject,
  viewport,
  quick,
  underlay,
  highlight,
}: {
  shape: Shape;
  zoom: number;
  source?: boolean;
  editing?: boolean;
  touch?: boolean;
  coversObject?: (x: number, y: number) => boolean;
  viewport?: { x: number; y: number; width: number; height: number };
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
        const shift = source && !editing && side === 'top' ? -space : 0;
        let dx = source ? n.x * space + c * shift : 0,
          dy = source ? n.y * space + t * shift : 0;
        // Keep a full touch target while moving it away from a nearby
        // object's center. The port itself stays on its original edge.
        let moved = false;
        if (source && touch && coversObject?.(x + dx / zoom, y + dy / zoom)) {
          for (const distance of [48, -48, 36, -36]) {
            const u = dx - n.y * distance,
              v = dy + n.x * distance;
            if (!editing && side === 'top' && Math.abs(u * c + v * t) < 44) continue;
            if (coversObject(x + u / zoom, y + v / zoom)) continue;
            dx = u;
            dy = v;
            moved = true;
            break;
          }
        }
        if (source && (touch || editing) && viewport) {
          const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
          const r = touch ? 22 : 12;
          const u = clamp(dx, (viewport.x - x) * zoom + r, (viewport.x + viewport.width - x) * zoom - r);
          const v = clamp(dy, (viewport.y - y) * zoom + r, (viewport.y + viewport.height - y) * zoom - r);
          if (
            (u !== dx || v !== dy) &&
            u * n.x + v * n.y >= (editing ? r : 24) &&
            !coversObject?.(x + u / zoom, y + v / zoom)
          ) {
            dx = u;
            dy = v;
            moved = true;
          }
        }
        // The writing toolbar can continue in any direction. Do not leave
        // a partial or covered target behind it on very short screens.
        if (source && editing && viewport) {
          const r = touch ? 22 : 12;
          const px = (x - viewport.x) * zoom + dx;
          const py = (y - viewport.y) * zoom + dy;
          if (
            px < r - 0.01 ||
            py < r - 0.01 ||
            px + r > viewport.width * zoom + 0.01 ||
            py + r > viewport.height * zoom + 0.01
          )
            return null;
        }
        const active = highlight === side;
        return (
          <g key={side} transform={`translate(${x + dx / zoom} ${y + dy / zoom}) scale(${1 / zoom})`}>
            {moved && (
              <path
                d={`M${-dx} ${-dy}L0 0`}
                fill="none"
                stroke="var(--fd-ui-active)"
                strokeWidth={1}
                strokeDasharray="3 3"
                pointerEvents="none"
              />
            )}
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
