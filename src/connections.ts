import {
  maxBoardShapes,
  validate,
  checkRelations,
  validPort,
  samePort,
  type ConnectionPort,
  ancestors,
  firstSheet,
  foldedTopics,
  wire,
  type Shape,
} from './contract';
import type { Board } from './model';
import { patterns } from './connector';

export const validWireDash = (dash: Shape['dash']) =>
  dash === undefined || (typeof dash === 'string' && Object.hasOwn(patterns, dash));

export const validBranchLabel = (text: string) => Array.from(text.trim()).length <= 25;

export type ConnectionContext = {
  /** Text on the proposed connector, omitted when blank. */
  label?: string;
  /** Effective path for the proposed connection, including the default for older documents. */
  routing?: Shape['routing'];
  /** Effective stroke pattern, including the default for a plain wire. */
  dash?: Shape['dash'];
  source: Readonly<Shape>;
  target: Readonly<Shape>;
  /** Explicit appearance of the new edge when planning a sequence or batch. */
  stroke?: Shape['stroke'];
  weight?: Shape['weight'];
  startTip?: Shape['startTip'];
  endTip?: Shape['endTip'];
  /** Other diagram edges on this page, excluding the one being changed. */
  wires: readonly Readonly<Shape>[];
  previous?: Readonly<Shape>;
  /** Proposed endpoint sides after retargeting or reversal. */
  fromPort?: ConnectionPort;
  toPort?: ConnectionPort;
};
export type ConnectionRule = (context: ConnectionContext) => string | undefined;
export type ConnectionResult = { ok: true; edge: Shape } | { ok: false; reason: string };

export function connectionProblem(rule: ConnectionRule, proposal: ConnectionContext) {
  try {
    // A callback must never mutate a live board through the proposal.
    const problem = rule(structuredClone(proposal));
    if (problem !== undefined)
      return typeof problem === 'string' && problem.trim() ? problem : 'Connection rejected.';
  } catch {
    return 'Could not check the connection rule.';
  }
}

/** Create, reverse or retarget a diagram wire in a single undo step.
 * Pass a fresh shape in place of a target ID to insert it together with a new wire. */
export function connectShapes(
  board: Board,
  from: string,
  destination: string | Shape,
  options: {
    edgeId?: string;
    /** A new connection may carry a short caption in the same undo step. */
    label?: string;
    rule?: ConnectionRule;
    routing?: Shape['routing'];
    dash?: Shape['dash'];
    autoRoute?: boolean;
    /** Pass null to release an existing side back to automatic placement. */
    fromPort?: ConnectionPort | null;
    toPort?: ConnectionPort | null;
  } = {},
): ConnectionResult {
  const data = board.get();
  const ids = new Map(data.shapes.map((s) => [s.id, s]));
  const source = ids.get(from);
  const target = typeof destination === 'string' ? ids.get(destination) : structuredClone(destination);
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
  const to = target.id;
  const creating = typeof destination !== 'string';
  if (options.label !== undefined && (typeof options.label !== 'string' || !validBranchLabel(options.label)))
    return reject('Keep new choice labels to 25 characters or fewer.');
  if (options.label !== undefined && options.edgeId !== undefined)
    return reject('Edit the existing connector label separately.');
  const label = options.label?.trim().replace(/\s+/gu, ' ');
  if (options.edgeId === undefined && data.shapes.length + (creating ? 2 : 1) > maxBoardShapes)
    return reject('The board has no room for this connection.');
  if (creating) {
    if (options.edgeId !== undefined || ids.has(to))
      return reject('Choose a new target and a new connection.');
    try {
      validate({ version: 1, title: data.title, shapes: [target] });
      ids.set(to, target);
      checkRelations(ids, data.pages, data.textStyles, data.variantSets, data.colorModes, data.variables);
    } catch {
      return reject('Choose a valid new object.');
    }
  }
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
  if ([options.fromPort, options.toPort].some((side) => side != null && !validPort(side)))
    return reject('Choose a valid connection side.');
  const reversed = previous?.from === to && previous.to === from;
  const fromPort =
    options.fromPort !== undefined
      ? (options.fromPort ?? undefined)
      : reversed
        ? previous.toPort
        : previous?.from === from
          ? previous.fromPort
          : undefined;
  const toPort =
    options.toPort !== undefined
      ? (options.toPort ?? undefined)
      : reversed
        ? previous.fromPort
        : previous?.to === to
          ? previous.toPort
          : undefined;
  if (!previous && options.routing !== undefined && !['curve', 'straight', 'elbow'].includes(options.routing))
    return reject('Choose a valid connector path.');
  if (!previous && !validWireDash(options.dash)) return reject('Choose a valid line pattern.');
  const dash = (previous ? previous.dash : options.dash) ?? 'solid';
  if (options.rule) {
    const wires = data.shapes.filter((s) => s.kind === 'wire' && s !== previous && page(s) === page(source));
    const problem = connectionProblem(options.rule, {
      source,
      target,
      previous,
      wires,
      fromPort,
      toPort,
      label: previous?.text || label || undefined,
      dash,
      routing: previous ? previous.routing ?? 'curve' : options.routing ?? 'curve',
    });
    if (problem) return reject(problem);
    if (board.get() !== data) return reject('Board changed. Try connecting again.');
  }
  const edge = previous ? { ...previous, from, to } : wire(source, target, options.routing);
  if (!previous && dash !== 'solid') edge.dash = dash;
  if (label) edge.text = label;
  if (!previous && options.autoRoute) edge.autoRoute = true;
  if (fromPort) edge.fromPort = typeof fromPort === 'object' ? { ...fromPort } : fromPort;
  else delete edge.fromPort;
  if (toPort) edge.toPort = typeof toPort === 'object' ? { ...toPort } : toPort;
  else delete edge.toPort;
  if (reversed) {
    if (previous.waypoints) edge.waypoints = [...previous.waypoints].reverse();
    if (previous.labelPercent !== undefined) edge.labelPercent = 100 - previous.labelPercent;
  }
  if (
    previous?.from !== from ||
    previous?.to !== to ||
    !samePort(previous.fromPort, fromPort) ||
    !samePort(previous.toPort, toPort)
  )
    board.edit(creating ? [target, edge] : [edge]);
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
