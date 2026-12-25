import { firstSheet, type Shape } from './contract';

/** Presentation files replace author-supplied layer names with local numbers. */
export type LayerKeys = Readonly<Record<string, number>>;
export type LayerMatch = { from: Shape; to: Shape };

function compatible(a: Shape, b: Shape) {
  if (a.kind !== b.kind || a.kind === 'embed' || a.kind === 'table') return false;
  if (a.kind !== 'frame' && a.kind !== 'button' && a.text !== b.text) return false;
  if (a.kind === 'image' && (a.source !== b.source || JSON.stringify(a.crop) !== JSON.stringify(b.crop)))
    return false;
  if (a.gradient || b.gradient) return false;
  return true;
}

/** Pair unique sibling names inside matching parent frames. Ignore paint order. */
export function matchPrototypeLayers(
  shapes: readonly Shape[],
  source: string,
  target: string,
  layerKeys?: LayerKeys,
): LayerMatch[] {
  const a = shapes.find((s) => s.id === source),
    b = shapes.find((s) => s.id === target);
  if (
    !a ||
    !b ||
    a === b ||
    [a, b].some((s) => s.kind !== 'frame' || s.parent || s.hidden) ||
    (a.page ?? firstSheet.id) !== (b.page ?? firstSheet.id)
  )
    return [];
  const children = new Map<string, Map<string, Shape | null>>();
  for (const s of shapes) {
    if (!s.parent || s.hidden || s.kind === 'wire' || s.kind === 'comment') continue;
    const name = layerKeys ? layerKeys[s.id] : s.name?.trim();
    // An unnamed container can establish hierarchy but never matches a named one.
    if (!name && s.kind !== 'frame') continue;
    const key = name ? 'layer:' + name : 'frame';
    let group = children.get(s.parent);
    if (!group) children.set(s.parent, (group = new Map()));
    group.set(key, group.has(key) ? null : s);
  }
  const matches: LayerMatch[] = [];
  function walk(from: Shape, to: Shape) {
    const left = children.get(from.id),
      right = children.get(to.id);
    if (!left || !right) return;
    for (const [key, item] of left) {
      const dest = right.get(key);
      if (!item || !dest || item.kind !== dest.kind) continue;
      if (key !== 'frame' && compatible(item, dest)) matches.push({ from: item, to: dest });
      if (item.kind === 'frame') walk(item, dest);
    }
  }
  walk(a, b);
  return matches;
}

function readLayer(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  const vector = el.querySelector<SVGElement>(
    ':scope > svg > polygon, :scope > svg > path:not(.pr-hit), :scope > svg > polyline',
  );
  const paint = vector && getComputedStyle(vector);
  return {
    x: rect.x + rect.width / 2,
    y: rect.y + rect.height / 2,
    // Preserve the currently rendered angle when a second click interrupts a move.
    matrix: new DOMMatrixReadOnly(style.transform),
    appearance: {
      backgroundColor: style.backgroundColor,
      color: style.color,
      opacity: style.opacity,
      borderColor: style.borderColor,
      borderRadius: style.borderRadius,
    },
    vector,
    paint: paint && { fill: paint.fill, stroke: paint.stroke },
  };
}

function elements(screen: HTMLElement) {
  return new Map(
    Array.from(screen.querySelectorAll<HTMLElement>('[data-slide-item]'), (el) => [
      el.dataset.slideItem!,
      el,
    ]),
  );
}

export function captureLayers(screen: HTMLElement, matches: LayerMatch[], scale: number) {
  const nodes = elements(screen);
  const bounds = screen.getBoundingClientRect();
  const pairs = matches.flatMap(({ from, to }) => {
    const source = nodes.get(from.id);
    if (!source) return [];
    const { x, y, matrix, appearance, paint } = readLayer(source);
    return [
      {
        from: from.id,
        to: to.id,
        x: x - bounds.left - bounds.width / 2,
        y: y - bounds.top - bounds.height / 2,
        width: from.width * scale * Math.hypot(matrix.a, matrix.b),
        height: from.height * scale * Math.hypot(matrix.c, matrix.d),
        angle: Math.atan2(matrix.b, matrix.a),
        appearance,
        paint,
      },
    ];
  });
  return {
    pairs,
    leaving: new Set(pairs.map((p) => p.from)),
    background: getComputedStyle(screen).backgroundColor,
  };
}

// Avoid interpolating light ink through the same grey as a fading dark background.
// For opposite polarities, switch at the point where the destination ink is clearer.
function inkSwitch(start: string, end: string, from: string, to: string) {
  const rgb = (value: string) =>
    value
      .match(/[0-9.]+/g)
      ?.slice(0, 3)
      .map(Number);
  const a = rgb(start),
    b = rgb(end),
    bg = rgb(from),
    next = rgb(to);
  if (!a || !b || !bg || !next) return;
  const light = ([r, g, b]: number[]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const initial = light(a),
    final = light(b),
    paper = light(bg),
    target = light(next);
  if ((initial - paper) * (final - target) >= 0 || (initial - final) * (paper - target) >= 0) return;
  const crossing = ((initial + final) / 2 - paper) / (target - paper);
  return Math.min(0.9, Math.max(0.1, crossing));
}

export type LayerCapture = ReturnType<typeof captureLayers>;

export function animateLayers(
  screen: HTMLElement,
  capture: LayerCapture,
  scale: number,
  timing: KeyframeAnimationOptions,
  outgoing?: HTMLElement | null,
) {
  const nodes = elements(screen),
    bounds = screen.getBoundingClientRect();
  // Batch reads before writes. Transforms operate inside the scaled canvas world.
  const transforms = capture.pairs.flatMap((source) => {
    const el = nodes.get(source.to);
    if (!el) return [];
    const dest = readLayer(el);
    const dx = (source.x - dest.x + bounds.x + bounds.width / 2) / scale;
    const dy = (source.y - dest.y + bounds.y + bounds.height / 2) / scale;
    const sx = source.width / (parseFloat(el.style.width) * scale);
    const sy = source.height / (parseFloat(el.style.height) * scale);
    const angle = Math.atan2(dest.matrix.b, dest.matrix.a);
    const delta = source.angle - angle;
    const start = angle + Math.atan2(Math.sin(delta), Math.cos(delta));
    nodes.delete(source.to);
    return [
      {
        el,
        source,
        dest,
        from: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + start + 'rad) scale(' + sx + ',' + sy + ')',
        to: 'translate(0px,0px) rotate(' + angle + 'rad) scale(1,1)',
      },
    ];
  });
  const animations: Animation[] = [];
  const background = getComputedStyle(screen).backgroundColor;
  // The inert outgoing frame supplies the background and unmatched layers.
  animations.push(
    screen.animate([{ backgroundColor: 'transparent' }, { backgroundColor: background }], timing),
  );
  for (const { el, source, dest, from, to } of transforms) {
    animations.push(
      el.animate(
        [
          { ...source.appearance, transform: from },
          { ...dest.appearance, transform: to },
        ],
        timing,
      ),
    );
    if (el.classList.contains('pr-text') && source.appearance.color !== dest.appearance.color) {
      const first = source.appearance.color,
        last = dest.appearance.color;
      const offset = inkSwitch(first, last, capture.background, background);
      if (offset !== undefined)
        animations.push(
          el.animate(
            [{ color: first }, { color: first, offset }, { color: last, offset }, { color: last }],
            timing,
          ),
        );
    }
    if (dest.vector && dest.paint && source.paint)
      animations.push(dest.vector.animate([source.paint, dest.paint], timing));
  }
  // Crossfading unrelated titles at the same position shows two strings
  // on top of each other. Hand text over at the midpoint instead.
  const labels = '.pr-text, .pr-button';
  if (outgoing) {
    for (const el of elements(outgoing).values()) {
      if (el.matches(labels))
        animations.push(el.animate([{}, { opacity: 0, offset: 0.5 }, { opacity: 0 }], timing));
    }
  }
  for (const el of [...nodes.values(), ...screen.querySelectorAll<SVGElement>('svg[data-slide-wires]')]) {
    const fade =
      outgoing && el.matches(labels)
        ? [{ opacity: 0 }, { opacity: 0, offset: 0.5 }, {}]
        : [{ opacity: 0 }, {}];
    animations.push(el.animate(fade, timing));
  }
  return animations;
}
