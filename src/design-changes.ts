import { ancestors, compareShapes, uid, type Shape } from './contract';
import type { Board } from './model';
import { copyDesignLayer, layoutOverrides, linkedLayer } from './screen-design';
import { projectScene } from './projection';
import { frameScene } from './scene';
import { placementGeometry } from './design-overlap';

export type DesignChange = {
  id: string;
  screen: string;
  label: string;
  kind: 'add' | 'move' | 'remove';
  detail: string;
  blocked?: string;
  warning?: string;
  requires?: string;
};
type Edit = { change: DesignChange; item: Shape };
const name = (s: Shape) => s.name?.trim() || s.text.trim().slice(0, 55) || s.kind;
/** Stage changes for one or more screens of the same original. Never copy behavior. */
export function reviewDesignLayers(board: Board, screenIds: readonly string[]) {
  const base = board.get(),
    items = base.shapes;
  const byId = new Map(items.map((s) => [s.id, s]));
  const screens = [...new Set(screenIds)].map((id) => {
    const f = byId.get(id);
    if (!f || f.kind !== 'frame' || f.parent || !f.instanceOf || f.hidden)
      throw Error('Choose a visible linked screen.');
    return f;
  });
  const source = screens.length && byId.get(screens[0].instanceOf!);
  if (
    !source ||
    source.hidden ||
    source.parent ||
    source.kind !== 'frame' ||
    screens.some((f) => f.instanceOf !== source.id)
  )
    throw Error('Choose screens linked to one visible design.');
  const world = projectScene(items);
  const projected = new Map(world.map((s) => [s.id, s]));
  const originals = frameScene(world, source).filter(
    (s) =>
      s.id !== source.id && s.kind !== 'wire' && s.kind !== 'button' && s.kind !== 'embed' && !s.instanceOf,
  );
  const originalIds = new Set(originals.map((s) => s.id));
  const order = new Map(originals.map((s, i) => [s.id, i]));
  const hierarchy = [...originals].sort((a, b) => ancestors(a, byId).length - ancestors(b, byId).length);
  const references = new Set<string>();
  for (const s of items)
    for (const id of [s.from, s.to, s.condition?.otherwise, s.anchor, s.instanceOf, s.branchOf, s.parent])
      if (id) references.add(id);
  const edits: Edit[] = [];
  const geometry = placementGeometry();
  const candidates = new Map<string, { item: Shape; parent: Shape; collision?: Shape }>();
  const suggestions = new Map<string, Shape | null>();
  const current = new Map(screens.map((f) => [f.id, [] as Shape[]]));
  const owner = new Map<string, string>();
  for (const item of items) {
    if (item.kind === 'wire') continue;
    const root = ancestors(item, byId).at(-1) ?? item;
    if (!current.has(root.id)) continue;
    current.get(root.id)!.push(item);
    owner.set(item.id, root.id);
  }
  for (const item of items) {
    if (item.kind !== 'wire') continue;
    const screen = owner.get(item.from!);
    if (screen && owner.get(item.to!) === screen) current.get(screen)!.push(item);
  }
  for (const screen of screens) {
    const copies = current.get(screen.id)!;
    const matches = new Map<string, Shape>();
    const ambiguous = new Set<string>();
    const pending = new Map<string, string>();
    for (const c of copies) {
      if (!c.instanceOf) continue;
      if (matches.has(c.instanceOf)) ambiguous.add(c.instanceOf);
      matches.set(c.instanceOf, c);
    }
    const protectedLayer = (s: Shape) => [s, ...ancestors(s, byId)].some((l) => l.locked || l.hidden);
    const guard = (s: Shape, move = false) => {
      if (protectedLayer(s)) return 'Locked or hidden layer';
      if (s.storySlot || s.to || s.interaction || s.condition || s.assignment || s.displayVariable)
        return 'Prototype content or action';
      if (
        s.group ||
        s.library ||
        s.component ||
        s.branchOf ||
        s.variantSet ||
        (s.layout && s.layout !== 'free')
      )
        return 'Custom component or layout';
      if (!move && references.has(s.id)) return 'Has children, comments or references';
      if (
        move &&
        s.kind === 'frame' &&
        copies.some(
          (item) =>
            ancestors(item, byId).some((p) => p.id === s.id) &&
            (item.locked ||
              item.hidden ||
              !item.instanceOf ||
              item.storySlot ||
              layoutOverrides(item).length),
        )
      )
        return 'Contains protected layers';
    };
    // Place additions between their nearest linked siblings in paint order.
    const zAt = (original: Shape, parent: string) => {
      const i = order.get(original.id)!;
      let prev: number | undefined, next: number | undefined;
      for (let j = i - 1; j >= 0; j--) {
        const other = matches.get(originals[j].id);
        if (other?.parent === parent) {
          prev = other.z;
          break;
        }
      }
      for (let j = i + 1; j < originals.length; j++) {
        const other = matches.get(originals[j].id);
        if (other?.parent === parent) {
          next = other.z;
          break;
        }
      }
      return prev !== undefined
        ? next !== undefined && next > prev
          ? (prev + next) / 2
          : prev + 1
        : next !== undefined
          ? next - 1
          : screen.z + 1;
    };
    for (const original of hierarchy) {
      const layer = matches.get(original.id);
      if (!original.parent) continue;
      const parent = matches.get(original.parent);
      if (!parent || ambiguous.has(original.parent)) continue;
      if (layer && layer.parent === parent.id && layer.designChange !== 'moved') continue;
      if (edits.length >= 50000) throw Error('Too many layer changes. Choose fewer screens.');
      const id = uid();
      const change: DesignChange = {
        id,
        screen: screen.id,
        label: name(original),
        kind: layer ? 'move' : 'add',
        detail: 'Inside ' + name(parent),
        requires: pending.get(original.parent),
      };
      const local = copyDesignLayer(original, projected);
      const item = layer
        ? { ...layer, parent: parent.id, x: local.x, y: local.y, designChange: undefined }
        : linkedLayer(
            { ...local, id: uid(), parent: parent.id, page: screen.page, z: zAt(original, parent.id) },
            original,
            { linked: true, followLayout: !!screen.layoutLink },
          );
      if (screen.locked || protectedLayer(parent)) change.blocked = 'Locked or hidden destination';
      else if (parent.layout && parent.layout !== 'free') change.blocked = 'Custom auto layout';
      else if (layer) {
        change.blocked =
          guard(layer, true) ||
          (ancestors(parent, byId).some((p) => p.id === layer.id)
            ? 'Move would create a cycle'
            : undefined) ||
          (layoutOverrides(layer).length || ambiguous.has(original.id) || !layer.designChange
            ? 'Local placement or duplicate'
            : undefined);
        if (!change.blocked && layer.layoutLink) {
          item.width = local.width;
          item.height = local.height;
          item.angle = local.angle;
        }
      }
      if (!change.blocked) {
        const collision = copies.find(
          (c) =>
            c.id !== item.id &&
            c.parent === parent.id &&
            !c.hidden &&
            (c.storySlot || !c.instanceOf || layoutOverrides(c).length || c.to) &&
            geometry.overlap(c, item),
        );
        if (!geometry.inside(item, parent)) change.warning = 'Extends outside ' + name(parent);
        else if (collision) change.warning = 'Overlaps ' + name(collision);
        if (change.warning) candidates.set(id, { item, parent, collision });
      }
      if (!layer) {
        matches.set(original.id, item);
        pending.set(original.id, id);
      }
      edits.push({ change, item });
    }
    for (const layer of copies) {
      if (
        layer.id === screen.id ||
        !layer.designChange ||
        (layer.instanceOf && originalIds.has(layer.instanceOf))
      )
        continue;
      // Only a proven source deletion may remove a copy. A moved or hidden
      // source, an unrelated layer and a detached instance are never inferred.
      if (layer.designChange !== 'removed' || layer.instanceOf) continue;
      const blocked = guard(layer);
      edits.push({
        item: layer,
        change: {
          id: uid(),
          screen: screen.id,
          kind: 'remove',
          label: layer.hidden ? 'Hidden layer' : name(layer),
          detail: 'Removed from the design',
          blocked,
          warning: blocked ? undefined : 'Deletes this copy, including local edits',
        },
      });
    }
  }
  const defaults = new Set<string>();
  for (const { change } of edits)
    if (!change.blocked && !change.warning && (!change.requires || defaults.has(change.requires)))
      defaults.add(change.id);
  // Reserve earlier suggestions even when they are not yet selected. This
  // keeps every accepted placement stable as the reviewer changes decisions.
  function suggest(id: string) {
    const target = candidates.get(id);
    if (!target) return;
    if (!suggestions.has(id)) {
      const screen = owner.get(target.parent.id) ?? edits.find((e) => e.change.id === id)!.change.screen;
      const obstacles = [...current.get(screen)!];
      for (const e of edits)
        if (e.change.screen === screen && e.change.kind !== 'remove' && !e.change.blocked)
          obstacles.push(e.item);
      for (const e of edits) {
        if (
          e.change.screen !== screen ||
          e.item.parent !== target.item.parent ||
          !candidates.has(e.change.id)
        )
          continue;
        if (!suggestions.has(e.change.id))
          suggestions.set(e.change.id, geometry.suggest(e.item, target.parent, obstacles) ?? null);
        const placed = suggestions.get(e.change.id);
        if (placed) obstacles.push(placed);
        if (e.change.id === id) break;
      }
    }
    const placed = suggestions.get(id);
    return placed ? { x: placed.x, y: placed.y } : undefined;
  }
  function stage(selected: readonly string[], keep: readonly string[], repositioned: readonly string[]) {
    const relocate = new Set(repositioned);
    const wanted = new Set(selected),
      retained = new Set(keep),
      accepted = new Set<string>();
    const changed = new Map<string, Shape>(),
      removed = new Set<string>();
    for (const { item, change } of edits) {
      if (change.blocked) continue;
      if (wanted.has(change.id)) {
        if (change.requires && !accepted.has(change.requires))
          throw Error('Include the new parent frame first.');
        if (change.kind === 'remove') removed.add(item.id);
        else if (relocate.has(change.id)) {
          const pos = suggest(change.id);
          if (!pos) throw Error('No clear space found for ' + change.label + '.');
          const link = item.layoutLink && { ...item.layoutLink };
          if (link && pos.x !== item.x) link.x = pos.x;
          if (link && pos.y !== item.y) link.y = pos.y;
          changed.set(item.id, { ...item, ...pos, layoutLink: link });
        } else changed.set(item.id, item);
        accepted.add(change.id);
      } else if (change.kind === 'remove' && retained.has(change.id)) {
        changed.set(item.id, { ...item, designChange: undefined });
      }
    }
    return { changed, removed };
  }
  return {
    changes: edits.map((e) => ({ ...e.change })),
    selected: [...defaults],
    suggest,
    preview(
      screenId: string,
      selected: readonly string[] = [...defaults],
      repositioned: readonly string[] = [],
    ) {
      const before = current.get(screenId);
      if (!before) throw Error('Choose a reviewed screen.');
      const { changed, removed } = stage(selected, [], repositioned);
      const after = new Map(before.map((s) => [s.id, s]));
      for (const id of removed) after.delete(id);
      for (const [id, s] of changed) if (after.has(id) || (s.parent && after.has(s.parent))) after.set(id, s);
      const layers = [...after.values()].sort(compareShapes);
      const projectedLayers = new Map(projectScene(layers).map((s) => [s.id, s]));
      const highlights = [];
      for (const { change } of edits) {
        if (change.screen !== screenId) continue;
        const candidate = candidates.get(change.id);
        if (!candidate) continue;
        const parent = projectedLayers.get(candidate.parent.id);
        if (!parent) continue;
        const actual = changed.get(candidate.item.id) ?? candidate.item;
        const placed = repositioned.includes(change.id) && changed.has(candidate.item.id);
        const shared =
          !placed && candidate.collision && after.has(candidate.collision.id)
            ? geometry.overlap(actual, candidate.collision)?.regions
            : undefined;
        highlights.push({
          id: change.id,
          x: parent.x,
          y: parent.y,
          outline: geometry.outline(actual),
          regions: shared ?? [],
          placed,
        });
      }
      return structuredClone({ before, after: layers, highlights });
    },
    apply(
      selected: readonly string[] = [...defaults],
      keep: readonly string[] = [],
      repositioned: readonly string[] = [],
    ) {
      if (board.get() !== base) throw Error('The board changed. Refresh the review first.');
      const { changed, removed } = stage(selected, keep, repositioned);
      if (changed.size || removed.size) board.edit(structuredClone([...changed.values()]), [...removed]);
      return changed.size + removed.size;
    },
  };
}
