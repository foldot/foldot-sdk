import { firstSheet, type Shape } from './contract';
import { prototypeSource } from './storyboard';

export type ConnectionScope = 'all' | 'upstream' | 'downstream' | 'neighbors' | 'between';
export type ConnectedSelection = {
  /** Eligible step IDs in layer order. */
  ids: string[];
  /** Connector IDs, separate from the step selection. */
  wires: string[];
  /** Minimum number of connectors for the between scope. */
  distance?: number;
};
type Adjacency = Map<string, string[]>;
function add(map: Adjacency, from: string, to: string) {
  const next = map.get(from);
  if (next) next.push(to);
  else map.set(from, [to]);
}
function distances(starts: string[], adjacency: Adjacency, limit = Infinity) {
  const distances = new Map(starts.map((s) => [s, 0]));
  for (const [id, d] of distances) {
    if (d >= limit) continue;
    for (const next of adjacency.get(id) ?? []) if (!distances.has(next)) distances.set(next, d + 1);
  }
  return distances;
}

/** Build only when a command needs a traversal. This index belongs to one
 * immutable board revision. Locked and hidden layers are boundaries. */
export function connectionIndex(shapes: readonly Shape[], start: string) {
  const ids = new Map(shapes.map((s) => [s.id, s]));
  const page = ids.get(start)?.page ?? firstSheet.id;
  const steps = new Map<string, Shape>();
  const links: Shape[] = [];
  const forward: Adjacency = new Map(),
    back: Adjacency = new Map(),
    both: Adjacency = new Map();
  for (const s of shapes)
    if ((s.page ?? firstSheet.id) === page && prototypeSource(s, ids)) steps.set(s.id, s);
  for (const s of shapes) {
    if (
      s.kind !== 'wire' ||
      s.hidden ||
      s.locked ||
      (s.page ?? firstSheet.id) !== page ||
      !s.from ||
      !s.to ||
      !steps.has(s.from) ||
      !steps.has(s.to)
    )
      continue;
    links.push(s);
    add(forward, s.from, s.to);
    add(back, s.to, s.from);
    add(both, s.from, s.to);
    add(both, s.to, s.from);
  }
  function select(seeds: readonly string[], scope: ConnectionScope): ConnectedSelection {
    const starts = [...new Set(seeds)];
    const empty = { ids: [], wires: [] };
    if (!starts.length || starts.some((s) => !steps.has(s))) return empty;
    if (scope === 'between') {
      if (starts.length !== 2) return empty;
      const left = distances([starts[0]], both);
      const distance = left.get(starts[1]);
      if (distance === undefined) return empty;
      const right = distances([starts[1]], both, distance);
      const selected = [...steps.keys()].filter(
        (id) => (left.get(id) ?? Infinity) + (right.get(id) ?? Infinity) === distance,
      );
      const along = (x: string, y: string) =>
        (left.get(x) ?? Infinity) + (right.get(y) ?? Infinity) + 1 === distance;
      const wires = links.filter((s) => along(s.from!, s.to!) || along(s.to!, s.from!)).map((s) => s.id);
      return { ids: selected, wires, distance };
    }
    if (!['all', 'upstream', 'downstream', 'neighbors'].includes(scope)) return empty;
    const found = distances(
      starts,
      scope === 'upstream' ? back : scope === 'downstream' ? forward : both,
      scope === 'neighbors' ? 1 : Infinity,
    );
    const wires = links
      .filter(
        (w) =>
          found.has(w.from!) &&
          found.has(w.to!) &&
          (scope !== 'neighbors' || found.get(w.from!) === 0 || found.get(w.to!) === 0),
      )
      .map((s) => s.id);
    return { ids: [...steps.keys()].filter((id) => found.has(id)), wires };
  }
  return { steps, select };
}

/** Trace editable diagram connectors on the seeds' page, without writing
 * selection, viewport or document state. Between keeps all equally short
 * paths in either direction, including parallel wires. */
export function connectedSelection(
  shapes: readonly Shape[],
  seeds: readonly string[],
  scope: ConnectionScope = 'all',
): ConnectedSelection {
  if (!seeds.length) return { ids: [], wires: [] };
  return connectionIndex(shapes, seeds[0]).select(seeds, scope);
}
