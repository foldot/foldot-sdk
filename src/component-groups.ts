import { type Board, type Shape, uid, firstSheet, ancestors } from './model';
import { copyFragment, pasteFragment } from './fragment';

export function canGroupComponents(items: readonly Shape[], all?: readonly Shape[]) {
  if (all) {
    const selected = new Set(items.map((s) => s.id));
    const groups = new Set(items.map((s) => s.group).filter(Boolean));
    if (groups.size && all.some((s) => s.group && groups.has(s.group) && !selected.has(s.id))) return false;
  }
  const first = items[0];
  return (
    items.length > 1 &&
    items.every(
      (s) =>
        !s.instanceOf &&
        !s.variantSet &&
        !s.hidden &&
        s.parent === first.parent &&
        (s.page ?? firstSheet.id) === (first.page ?? firstSheet.id) &&
        !['wire', 'frame', 'comment', 'topic', 'table', 'stack'].includes(s.kind),
    )
  );
}

// A library group uses the existing group relation. The members remain
// ordinary masters, so older editors can still display and edit each one.
export function publishGroup(board: Board, ids: readonly string[]) {
  const shapes = board.get().shapes;
  const index = new Map(shapes.map((s) => [s.id, s]));
  const selected = new Set(ids);
  const items = shapes.filter((s) => selected.has(s.id));
  if (
    items.length !== selected.size ||
    !canGroupComponents(items, shapes) ||
    items.some((s) => s.locked || ancestors(s, index).some((f) => f.hidden || f.locked))
  )
    throw Error('Choose editable sibling objects');
  const old = new Set(items.map((s) => s.group).filter(Boolean));
  const group = old.size === 1 && items.every((s) => s.group === items[0].group) ? items[0].group! : uid();
  board.edit(items.map((s) => ({ ...s, group, library: true })));
  return group;
}

export function instantiateGroup(board: Board, group: string, x: number, y: number, page = firstSheet.id) {
  const shapes = board.get().shapes;
  const index = new Map(shapes.map((s) => [s.id, s]));
  const members = shapes.filter((s) => s.group === group);
  if (
    !canGroupComponents(members) ||
    members.some((s) => !s.library || ancestors(s, index).some((f) => f.hidden))
  )
    throw Error('Choose a visible library group');
  const data = copyFragment(
    shapes,
    members.map((s) => s.id),
  );
  const copies = pasteFragment(data, { x, y });
  return copies.map((s, i) => ({
    ...s,
    instanceOf: s.kind === 'wire' ? undefined : data.shapes[i].id,
    overrides: s.kind === 'wire' ? undefined : [],
    style: undefined,
    locked: undefined,
    page: page === firstSheet.id ? undefined : page,
  }));
}
