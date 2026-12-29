import { ancestors, firstSheet, projectFrames, type Shape } from './contract';
import type { Board } from './model';
import { canvasOverviewBounds, type CanvasViewport } from './viewport';

export type AlignmentReference = 'selection' | 'parent' | { keyId: string };
export type AlignmentOptions = {
  /** A single item in a frame defaults to its parent. */
  reference?: AlignmentReference;
  horizontal?: 'left' | 'center' | 'right';
  vertical?: 'top' | 'middle' | 'bottom';
};
type Failure = { ok: false; reason: string };
const fail = (reason: string): Failure => ({ ok: false, reason });
const page = (s: Shape) => s.page ?? firstSheet.id;
const fraction = { left: 0, top: 0, center: 0.5, middle: 0.5, right: 1, bottom: 1 };

/** Treat a selected group as a rigid unit. A frame already carries its descendants. */
export function positionUnits(items: readonly Shape[], selection: readonly string[]) {
  const wanted = new Set(selection);
  if (!wanted.size || wanted.size !== selection.length) return fail('Choose distinct layers.');
  const ids = new Map(items.map((s) => [s.id, s]));
  const roots: Shape[] = [];
  for (const id of selection) {
    const item = ids.get(id);
    if (!item || ['wire', 'comment', 'topic'].includes(item.kind))
      return fail('Select shapes, notes or frames.');
    const parents = ancestors(item, ids);
    if (parents.some((p) => wanted.has(p.id))) continue;
    if (item.layoutLink || item.hidden || item.locked || parents.some((p) => p.hidden || p.locked))
      return fail('Show and unlock the layers and their frames. Detach linked positions first.');
    roots.push(item);
  }
  const first = roots[0];
  if (!first || roots.some((s) => page(s) !== page(first))) return fail('Select layers on the same page.');
  const mixed = roots.some((s) => s.parent !== first.parent);
  const parent = !mixed && first.parent ? ids.get(first.parent) : undefined;
  const groups = new Map<string, Shape[]>();
  const units: Shape[][] = [];
  for (const s of roots) {
    if (s.parent) {
      const frame = ids.get(s.parent);
      if (!frame || frame.kind !== 'frame' || (frame.layout && frame.layout !== 'free'))
        return fail('The parent frame controls these positions.');
    }
    const group = s.group && groups.get(s.group);
    if (group && group[0].parent !== s.parent) return fail('Keep group members in one frame.');
    if (group) group.push(s);
    else {
      const members = [s];
      units.push(members);
      if (s.group) groups.set(s.group, members);
    }
  }
  if (
    groups.size &&
    items.some((s) => s.group && groups.has(s.group) && page(s) === page(first) && !wanted.has(s.id))
  )
    return fail('Select every member of each group.');
  return { ok: true as const, units, parent, mixed };
}

export function alignmentUnits(items: readonly Shape[], selection: readonly string[]) {
  const scope = positionUnits(items, selection);
  if (scope.ok && scope.mixed) return fail('Select layers in the same free layout.');
  if (scope.ok && scope.units.length === 1 && !scope.parent)
    return fail('Choose at least two objects or a child inside a frame.');
  return scope;
}

/** Compute translations from projected, rotated bounds. Store deltas in
 * the original parent coordinates. No selection preferences are persisted. */
export function planAlignment(board: Board, selection: readonly string[], options: AlignmentOptions) {
  const base = board.get();
  const scope = alignmentUnits(base.shapes, selection);
  if (!scope.ok) return scope;
  const { units, parent } = scope;
  const { horizontal, vertical, reference = units.length === 1 ? 'parent' : 'selection' } = options;
  if (
    (horizontal === undefined && vertical === undefined) ||
    (horizontal !== undefined && !['left', 'center', 'right'].includes(horizontal)) ||
    (vertical !== undefined && !['top', 'middle', 'bottom'].includes(vertical))
  )
    return fail('Choose a horizontal or vertical alignment.');
  const projected = new Map(projectFrames(base.shapes).map((s) => [s.id, s]));
  const boxes = units.map((group) => canvasOverviewBounds(group.map((s) => projected.get(s.id)!)));
  const extent = canvasOverviewBounds(boxes);
  let ref: CanvasViewport;
  if (reference === 'parent') {
    if (!parent) return fail('Choose layers inside a frame.');
    ref = projected.get(parent.id)!;
  } else if (reference === 'selection') {
    if (units.length < 2) return fail('Choose at least two objects.');
    ref = extent;
  } else {
    const i = units.findIndex((group) => group.some((s) => s.id === reference?.keyId));
    if (i < 0 || units.length < 2) return fail('Choose a key object in the selection.');
    ref = boxes[i];
  }
  const edits: Shape[] = [];
  const moves: { id: string; dx: number; dy: number }[] = [];
  for (const [i, group] of units.entries()) {
    const box = reference === 'parent' ? extent : boxes[i];
    const x = horizontal ? ref.x - box.x + (ref.width - box.width) * fraction[horizontal] : 0;
    const y = vertical ? ref.y - box.y + (ref.height - box.height) * fraction[vertical] : 0;
    const dx = Math.abs(x) < 1e-6 ? 0 : x,
      dy = Math.abs(y) < 1e-6 ? 0 : y;
    if (!dx && !dy) continue;
    for (const s of group) {
      if (Math.abs(s.x + dx) >= 1e8 || Math.abs(s.y + dy) >= 1e8)
        return fail('The move would exceed the board limits.');
      edits.push({ ...s, x: s.x + dx, y: s.y + dy });
      moves.push({ id: s.id, dx, dy });
    }
  }
  return {
    ok: true as const,
    moves,
    apply() {
      if (board.get() !== base) return fail('The board changed. Review the alignment again.');
      if (edits.length) board.edit(edits);
      return { ok: true as const };
    },
  };
}
