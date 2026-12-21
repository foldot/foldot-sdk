import { LoroDoc, LoroMap, UndoManager } from 'loro-crdt/base64';
type RecordValue = Record<string, unknown>;
const geometry = ['x', 'y', 'width', 'height', 'angle'];
const record = (v: unknown): v is RecordValue => !!v && typeof v === 'object' && !Array.isArray(v);
// Loro maps and JSON storage may enumerate the same fields in different orders.
// Only arrays have meaningful order (e.g. scene layers and stroke points).
function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((item, i) => equal(item, b[i]));
  }
  if (!record(a) || !record(b)) return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.prototype.hasOwnProperty.call(b, key) && equal(a[key], b[key]))
  );
}

type CounterRange = { start: number; end: number };

/**
 * The wire format stores a transform atomically. A collaborator can update
 * a different coordinate of that transform before we undo it. Keep Loro's
 * grouping and text undo, but invert only the original author's coordinates.
 */
export function createHistory(doc: LoroDoc) {
  const repair = 'geometry-repair';
  let popped: CounterRange | undefined;
  const manager = new UndoManager(doc, {
    mergeInterval: 0,
    maxUndoSteps: 100,
    excludeOriginPrefixes: [repair],
    onPop(_undo, meta, range) {
      popped = (meta.value as CounterRange | null) ?? range;
    },
    // A redo (or a second undo) must use the initial gesture, not the
    // intermediate inverse that also contained another editor's changes.
    onPush() {
      return { value: popped ?? null, cursors: [] };
    },
  });

  function step(redo: boolean) {
    const before = doc.frontiers();
    const changed = redo ? manager.redo() : manager.undo();
    const range = popped;
    popped = undefined;
    if (!changed || !range) return changed;
    const after = doc.frontiers();
    const previous = new Map(doc.diff(after, before, true));
    // Nested edits identify their owning shape. Root changes need full projection.
    const owners = new Set<string>();
    let geometryOnly = true;
    for (const [id, diff] of previous) {
      const path = doc.getPathToContainer(id);
      if (!path || path[0] !== 'shapes' || typeof path[1] !== 'string') {
        owners.clear();
        break;
      }
      if (
        path.length !== 2 ||
        diff.type !== 'map' ||
        Object.keys(diff.updated).length !== 1 ||
        !record(diff.updated.geometry)
      )
        geometryOnly = false;
      owners.add(path[1]);
    }
    const result = owners.size ? (geometryOnly ? { geometry: owners } : owners) : true;
    if (![...previous.values()].some((diff) => diff.type === 'map' && record(diff.updated.geometry)))
      return result;
    const peer = doc.peerIdStr;
    const first = doc.getChangeAt({ peer, counter: range.start });
    const start = first.counter === range.start ? first.deps : [{ peer, counter: range.start - 1 }];
    const end = [{ peer, counter: range.end - 1 }];
    const old = new Map(doc.diff(end, start, true));
    const next = new Map(doc.diff(start, end, true));
    for (const [id, diff] of previous) {
      if (diff.type !== 'map' || !record(diff.updated.geometry)) continue;
      const a = old.get(id),
        b = next.get(id);
      if (a?.type !== 'map' || b?.type !== 'map') continue;
      const from = redo ? a.updated.geometry : b.updated.geometry;
      const to = redo ? b.updated.geometry : a.updated.geometry;
      const map = doc.getContainerById(id);
      if (!record(from) || !record(to) || !(map instanceof LoroMap)) continue;
      const current = map.get('geometry');
      if (!record(current)) continue;
      const prior = diff.updated.geometry;
      const result = { ...current };
      for (const key of geometry) {
        if (from[key] !== to[key] && from[key] === prior[key]) continue;
        if (prior[key] === undefined) delete result[key];
        else result[key] = prior[key];
      }
      if (!equal(current, result)) map.set('geometry', result);
    }
    doc.commit({ origin: repair });
    return result;
  }
  return {
    canUndo: () => manager.canUndo(),
    canRedo: () => manager.canRedo(),
    undo: () => step(false),
    redo: () => step(true),
    free() {
      manager.free();
    },
  };
}
