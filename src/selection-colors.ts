import { descendants, foldedTopics, type DocumentData, type Shape } from './contract';
import { isPolygon } from './geometry';
import type { Board } from './model';
import { canPaint } from './paint';

type Field = 'fill' | 'ink' | 'stroke' | 'gradient' | 'interior';
export type SelectionColor = {
  color: string;
  layerIds: string[];
  /** Unbound base colors that support a named color style. */
  styleTargets: string[];
  linked: number;
  instances: number;
};

export function hex(value: string) {
  if (typeof value !== 'string') return;
  const clean = value.trim().replace(/^#/, '').toLowerCase();
  if (/^[a-f\d]{6}$/.test(clean)) return '#' + clean;
  if (/^[a-f\d]{3}$/.test(clean)) return '#' + [...clean].map((c) => c + c).join('');
}

// Only inspect paint channels the native renderer actually draws.
function fields(s: Shape): Field[] {
  if (s.kind === 'arrow' || s.kind === 'line') return ['fill'];
  if (s.kind === 'path') {
    const parts: Field[] = s.noStroke ? [] : ['fill'];
    if (s.closed && s.interior) parts.push('interior');
    return parts;
  }
  if (s.kind === 'text') return ['ink'];
  if (!canPaint(s.kind) && s.kind !== 'stack' && s.kind !== 'topic') return [];
  const parts: Field[] = [];
  if (!s.outline) {
    parts.push('fill');
    if (s.gradient) parts.push('gradient');
  }
  if (s.kind !== 'frame' && (s.text || s.displayVariable)) parts.push('ink');
  if (isPolygon(s.kind) || (['rect', 'ellipse', 'compound'].includes(s.kind) && (s.stroke || s.outline))) {
    if (s.stroke) parts.push('stroke');
    else if (!parts.includes('ink')) parts.push('ink');
  }
  return parts;
}

function read(s: Shape, field: Field) {
  return (field === 'gradient' ? s.gradient!.color : s[field]!).toLowerCase();
}

export function paintScope(data: DocumentData, ids: readonly string[]) {
  const { shapes } = data;
  const members = descendants(shapes, ids);
  const hidden = descendants(
    shapes,
    shapes.filter((s) => s.hidden || s.locked).map((s) => s.id),
  );
  const folded = foldedTopics(shapes);
  // Editing a shared original would also change instances outside the selection.
  const originals = new Set(shapes.map((s) => s.instanceOf).filter(Boolean));
  const groups = new Map<string, SelectionColor>();
  const layers: { shape: Shape; fields: Field[] }[] = [];
  let protectedOriginals = 0;
  for (const s of shapes) {
    if (!members.has(s.id) || hidden.has(s.id) || folded.has(s.id) || s.opacity === 0) continue;
    const slots = fields(s);
    if (!slots.length) continue;
    if (originals.has(s.id)) {
      protectedOriginals++;
      continue;
    }
    layers.push({ shape: s, fields: slots });
    const primary = s.kind === 'text' ? 'ink' : 'fill';
    for (const slot of slots) {
      const color = read(s, slot);
      const group = groups.get(color) ?? { color, layerIds: [], styleTargets: [], linked: 0, instances: 0 };
      if (group.layerIds.at(-1) !== s.id) {
        group.layerIds.push(s.id);
        if (s.instanceOf) group.instances++;
      }
      if (slot === primary) {
        if (s.style) group.linked++;
        else if (!s.instanceOf && (s.kind === 'text' || canPaint(s.kind))) group.styleTargets.push(s.id);
      }
      groups.set(color, group);
    }
  }
  const colors = [...groups.values()].sort(
    (a, b) => b.layerIds.length - a.layerIds.length || a.color.localeCompare(b.color),
  );
  return { colors, protectedOriginals, layers };
}

/** Group displayed colors once per layer, including the contents of selected frames. */
export function selectionColors(data: DocumentData, ids: readonly string[]) {
  const { colors, protectedOriginals } = paintScope(data, ids);
  return { colors, protectedOriginals };
}

/** Resolve every replacement against the original colors so swaps are atomic. */
export function paintChanges(
  scope: ReturnType<typeof paintScope>,
  replacements: Readonly<Record<string, string>>,
) {
  const mapping = new Map<string, string>();
  for (const [from, to] of Object.entries(replacements)) {
    const source = hex(from),
      target = hex(to);
    if (!source || !target || mapping.has(source)) throw Error('Use one replacement per valid hex color.');
    mapping.set(source, target);
  }
  const changes: Shape[] = [];
  for (const { shape: s, fields: slots } of scope.layers) {
    let next: Shape | undefined;
    for (const slot of slots) {
      const from = read(s, slot),
        to = mapping.get(from);
      if (!to || to === from) continue;
      next ??= { ...s };
      if (slot === 'gradient') next.gradient = { ...s.gradient!, color: to };
      else next[slot] = to;
      if (s.style && slot === (s.kind === 'text' ? 'ink' : 'fill')) next.style = undefined;
    }
    if (next) changes.push(next);
  }
  return changes;
}

/** Commit one undo step. Only affected painted fields detach from a named style. */
export function recolorSelection(
  board: Board,
  ids: readonly string[],
  replacements: Readonly<Record<string, string>>,
) {
  const edits = paintChanges(paintScope(board.get(), ids), replacements);
  if (edits.length) board.edit(edits);
  return edits.map((s) => s.id);
}
