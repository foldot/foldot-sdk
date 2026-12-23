import { isDiagramKind, type Shape } from './contract';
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
    lineHeight: source.lineHeight,
    letterSpacing: source.letterSpacing,
    align: source.align,
    font: source.font,
    bold: source.bold,
    opacity: source.opacity,
    weight: source.weight,
    dash: source.dash,
  };
  if (
    isDiagramKind(source.kind) &&
    isDiagramKind(target.kind) &&
    (source.fitText !== undefined || target.fitText !== undefined)
  )
    result.fitText = source.fitText;
  // Pasting another object's appearance is a local edit, never a library redefinition.
  if (target.textStyle && target.textStyle !== source.textStyle) result.textStyle = undefined;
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

export type MatchAttribute = 'type' | 'fill' | 'text style' | 'component';
/** Compare resolved base styles, independent of position, content and named palette IDs. */
export function matchesAttribute(a: Shape, b: Shape, attribute: MatchAttribute): boolean {
  switch (attribute) {
    case 'type':
      return a.kind === b.kind;
    case 'component':
      return (a.instanceOf ?? a.id) === (b.instanceOf ?? b.id);
    case 'fill':
      return (
        canPaint(a.kind) &&
        canPaint(b.kind) &&
        !a.outline &&
        !b.outline &&
        paintCSS(a).toLowerCase() === paintCSS(b).toLowerCase()
      );
    case 'text style':
      return (
        a.kind === 'text' &&
        b.kind === 'text' &&
        a.font === b.font &&
        a.size === b.size &&
        !!a.bold === !!b.bold &&
        (a.align ?? 'center') === (b.align ?? 'center') &&
        (a.lineHeight ?? 1.25) === (b.lineHeight ?? 1.25) &&
        (a.letterSpacing ?? -0.025) === (b.letterSpacing ?? -0.025) &&
        a.ink.toLowerCase() === b.ink.toLowerCase()
      );
  }
}
