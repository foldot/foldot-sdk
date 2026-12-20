import type { Shape, Kind } from './contract';
export const isPolygon = (kind: Kind) =>
  ['diamond', 'triangle', 'polygon', 'star', 'chevron', 'callout'].includes(kind);
export function polygonPoints(s: Pick<Shape, 'kind' | 'width' | 'height' | 'sides' | 'innerRadius'>) {
  const w = s.width,
    h = s.height;
  switch (s.kind) {
    case 'diamond':
      return [
        [w / 2, 0],
        [w, h / 2],
        [w / 2, h],
        [0, h / 2],
      ];
    case 'triangle':
      return [
        [w / 2, 0],
        [w, h],
        [0, h],
      ];
    case 'chevron':
      return [
        [0, 0],
        [w * 0.75, 0],
        [w, h / 2],
        [w * 0.75, h],
        [0, h],
        [w * 0.25, h / 2],
      ];
    case 'callout':
      return [
        [0, 0],
        [w, 0],
        [w, 0.78 * h],
        [0.42 * w, 0.78 * h],
        [0.2 * w, h],
        [0.2 * w, 0.78 * h],
        [0, 0.78 * h],
      ];
    case 'polygon':
    case 'star': {
      const star = s.kind === 'star',
        count = (s.sides ?? (star ? 5 : 6)) * (star ? 2 : 1);
      const points = Array.from({ length: count }, (_, i) => {
        const theta = (2 * Math.PI * i) / count - Math.PI / 2;
        const r = star && i % 2 ? (s.innerRadius ?? 0.45) : 1;
        return [Math.cos(theta) * r, Math.sin(theta) * r];
      });
      const xs = points.map((p) => p[0]),
        ys = points.map((p) => p[1]);
      const minX = Math.min(...xs),
        minY = Math.min(...ys);
      const width = Math.max(...xs) - minX,
        height = Math.max(...ys) - minY;
      return points.map(([x, y]) => [((x - minX) * w) / width, ((y - minY) * h) / height]);
    }
    default:
      throw Error('Unsupported polygon');
  }
}
export function strokeDash(s: Shape) {
  const w = s.weight ?? (s.kind === 'path' ? 3 : 2);
  return s.dash === 'dashed' ? 4 * w + ' ' + 3 * w : s.dash === 'dotted' ? '.1 ' + 2.5 * w : undefined;
}
export function nearPolygon(s: Shape, x: number, y: number, padding: number) {
  const points = polygonPoints(s);
  return points.some(([a, b], i) => {
    const [c, d] = points[(i + 1) % points.length],
      u = c - a,
      v = d - b;
    const t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v)));
    return Math.hypot(a + u * t - x, b + v * t - y) <= padding;
  });
}
