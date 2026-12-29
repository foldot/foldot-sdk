import { ancestors, firstSheet, foldedTopics, type Shape } from './contract';
import { isPolygon } from './geometry';
import { matchesAttribute, type MatchAttribute } from './paint';
import { projectScene } from './projection';

export type SimilarAttribute = MatchAttribute | 'size' | 'stroke' | 'name' | 'opacity' | 'text';
export type SimilarScope = 'page' | 'frame' | 'siblings';

function stroke(s: Shape) {
  if (s.kind === 'line' || s.kind === 'arrow' || (s.kind === 'path' && !s.noStroke)) return s.fill;
  if (isPolygon(s.kind)) return s.stroke ?? s.ink;
  if (s.kind === 'rect' || s.kind === 'ellipse' || s.kind === 'compound')
    return s.stroke ?? (s.outline ? s.ink : undefined);
}

export function similarAttributes(s: Shape): SimilarAttribute[] {
  if (s.kind === 'comment' || s.kind === 'wire') return [];
  const options: SimilarAttribute[] = ['type'];
  if (matchesAttribute(s, s, 'fill')) options.push('fill');
  if (stroke(s)) options.push('stroke');
  if (s.kind === 'text') options.push('text style');
  if (s.text.trim()) options.push('text');
  if (s.name?.trim()) options.push('name');
  if (s.instanceOf || s.library) options.push('component');
  options.push('size', 'opacity');
  return options;
}

function same(a: Shape, b: Shape, key: SimilarAttribute) {
  switch (key) {
    case 'size':
      return a.width === b.width && a.height === b.height;
    case 'stroke':
      return !!stroke(a) && stroke(a)?.toLowerCase() === stroke(b)?.toLowerCase();
    case 'text':
      return a.text === b.text;
    case 'name':
      return a.name?.trim() === b.name?.trim();
    case 'opacity':
      return (a.opacity ?? 1) === (b.opacity ?? 1);
    default:
      return matchesAttribute(a, b, key);
  }
}

/** Match every chosen property on the reference page. Dimensions use
 * auto layout before rotation. Results include the reference itself. */
export function similarLayers(
  shapes: readonly Shape[],
  referenceId: string,
  attributes: readonly SimilarAttribute[],
  scope: SimilarScope = 'page',
): string[] {
  const source = shapes.find((s) => s.id === referenceId);
  if (!source || !attributes.length) return [];
  const page = source.page ?? firstSheet.id;
  const items = shapes.filter(
    (s) => (s.page ?? firstSheet.id) === page && s.kind !== 'comment' && s.kind !== 'wire',
  );
  const scene = projectScene(items);
  const ids = new Map(scene.map((s) => [s.id, s]));
  const anchor = ids.get(referenceId);
  if (!anchor || (scope === 'frame' && !anchor.parent)) return [];
  const folded = foldedTopics(items);
  const visible = (s: Shape) => !s.hidden && !s.locked && s.opacity !== 0 && !folded.has(s.id);
  if (!visible(anchor) || !ancestors(anchor, ids).every(visible)) return [];
  const allowed = similarAttributes(anchor);
  if (attributes.some((key) => !allowed.includes(key))) return [];
  return scene
    .filter((s) => {
      if (!visible(s) || (scope === 'siblings' && s.parent !== anchor.parent)) return false;
      const parents = ancestors(s, ids);
      if (scope === 'frame' && !parents.some((parent) => parent.id === anchor.parent)) return false;
      return parents.every(visible) && attributes.every((key) => same(anchor, s, key));
    })
    .map((s) => s.id);
}
