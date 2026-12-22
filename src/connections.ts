import { ancestors, firstSheet, foldedTopics, wire, type Shape } from './contract';
import type { Board } from './model';

export type ConnectionContext = {
  source: Readonly<Shape>;
  target: Readonly<Shape>;
  /** Other diagram edges on this page, excluding the one being changed. */
  wires: readonly Readonly<Shape>[];
  previous?: Readonly<Shape>;
};
export type ConnectionRule = (context: ConnectionContext) => string | undefined;
export type ConnectionResult = { ok: true; edge: Shape } | { ok: false; reason: string };

/** Create, reverse or retarget a diagram wire in a single undo step. */
export function connectShapes(
  board: Board,
  from: string,
  to: string,
  options: { edgeId?: string; rule?: ConnectionRule; routing?: Shape['routing']; autoRoute?: boolean } = {},
): ConnectionResult {
  const data = board.get();
  const ids = new Map(data.shapes.map((s) => [s.id, s]));
  const source = ids.get(from),
    target = ids.get(to);
  const previous = options.edgeId === undefined ? undefined : ids.get(options.edgeId);
  const page = (s: Shape) => s.page ?? firstSheet.id;
  const reject = (reason: string): ConnectionResult => ({ ok: false, reason });
  if (
    !source ||
    !target ||
    source === target ||
    page(source) !== page(target) ||
    [source, target].some((s) => s.kind === 'wire' || s.kind === 'comment')
  )
    return reject('Choose two different objects on the same page.');
  if (
    options.edgeId !== undefined &&
    (!previous ||
      previous.kind !== 'wire' ||
      previous.locked ||
      previous.hidden ||
      page(previous) !== page(source))
  )
    return reject('This connector is unavailable.');
  const folded = foldedTopics(data.shapes);
  if (
    [source, target].some(
      (s) => folded.has(s.id) || [s, ...ancestors(s, ids)].some((a) => a.hidden || a.locked),
    )
  )
    return reject('Choose visible, unlocked objects.');
  if (options.rule) {
    const wires = data.shapes.filter((s) => s.kind === 'wire' && s !== previous && page(s) === page(source));
    try {
      // The callback cannot mutate a live board through the proposed connection.
      const problem = options.rule(structuredClone({ source, target, previous, wires }));
      if (problem !== undefined)
        return reject(typeof problem === 'string' && problem.trim() ? problem : 'Connection rejected.');
    } catch {
      return reject('Could not check the connection rule.');
    }
    if (board.get() !== data) return reject('Board changed. Try connecting again.');
  }
  const edge = previous ? { ...previous, from, to } : wire(source, target, options.routing);
  if (!previous && options.autoRoute) edge.autoRoute = true;
  if (previous?.from === to && previous.to === from) {
    if (previous.waypoints) edge.waypoints = [...previous.waypoints].reverse();
    if (previous.labelPercent !== undefined) edge.labelPercent = 100 - previous.labelPercent;
  }
  if (previous?.from !== from || previous?.to !== to) board.edit([edge]);
  return { ok: true, edge };
}

/** Would the proposed directed edge close a loop? Handles pre-existing cycles. */
export function createsCycle({ source, target, wires }: ConnectionContext) {
  const next = new Map<string, string[]>();
  for (const w of wires) {
    if (!w.from || !w.to) continue;
    if (!next.has(w.from)) next.set(w.from, []);
    next.get(w.from)!.push(w.to);
  }
  const seen = new Set([target.id]);
  for (const id of seen) {
    if (id === source.id) return true;
    for (const to of next.get(id) ?? []) seen.add(to);
  }
  return false;
}
