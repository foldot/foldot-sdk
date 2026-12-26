import { ancestors, compareShapes, firstSheet, maxBoardShapes, wire, type Shape } from './contract';
import { connectionProblem, type ConnectionRule } from './connections';
import { diagramPaths } from './connector';
import { projectScene } from './projection';
import { renderVector } from './scene';
import { prototypeSource } from './storyboard';
import { validBranchLabel } from './sequence';
import type { Board } from './model';

export type FlowChoice = { wireId?: string; target: string; label: string };
export type ChoiceRename = { wireId: string; before: string; after: string };
type Failure = { ok: false; reason: string };
const reject = (reason: string): Failure => ({ ok: false, reason });
const page = (s: Shape) => s.page ?? firstSheet.id;
const caption = (text: string) => text.trim().replace(/\s+/gu, ' ');

/** A complete ordered replacement of one step's editable outgoing connectors.
 * Omit choices for a snapshot. Omission of a wire requires explicit removal on apply.
 * Direct links, incoming links and protected layers are never edited. */
export function planFlowChoices(
  board: Board,
  sourceId: string,
  options: { choices?: readonly FlowChoice[]; rule?: ConnectionRule } = {},
) {
  const base = board.get();
  const byId = new Map(base.shapes.map((s) => [s.id, s]));
  const source = byId.get(sourceId);
  if (!source || !prototypeSource(source, byId))
    return reject('Choose an unlocked, visible note or diagram shape.');
  const items = base.shapes.filter((s) => page(s) === page(source));
  const targets = items.filter((s) => s !== source && prototypeSource(s, byId));
  const eligible = new Set(targets.map((s) => s.id));
  const wires = items.filter((s) => s.kind === 'wire');
  const outgoing = wires.filter((w) => w.from === sourceId);
  const editable = outgoing.filter((w) => !w.hidden && !w.locked && eligible.has(w.to!));
  const originals = new Map(editable.map((w) => [w.id, w]));
  const rows = options.choices ?? editable.map((w) => ({ wireId: w.id, target: w.to!, label: w.text }));
  const keep = new Set<string>();
  const proposed: Shape[] = [];
  const newLinks: Shape[] = [];
  const renames: ChoiceRename[] = [];
  const { rule } = options;
  const hidden = new Set(outgoing.filter((w) => w.hidden).map((w) => w.to));
  const fixed = outgoing.filter((w) => !w.hidden && !originals.has(w.id) && eligible.has(w.to!));
  for (const row of rows) {
    if (!eligible.has(row.target))
      return reject('Choose a different, visible and unlocked destination on this page.');
    const old = row.wireId === undefined ? undefined : originals.get(row.wireId);
    if (row.wireId !== undefined && (!old || keep.has(row.wireId)))
      return reject('A connector is missing, locked or repeated.');
    if (old) keep.add(old.id);
    const relink = old?.to !== row.target;
    if (relink && hidden.has(row.target))
      return reject('A connector to this destination is hidden. Show it before adding another.');
    const renamed = old?.text !== row.label;
    if (renamed && (typeof row.label !== 'string' || !validBranchLabel(row.label)))
      return reject('Keep new choice labels to 25 characters or fewer.');
    const text = renamed ? caption(row.label) : row.label;
    const edge = old
      ? { ...old, text, to: row.target }
      : { ...wire(source, byId.get(row.target)!, 'curve'), autoRoute: true, text };
    if (old && relink) delete edge.toPort;
    if (old && renamed) {
      delete edge.marks;
      if (!relink) {
        const fallback = caption(byId.get(row.target)!.text);
        const before = caption(old.text) || fallback,
          after = text || fallback;
        if (before && after && before !== after) renames.push({ wireId: old.id, before, after });
      }
    }
    if (relink) newLinks.push(edge);
    proposed.push(edge);
  }
  // Existing duplicate or blank links may be present on older boards.
  // Reject a new ambiguity without forcing a rewrite of unrelated links.
  const groups = new Map<string, { seen: Set<string>; ambiguous: boolean; edited: boolean }>();
  for (const edge of [...fixed, ...proposed]) {
    const target = edge.to!;
    const group = groups.get(target) ?? { seen: new Set<string>(), ambiguous: false, edited: false };
    const value = caption(edge.text);
    if (group.seen.has(value) || (!value && group.seen.size) || group.seen.has('')) group.ambiguous = true;
    group.seen.add(value);
    const original = byId.get(edge.id);
    if (original?.to !== target || original.text !== edge.text) group.edited = true;
    if (group.edited && (group.ambiguous || (source.to === target && group.seen.has(''))))
      return reject('Give parallel choices to the same step different labels.');
    groups.set(target, group);
  }
  const removed = editable.filter((w) => !keep.has(w.id)).map((w) => w.id);
  const gone = new Set(removed);
  if (items.some((s) => s.anchor && gone.has(s.anchor)))
    return reject('Move attached comments before removing a connector.');
  if (base.shapes.length - editable.length + proposed.length > maxBoardShapes)
    return reject('This board has no room for the new choices.');
  if (proposed.some((w, i) => i > 0 && compareShapes(proposed[i - 1], w) >= 0)) {
    const z = Date.now();
    proposed.forEach((w, i) => (w.z = z + i));
  }
  const edits = proposed.filter((w) => {
    const old = originals.get(w.id);
    return !old || old.z !== w.z || old.to !== w.to || old.text !== w.text;
  });
  const all = wires
    .filter((w) => !originals.has(w.id))
    .concat(proposed)
    .sort(compareShapes);
  return {
    ok: true as const,
    choices: proposed.map((w) => ({
      wireId: originals.has(w.id) ? w.id : undefined,
      target: w.to!,
      label: w.text,
    })),
    targets: targets.map((s) => s.id),
    protectedCount: fixed.length + Number(!!source.to),
    removed: [...removed],
    changed: edits.length + removed.length,
    previewSVG() {
      const world = new Map(
        projectScene(items.filter((s) => s.kind !== 'wire' && s.kind !== 'comment')).map((s) => [s.id, s]),
      );
      const routes = diagramPaths(all, world, (s) => !s.hidden && !ancestors(s, world).some((a) => a.hidden));
      const keep = new Set(proposed.map((s) => s.id));
      for (const id of routes.keys()) if (!keep.has(id)) routes.delete(id);
      const ids = new Set([sourceId, ...proposed.map((w) => w.to!)]);
      const cards = Array.from(ids, (id) => ({ ...world.get(id)!, parent: undefined }));
      return renderVector([...cards, ...proposed], routes).svg;
    },
    apply({ allowRemoval = false } = {}) {
      const stale = () => reject('The board changed. Reload the choices before saving.');
      if (board.get() !== base) return stale();
      if (removed.length && !allowRemoval) return reject('Confirm removal of the omitted connectors.');
      if (rule)
        for (const edge of newLinks) {
          const reason = connectionProblem(rule, {
            routing: edge.routing ?? 'curve',
            dash: edge.dash ?? 'solid',
            label: edge.text || undefined,
            source,
            target: byId.get(edge.to!)!,
            previous: originals.get(edge.id),
            wires: all.filter((w) => w.id !== edge.id),
            fromPort: edge.fromPort,
            toPort: edge.toPort,
          });
          if (reason) return reject(reason);
          if (board.get() !== base) return stale();
        }
      try {
        if (edits.length || removed.length) board.edit(edits, removed);
      } catch {
        return reject('Could not save choices. Check the board and try again.');
      }
      return { ok: true as const, renames: structuredClone(renames) };
    },
  };
}
