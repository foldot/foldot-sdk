import { ancestors, type Shape } from './contract';
import { frameLayout } from './frame-layout';

type Point = { x: number; y: number };
export type PinLocation = Point & Pick<Shape, 'anchor' | 'pin'>;

// The hotspot uses normalized local coordinates, so it follows rotation,
// resizing and auto layout without writing to the comment during drags.
export function commentLocation({ x, y }: Point, target?: Shape): PinLocation {
  if (!target || target.kind === 'comment' || target.kind === 'wire')
    return { x, y, anchor: undefined, pin: undefined };
  const dx = x - target.x - target.width / 2,
    dy = y - target.y - target.height / 2;
  const cos = Math.cos(target.angle),
    sin = Math.sin(target.angle);
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  return {
    x,
    y,
    anchor: target.id,
    pin: {
      u: clamp(0.5 + (cos * dx + sin * dy) / target.width),
      v: clamp(0.5 + (cos * dy - sin * dx) / target.height),
    },
  };
}
export function pinLocation(pin: PinLocation, scene: ReadonlyMap<string, Shape>): Point {
  const target = pin.anchor && scene.get(pin.anchor);
  if (!target || !pin.pin) return { x: pin.x, y: pin.y };
  const dx = (pin.pin.u - 0.5) * target.width,
    dy = (pin.pin.v - 0.5) * target.height;
  const cos = Math.cos(target.angle),
    sin = Math.sin(target.angle);
  return {
    x: target.x + target.width / 2 + dx * cos - dy * sin,
    y: target.y + target.height / 2 + dx * sin + dy * cos,
  };
}

export function projectScene(shapes: Shape[]) {
  const frames = new Map(shapes.filter((s) => s.kind === 'frame').map((s) => [s.id, s]));
  const groups = new Map<string, Shape[]>();
  for (const s of shapes) {
    if (!s.parent) continue;
    const f = frames.get(s.parent);
    if (!f) continue;
    if (!groups.has(f.id)) groups.set(f.id, []);
    groups.get(f.id)!.push(s);
  }
  const placements = new Map<string, Shape>();
  const ordered = [...frames.values()].sort(
    (a, b) => ancestors(a, frames).length - ancestors(b, frames).length,
  );
  for (const raw of ordered) {
    const f = placements.get(raw.id) ?? raw;
    const children = groups.get(raw.id);
    if (!children) continue;
    if (!f.layout || f.layout === 'free') {
      for (const s of children) placements.set(s.id, { ...s, x: f.x + s.x, y: f.y + s.y });
    } else {
      const result = frameLayout(f, children);
      for (const [key, value] of result.placed) placements.set(key, value);
    }
  }
  const result = shapes.map((s) => placements.get(s.id) ?? s);
  if (!shapes.some((s) => s.anchor)) return result;
  const world = new Map(result.map((s) => [s.id, s]));
  return result.map((s) => (s.anchor ? { ...s, ...pinLocation(s, world) } : s));
}
