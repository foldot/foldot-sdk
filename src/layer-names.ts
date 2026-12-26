import { ancestors, firstSheet, foldedTopics, type Shape } from './contract';
import type { Board } from './model';
import { projectScene } from './projection';
import { visualOrder } from './sequence';
import { matchPrototypeLayers } from './smart-animate';

type NamingOrder = 'selection' | 'rows' | 'columns' | 'layers';
type NamePattern = { pattern: string; find?: never; replacement?: never };
type NameReplacement = { find: string; replacement: string; pattern?: never };
export type LayerNameOptions = (NamePattern | NameReplacement) & {
  order?: NamingOrder;
  reverse?: boolean;
  start?: number;
  restartPerParent?: boolean;
};
type Failure = { ok: false; reason: string };
const fail = (reason: string): Failure => ({ ok: false, reason });
const pageOf = (s: Shape) => s.page ?? firstSheet.id;
export const layerTitle = (s: Shape) => s.name?.trim() || s.text.trim() || s.kind;

// Use the player's own matching rules. A two-way link is one screen pair,
// and repeated triggers between the same screens share one set of matches.
function motionChanges(items: Shape[], next: Map<string, Shape>, ids: Map<string, Shape>) {
  const screens = new Map<string, Shape[]>();
  const links = new Map<string, [string, string]>();
  const touched = new Set<string>();
  for (const s of items) {
    if (s.kind === 'wire' || s.kind === 'comment' || s.hidden) continue;
    const chain = ancestors(s, ids);
    const owner = chain.at(-1) ?? s;
    if (owner.kind !== 'frame' || chain.some((p) => p.hidden)) continue;
    const children = screens.get(owner.id) ?? [];
    children.push(s);
    screens.set(owner.id, children);
    if (next.has(s.id)) touched.add(owner.id);
    if (!s.to || s.interaction?.action !== 'navigate' || s.interaction.transition.effect !== 'smart')
      continue;
    for (const id of [s.to, s.condition?.otherwise]) {
      const dest = id && ids.get(id);
      if (!dest || dest.hidden) continue;
      const parents = ancestors(dest, ids);
      const target = parents.at(-1) ?? dest;
      if (
        target.kind !== 'frame' ||
        target.gradient ||
        parents.some((p) => p.hidden) ||
        owner.id === target.id
      )
        continue;
      const pair: [string, string] = owner.id < target.id ? [owner.id, target.id] : [target.id, owner.id];
      links.set(JSON.stringify(pair), pair);
    }
  }
  const results = [];
  for (const [from, to] of links.values()) {
    if (!touched.has(from) && !touched.has(to)) continue;
    const left = screens.get(from),
      right = screens.get(to);
    if (!left || !right) continue;
    const pair = [...left, ...right];
    const matches = (layers: Shape[]) =>
      new Set(matchPrototypeLayers(layers, from, to).map((m) => JSON.stringify([m.from.id, m.to.id])));
    const before = matches(pair),
      after = matches(pair.map((s) => next.get(s.id) ?? s));
    const lost = [...before].filter((k) => !after.has(k)).length;
    results.push({
      from,
      to,
      before: before.size,
      after: after.size,
      lost,
      gained: after.size - before.size + lost,
    });
  }
  return results;
}

/** Preview author-only layer names. Pattern tokens are expanded in one
 * pass, and replacement text is always literal. Visible text is untouched. */
export function planLayerNames(board: Board, selection: readonly string[], options: LayerNameOptions) {
  if (!options || typeof options !== 'object') return fail('Enter a name or pattern.');
  const base = board.get();
  const { order = 'rows', reverse = false, start = 1, restartPerParent = false } = options;
  if (typeof reverse !== 'boolean' || typeof restartPerParent !== 'boolean')
    return fail('Choose a naming order.');
  if (!['selection', 'rows', 'columns', 'layers'].includes(order)) return fail('Choose a naming order.');
  if (!Number.isSafeInteger(start) || start < 0 || start > Number.MAX_SAFE_INTEGER - selection.length)
    return fail('Start with a nonnegative whole number.');
  const literal = options.find !== undefined;
  if (literal) {
    if (
      typeof options.find !== 'string' ||
      !options.find.length ||
      typeof options.replacement !== 'string' ||
      options.pattern !== undefined
    )
      return fail('Enter the exact text to find.');
  } else if (
    options.replacement !== undefined ||
    typeof options.pattern !== 'string' ||
    !options.pattern.trim()
  )
    return fail('Enter a name or pattern.');
  if (!selection.length || new Set(selection).size !== selection.length)
    return fail('Select distinct layers on one page.');
  const ids = new Map(base.shapes.map((s) => [s.id, s]));
  const first = ids.get(selection[0]);
  if (!first) return fail('A layer is no longer available.');
  const items = base.shapes.filter((s) => pageOf(s) === pageOf(first));
  const folded = foldedTopics(items);
  const chosen = [];
  for (const id of selection) {
    const layer = ids.get(id);
    if (!layer || pageOf(layer) !== pageOf(first) || layer.kind === 'wire' || layer.kind === 'comment')
      return fail('Select layers on the same page.');
    if (folded.has(id) || [layer, ...ancestors(layer, ids)].some((s) => s.locked || s.hidden))
      return fail('Show and unlock the selected layers and their frames first.');
    chosen.push(layer);
  }
  const selected = new Set(selection);
  let sequence: Shape[];
  if (order === 'selection') sequence = chosen;
  else if (order === 'layers') sequence = items.filter((s) => selected.has(s.id)).reverse();
  else {
    const nodes = projectScene(items).filter((s) => selected.has(s.id));
    // A tall layer in one frame must not set the row breaks in another.
    if (restartPerParent) {
      const groups = new Map<string | undefined, Shape[]>();
      for (const node of nodes) {
        if (!groups.has(node.parent)) groups.set(node.parent, []);
        groups.get(node.parent)!.push(node);
      }
      sequence = [...groups.values()].flatMap((group) => visualOrder(group, order));
    } else sequence = visualOrder(nodes, order);
  }
  if (reverse) sequence.reverse();
  const counters = new Map<string | undefined, number>();
  const next = new Map<string, Shape>();
  const rows = [];
  for (const layer of sequence) {
    const s = ids.get(layer.id)!;
    const parent = s.parent ? layerTitle(ids.get(s.parent)!) : undefined;
    const key = restartPerParent ? s.parent : undefined;
    const num = counters.get(key) ?? start;
    counters.set(key, num + 1);
    const before = layerTitle(s);
    if (literal && options.replacement!.trim().length > 160 && before.includes(options.find!))
      return fail('Keep each new name between 1 and 160 characters.');
    const after = literal
      ? before.replaceAll(options.find!, () => options.replacement!).trim()
      : options
          .pattern!.replace(/\{(name|text|type|parent|n{1,6})\}/g, (_, token: string) => {
            switch (token) {
              case 'name':
                return before;
              case 'text':
                return s.text.trim();
              case 'type':
                return s.kind;
              case 'parent':
                return parent ?? '';
              default:
                return String(num).padStart(token.length, '0');
            }
          })
          .trim();
    const changed = literal ? after !== before : s.name !== after;
    if (changed && (!after || after.length > 160))
      return fail('Keep each new name between 1 and 160 characters.');
    if (changed) next.set(s.id, { ...s, name: after });
    rows.push({ id: s.id, before, after, parent, changed, duplicate: false });
  }
  // Count final sibling names together. Swapping two valid names is safe.
  const counts = new Map<string, number>();
  const nameKey = (s: Shape) => JSON.stringify([s.parent, s.name?.trim()]);
  for (const layer of items) {
    const s = next.get(layer.id) ?? layer;
    if (!s.name?.trim() || s.hidden || s.kind === 'wire' || s.kind === 'comment') continue;
    const key = nameKey(s);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  for (const row of rows) {
    const s = next.get(row.id);
    if (s) row.duplicate = (counts.get(nameKey(s)) ?? 0) > 1;
  }
  return {
    ok: true as const,
    rows,
    changed: next.size,
    duplicates: rows.filter((row) => row.duplicate).length,
    motion: motionChanges(items, next, ids),
    apply() {
      if (board.get() !== base) return fail('The board changed. Refresh and review the names again.');
      if (next.size) board.edit([...next.values()]);
      return { ok: true as const };
    },
  };
}
