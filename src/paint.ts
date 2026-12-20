import type { Shape } from './contract';
import { isPolygon } from './geometry';

export function canPaint(kind: Shape['kind']) {
  return isPolygon(kind) || ['rect', 'ellipse', 'frame', 'button', 'note', 'compound'].includes(kind);
}
export function paintCSS(item: Shape) {
  const { gradient: g, fill } = item;
  if (!g) return fill;
  return g.type === 'radial'
    ? `radial-gradient(circle farthest-corner,${fill},${g.color})`
    : `linear-gradient(${g.angle}deg,${fill},${g.color})`;
}
export function gradientGeometry({ width: w, height: h, gradient: g }: Shape) {
  const a = ((g?.angle ?? 0) * Math.PI) / 180;
  const dx = Math.sin(a),
    dy = -Math.cos(a);
  const half = (Math.abs(dx) * w + Math.abs(dy) * h) / 2;
  return {
    x1: w / 2 - half * dx,
    y1: h / 2 - half * dy,
    x2: w / 2 + half * dx,
    y2: h / 2 + half * dy,
    cx: w / 2,
    cy: h / 2,
    r: Math.hypot(w, h) / 2,
  };
}
export function applyAppearance(source: Shape, target: Shape): Shape {
  if (target.locked) return target;
  const result: Shape = {
    ...target,
    ink: source.ink,
    size: source.size,
    align: source.align,
    font: source.font,
    bold: source.bold,
    opacity: source.opacity,
    weight: source.weight,
    dash: source.dash,
  };
  if (canPaint(target.kind) && canPaint(source.kind)) {
    result.fill = source.fill;
    result.stroke = source.stroke;
    result.outline = source.outline;
    result.gradient = source.gradient ? { ...source.gradient } : undefined;
    if (['frame', 'button', 'rect', 'note'].includes(target.kind)) result.radius = source.radius;
  } else if (
    ['line', 'arrow', 'path'].includes(source.kind) &&
    ['line', 'arrow', 'path'].includes(target.kind)
  )
    result.fill = source.fill;
  return result;
}
