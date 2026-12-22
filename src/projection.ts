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
  // Measure from the innermost frames out, then assign space from their
  // parents down. Only wrapping grids can couple width to intrinsic height.
  const measured = new Map<string, Shape>();
  const sized = (s: Shape) => measured.get(s.id) ?? s;
  const hugging = ordered
    .filter((f) => f.layout && f.layout !== 'free' && (f.sizingX === 'hug' || f.sizingY === 'hug'))
    .reverse();
  function measure() {
    for (const raw of hugging) {
      const children = groups.get(raw.id);
      if (!children) continue;
      const frame = placements.get(raw.id) ?? raw;
      const { width, height, placed } = frameLayout(frame, children.map(sized));
      if (!placed.size) continue;
      measured.set(raw.id, {
        ...raw,
        width: raw.sizingX === 'hug' ? width : raw.width,
        height: raw.sizingY === 'hug' ? height : raw.height,
      });
    }
  }
  function place() {
    placements.clear();
    for (const raw of ordered) {
      const f = placements.get(raw.id) ?? sized(raw);
      if (f !== raw) placements.set(raw.id, f);
      const children = groups.get(raw.id);
      if (!children) continue;
      const items = measured.size ? children.map(sized) : children;
      if (!f.layout || f.layout === 'free') {
        for (const s of items) placements.set(s.id, { ...s, x: f.x + s.x, y: f.y + s.y });
      } else {
        const result = frameLayout(f, items);
        for (const [key, value] of result.placed) placements.set(key, value);
      }
    }
  }
  measure();
  place();
  if (
    hugging.some(
      (f) =>
        f.layout === 'grid' &&
        f.sizingY === 'hug' &&
        f.sizingX !== 'hug' &&
        (placements.get(f.id)?.width ?? f.width) !== f.width,
    )
  ) {
    measure();
    place();
  }
  const result = shapes.map((s) => placements.get(s.id) ?? s);
  if (!shapes.some((s) => s.anchor)) return result;
  const world = new Map(result.map((s) => [s.id, s]));
  return result.map((s) => (s.anchor ? { ...s, ...pinLocation(s, world) } : s));
}
