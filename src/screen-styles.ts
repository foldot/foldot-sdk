import { ancestors, descendants, frameColorMode, type DocumentData, type Shape } from './contract';
import type { Board } from './model';
import { appearanceOverrides, type AppearanceField } from './screen-design';
import { layerTitle } from './layer-names';

/** Resolve named paints in the receiving screen's color mode, as the document does. */
export function designValue(
  data: DocumentData,
  index: ReadonlyMap<string, Shape>,
  item: Shape,
  source: Shape,
  field: AppearanceField,
) {
  if (source.style && data.colorModes?.length && field === (item.kind === 'text' ? 'ink' : 'fill')) {
    const mode = frameColorMode(item, index);
    const values = data.colorModes.find((m) => m.id === mode)?.values;
    const fill =
      values && Object.hasOwn(values, source.style)
        ? values[source.style]
        : data.styles?.find((style) => style.id === source.style)?.fill;
    if (fill) return fill;
  }
  return source[field];
}

export function appearanceValue(field: AppearanceField, value: Shape[AppearanceField]) {
  if (field === 'opacity') return +(100 * Number(value ?? 1)).toFixed(2) + '%';
  if (field === 'bold' || field === 'fitText' || field === 'outline') return value ? 'On' : 'Off';
  if (typeof value === 'object')
    return (value.type === 'radial' ? 'Radial' : value.angle + '°') + ' ' + value.color;
  if (value === undefined) return 'Default';
  if (field === 'letterSpacing' || field === 'lineHeight') return +(Number(value) * 100).toFixed(2) + '%';
  return String(value);
}

export type ScreenStyleChange = Readonly<{
  id: string;
  screen: string;
  layer: string;
  label: string;
  field: AppearanceField;
  current: Shape[AppearanceField];
  design: Shape[AppearanceField];
  blocked?: string;
}>;

/** Review local styles across all visible top-level copies of one frame.
 * Only explicitly selected fields reconnect. Reject stale batches as a unit. */
export function reviewScreenStyles(board: Board, frameId: string) {
  const data = board.get();
  const items = data.shapes;
  const index = new Map(items.map((s) => [s.id, s]));
  const frame = index.get(frameId);
  const original = frame && index.get(frame.instanceOf ?? frame.id);
  if (
    !frame ||
    frame.kind !== 'frame' ||
    frame.hidden ||
    frame.parent ||
    !original ||
    original.kind !== 'frame' ||
    original.hidden ||
    original.parent ||
    original.instanceOf
  )
    throw Error('Choose a visible design or linked screen.');
  const screens = items.filter(
    (s) => s.kind === 'frame' && !s.hidden && !s.parent && s.instanceOf === original.id,
  );
  if (!screens.length) throw Error('This design has no visible linked screens.');
  const originals = descendants(items, [original.id]);
  const members = new Map(screens.map((s) => [s.id, [] as Shape[]]));
  const owners = new Map<string, string>();
  const changes: ScreenStyleChange[] = [];
  for (const item of items) {
    if (item.kind === 'wire' || item.kind === 'comment') continue;
    const parents = ancestors(item, index);
    const screen = parents.at(-1) ?? item;
    const group = members.get(screen.id);
    if (!group) continue;
    group.push(item);
    owners.set(item.id, screen.id);
    if (!item.instanceOf || !originals.has(item.instanceOf) || item.hidden || parents.some((p) => p.hidden))
      continue;
    const source = index.get(item.instanceOf)!;
    if (source.hidden || ancestors(source, index).some((p) => p.hidden)) continue;
    const blocked =
      item.locked || parents.some((p) => p.locked)
        ? 'Locked'
        : item.designChange
          ? 'Review layer first'
          : undefined;
    for (const field of appearanceOverrides(item)) {
      changes.push({
        id: item.id + ':' + field,
        screen: screen.id,
        layer: item.id,
        field,
        label: layerTitle(item).replace(/\s+/g, ' ').slice(0, 160),
        current: item[field],
        design: designValue(data, index, item, source, field),
        blocked,
      });
    }
  }
  for (const edge of items) {
    if (edge.kind !== 'wire') continue;
    const screen = owners.get(edge.from!);
    if (screen && screen === owners.get(edge.to!)) members.get(screen)!.push(edge);
  }
  const byId = new Map(changes.map((c) => [c.id, Object.freeze(c)]));
  function stage(selected: readonly string[], screen?: string) {
    const edits = new Map<string, Shape>();
    for (const id of new Set(selected)) {
      const row = byId.get(id);
      if (!row || row.blocked) throw Error('Choose available style changes.');
      if (screen && row.screen !== screen) continue;
      const layer = edits.get(row.layer) ?? index.get(row.layer)!;
      const next = { ...layer, overrides: layer.overrides?.filter((key) => key !== row.field) };
      // Board.edit resolves inherited fields after the override keys are removed.
      // For the local preview resolve only the requested changes here.
      if (screen) {
        if (row.design === undefined) delete next[row.field];
        else Object.assign(next, { [row.field]: row.design });
      }
      edits.set(row.layer, next);
    }
    return edits;
  }
  return {
    original,
    screens,
    changes,
    preview(screenId: string, selected: readonly string[]) {
      const before = members.get(screenId);
      if (!before) throw Error('Choose a linked screen from this review.');
      const edits = stage(selected, screenId);
      return { before, after: before.map((s) => edits.get(s.id) ?? s) };
    },
    apply(selected: readonly string[]) {
      if (board.get() !== data) throw Error('The board changed. Refresh before resetting styles.');
      const edits = stage(selected);
      if (edits.size) board.edit([...edits.values()]);
      return edits.size;
    },
  };
}
