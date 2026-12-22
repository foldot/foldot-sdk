import { hasVariantConflict, ancestors, canBeVariant, uid, type Shape, type VariantSet } from './contract';
import type { Board } from './model';

export type VariantMember = { id: string; values: readonly string[] };
export function variantCaption(master: Shape) {
  return master.variantValues?.join(' / ') || master.name || master.text || master.kind;
}
function editable(items: Map<string, Shape>, id: string) {
  const shape = items.get(id);
  if (!shape || [shape, ...ancestors(shape, items)].some((item) => item.hidden || item.locked))
    throw Error('Choose a visible, unlocked object.');
  return shape;
}
function definition(board: Board, id: string) {
  const set = board.get().variantSets?.find((s) => s.id === id);
  if (!set) throw Error('This component set no longer exists.');
  return set;
}
const index = (board: Board) => new Map(board.get().shapes.map((s) => [s.id, s]));
function fields(values: readonly string[]) {
  if (!values.length || values.length > 6 || values.some((v) => !v.trim() || v.trim().length > 80))
    throw Error('Enter 1 to 6 values, up to 80 characters each.');
  return values.map((v) => v.trim());
}
function editMembers(board: Board, set: VariantSet, members: readonly VariantMember[], sets?: VariantSet[]) {
  const items = index(board);
  const updated = new Set(members.map((m) => m.id));
  const keys = new Set(
    board
      .query({ variantSet: set.id })
      .filter((s) => !updated.has(s.id))
      .map((s) => JSON.stringify(s.variantValues)),
  );
  if (!members.length || updated.size !== members.length) throw Error('Choose distinct objects.');
  const changes = members.map((member) => {
    const item = editable(items, member.id);
    if (
      !canBeVariant(item) ||
      item.kind !== set.kind ||
      item.group ||
      (item.variantSet && item.variantSet !== set.id)
    )
      throw Error('Choose ungrouped originals of the same type.');
    const values = fields(member.values);
    if (values.length !== set.axes.length) throw Error('Set every variant property.');
    const key = JSON.stringify(values);
    if (keys.has(key)) throw Error('Each variant needs a different combination of values.');
    keys.add(key);
    return { ...item, library: true, variantSet: set.id, variantValues: values };
  });
  board.edit(changes, [], undefined, undefined, undefined, undefined, sets);
}
export function createVariantSet(
  board: Board,
  name: string,
  axes: readonly string[],
  members: readonly VariantMember[],
) {
  const source = board.get().shapes.find((s) => s.id === members[0]?.id);
  if (!source || members.length < 2) throw Error('Select at least two originals.');
  const labels = fields(axes);
  if (new Set(labels.map((v) => v.toLowerCase())).size !== labels.length)
    throw Error('Use different property names.');
  const set = { id: uid(), name: fields([name])[0], axes: labels, kind: source.kind };
  editMembers(board, set, members, [...(board.get().variantSets ?? []), set]);
  return set.id;
}
export function setVariantValues(board: Board, setId: string, members: readonly VariantMember[]) {
  editMembers(board, definition(board, setId), members);
}
export function renameVariantSet(board: Board, setId: string, name: string, axes?: readonly string[]) {
  const set = definition(board, setId);
  const labels = fields(axes ?? set.axes);
  if (labels.length !== set.axes.length || new Set(labels.map((v) => v.toLowerCase())).size !== labels.length)
    throw Error('Rename each existing property once.');
  const updated = { ...set, name: fields([name])[0], axes: labels };
  board.edit(
    [],
    [],
    undefined,
    undefined,
    undefined,
    undefined,
    board.get().variantSets!.map((v) => (v.id === setId ? updated : v)),
  );
}
export function removeVariant(board: Board, id: string) {
  const item = editable(index(board), id);
  if (!item.variantSet) throw Error('Choose a variant.');
  board.update(id, { variantSet: undefined, variantValues: undefined });
}
export function dissolveVariantSet(board: Board, setId: string) {
  definition(board, setId);
  const items = index(board);
  const changes = board
    .query({ variantSet: setId })
    .map((s) => ({ ...editable(items, s.id), variantSet: undefined, variantValues: undefined }));
  board.edit(
    changes,
    [],
    undefined,
    undefined,
    undefined,
    undefined,
    board.get().variantSets!.filter((s) => s.id !== setId),
  );
}
export function duplicateVariant(board: Board, id: string) {
  const source = editable(index(board), id);
  if (!source.variantSet || !source.variantValues || source.group)
    throw Error('Choose an ungrouped variant.');
  const family = board.query({ variantSet: source.variantSet });
  const siblings = family.filter((s) => s.parent === source.parent && s.page === source.page);
  const taken = new Set(family.map((v) => v.variantValues![0]));
  let i = 2;
  while (taken.has('Variant ' + i)) i++;
  const next = uid();
  board.edit([
    {
      ...source,
      id: next,
      variantValues: ['Variant ' + i, ...source.variantValues.slice(1)],
      x: Math.max(...siblings.map((s) => s.x + s.width)) + 24,
      z: Date.now(),
      style: undefined,
      textStyle: undefined,
      locked: undefined,
    },
  ]);
  return next;
}
export function availableVariants(board: Board, setId: string) {
  const items = index(board);
  return board
    .query({ variantSet: setId })
    .filter((s) => s.library && !s.hidden && !ancestors(s, items).some((v) => v.hidden));
}
// Only use exact matches. Concurrent creation of identical combinations must
// stay editable, without silently choosing one designer's master over another.
export function switchVariant(board: Board, ids: readonly string[], patch: Readonly<Record<string, string>>) {
  board.switchVariant(ids, patch);
}
export function resolveSwitch(board: Board, ids: readonly string[], patch: Readonly<Record<string, string>>) {
  const items = index(board);
  const changes: { id: string; set: string; fields: [number, string][] }[] = [];
  const catalogs = new Map<string, Map<string, Shape | null>>();
  for (const id of new Set(ids)) {
    const instance = editable(items, id);
    const master = instance.instanceOf && items.get(instance.instanceOf);
    if (!master || !master.variantSet || !master.variantValues)
      throw Error('Choose an instance from a component set.');
    const set = definition(board, master.variantSet);
    if (Object.keys(patch).some((k) => !set.axes.includes(k))) throw Error('Unknown variant property.');
    const desired = set.axes.map((key, i) =>
      Object.hasOwn(patch, key) ? patch[key] : master.variantValues![i],
    );
    let catalog = catalogs.get(set.id);
    if (!catalog) {
      catalog = new Map();
      for (const source of availableVariants(board, set.id)) {
        const key = JSON.stringify(source.variantValues);
        catalog.set(key, catalog.has(key) ? null : source);
      }
      catalogs.set(set.id, catalog);
    }
    const target = catalog.get(JSON.stringify(desired));
    if (target === null)
      throw Error(
        'Multiple components have these values. Choose a specific component or edit its properties.',
      );
    if (!target) throw Error('No visible variant has this combination.');
    if (target.id !== master.id || hasVariantConflict(instance))
      changes.push({
        id,
        set: set.id,
        fields: desired.flatMap((v, i) =>
          v === master.variantValues![i] && !hasVariantConflict(instance) ? [] : [[i, v] as [number, string]],
        ),
      });
  }
  return changes;
}
