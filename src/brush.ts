import { createPath } from './vertices';
export type InkPoint = { x: number; y: number; pressure: number };
// The editable outline uses relative board units. Pointer pressure modulates
// width while the normal at each sample smooths adjacent segment directions.
export function inkStroke(samples: readonly InkPoint[], width: number, color: string) {
  if (!samples.length || samples.length > 24980 || !Number.isFinite(width) || width <= 0)
    throw Error('Invalid stroke');
  const line: InkPoint[] = [];
  for (const p of samples) {
    if (![p.x, p.y, p.pressure].every(Number.isFinite)) throw Error('Invalid point');
    const last = line.at(-1);
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.01) line.push(p);
  }
  const radius = (p: InkPoint) => (width * (0.15 + 0.85 * Math.min(1, Math.max(0, p.pressure)))) / 2;
  const left: number[][] = [],
    right: number[][] = [];
  const cap = (p: InkPoint, angle: number, steps: number) =>
    Array.from({ length: steps - 1 }, (_, i) => {
      const a = angle - (Math.PI * (i + 1)) / steps;
      return [p.x + Math.cos(a) * radius(p), p.y + Math.sin(a) * radius(p)];
    });
  let first = 0,
    last = 0;
  line.forEach((p, i) => {
    const a = line[i - 1] ?? p,
      b = line[i + 1] ?? p;
    const theta = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
    if (!i) first = theta;
    last = theta;
    const dx = Math.cos(theta) * radius(p),
      dy = Math.sin(theta) * radius(p);
    left.push([p.x + dx, p.y + dy]);
    right.push([p.x - dx, p.y - dy]);
  });
  const points = [
    ...left,
    ...cap(line.at(-1)!, last, 8),
    ...right.reverse(),
    ...cap(line[0], first - Math.PI, 8),
  ];
  return { ...createPath(points, true), fill: color, interior: color, noStroke: true };
}
