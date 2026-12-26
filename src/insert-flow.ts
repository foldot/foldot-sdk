import { ancestors, firstSheet, isDiagramKind, maxBoardShapes, validate, type Shape } from './contract';
import { connectionProblem, type ConnectionRule } from './connections';
import { diagramPaths, inletOffsets, wirePath } from './connector';
import { freeCenter, splitRoute } from './insert-step';
import type { Board } from './model';
import { autoRouting, obstacleIndex } from './obstacles';
import { projectScene } from './projection';
import { renderVector } from './scene';
import { canvasOverviewBounds } from './viewport';
import { traceWire } from './waypoints';

export type FlowCandidate = {
  /** All cards in one independent component, in layer order. */
  ids: string[];
  /** A traversal from any one of these cards reaches every step. */
  entries: string[];
  /** Steps with no outgoing wires. For a closed loop choose an exit explicitly. */
  exits: string[];
  wires: string[];
  /** Auto-layout cards and flows spanning frames can only be joined in place. */
  canMove: boolean;
};
type Rejected = { ok: false; reason: string };
export type FlowInsertion = {
  ok: true;
  entryId: string;
  cards: Shape[];
  incoming: Shape;
  outgoing: Shape[];
  shifted: boolean;
  keepPosition: boolean;
  preview: Shape[];
  previewSVG: () => string;
  apply: () => { ok: true } | Rejected;
};
const reject = (reason: string): Rejected => ({ ok: false, reason });
const pageOf = (s: Shape) => s.page ?? firstSheet.id;
function reachable(id: string, links: Map<string, string[]>, seen = new Set<string>()) {
  const queue = [id];
  seen.add(id);
  for (const key of queue)
    for (const next of links.get(key) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  return seen;
}

/** Find complete, independent flows. Include hidden and locked connections
 * in the graph so an unavailable branch can never be silently detached. */
export function connectorFlowCandidates(shapes: readonly Shape[], edge: Shape): FlowCandidate[] {
  if (edge.kind !== 'wire' || edge.locked || edge.hidden) return [];
  const page = shapes.filter((s) => pageOf(s) === pageOf(edge));
  const ids = new Map(page.map((s) => [s.id, s]));
  const a = ids.get(edge.from!),
    b = ids.get(edge.to!);
  if (!a || !b) return [];
  const unavailable = (s: Shape) =>
    s.locked || s.hidden || ancestors(s, ids).some((f) => f.locked || f.hidden);
  if (unavailable(a) || unavailable(b)) return [];
  const parents = ancestors(b, ids);
  const parent = ancestors(a, ids).find((f) => parents.includes(f));
  const forward = new Map<string, string[]>(),
    back = new Map<string, string[]>();
  const edges = new Map<string, Shape[]>();
  const invalid = new Set<string>([a.id, b.id]);
  for (const s of page) {
    if (s.kind !== 'wire') {
      if (s.to) {
        invalid.add(s.id);
        invalid.add(s.to);
      }
      if (s.condition?.otherwise) invalid.add(s.condition.otherwise);
      continue;
    }
    if (!s.from || !s.to) continue;
    if (s.hidden || s.locked) {
      invalid.add(s.from);
      invalid.add(s.to);
    }
    if (!forward.has(s.from)) {
      forward.set(s.from, []);
      edges.set(s.from, []);
    }
    if (!back.has(s.to)) back.set(s.to, []);
    forward.get(s.from)!.push(s.to);
    back.get(s.to)!.push(s.from);
    edges.get(s.from)!.push(s);
  }
  const done = new Set<string>();
  const result: FlowCandidate[] = [];
  for (const start of forward.keys()) {
    if (done.has(start)) continue;
    const component = new Set([start]);
    for (const id of component) {
      done.add(id);
      for (const next of forward.get(id) ?? []) component.add(next);
      for (const prev of back.get(id) ?? []) component.add(prev);
    }
    if (component.size < 2) continue;
    const cards = [...component].map((id) => ids.get(id));
    if (
      !cards.every(
        (s): s is Shape =>
          !!s &&
          !invalid.has(s.id) &&
          (s.kind === 'note' || isDiagramKind(s.kind)) &&
          !s.group &&
          !s.library &&
          !s.instanceOf &&
          !s.component &&
          !s.variantSet &&
          !s.storySlot &&
          !s.layoutLink &&
          !unavailable(s) &&
          !ancestors(s, ids).some((f) => f.group || f.library || f.instanceOf || f.sourceNote),
      )
    )
      continue;
    // The final unvisited start is a possible entry. Verify it, then one
    // reverse traversal yields the other entries of a cyclic source.
    let entry = start;
    const seen = new Set<string>();
    for (const id of component)
      if (!seen.has(id)) {
        entry = id;
        reachable(id, forward, seen);
      }
    if (reachable(entry, forward).size !== component.size) continue;
    const entries = reachable(entry, back);
    const members = cards.sort((a, b) => a.z - b.z).map((s) => s.id);
    const canMove =
      (!parent?.layout || parent.layout === 'free') &&
      cards.every((s) => s.parent === parent?.id || !s.parent);
    result.push({
      ids: members,
      entries: members.filter((id) => entries.has(id)),
      exits: members.filter((id) => !forward.has(id)),
      wires: members.flatMap((id) => edges.get(id)?.map((w) => w.id) ?? []),
      canMove,
    });
  }
  return result;
}

export function planConnectorFlow(
  board: Board,
  edgeId: string,
  options: {
    entryId: string;
    /** Default to every terminal card. Required when there are no terminal cards. */
    exitId?: string;
    percent?: number;
    keepPosition?: boolean;
    rule?: ConnectionRule;
  },
): FlowInsertion | Rejected {
  const base = board.get(),
    edge = base.shapes.find((s) => s.id === edgeId);
  if (!edge || edge.kind !== 'wire' || edge.locked || edge.hidden)
    return reject('Choose an unlocked connector.');
  const { entryId, exitId, percent = 50, rule } = options;
  if (!Number.isFinite(percent) || percent < 5 || percent > 95)
    return reject('Choose a position between 5% and 95%.');
  const flow = connectorFlowCandidates(base.shapes, edge).find((c) => c.entries.includes(entryId));
  if (!flow) return reject('Choose an independent flow with a start that reaches every step.');
  if (exitId !== undefined && !(flow.exits.length ? flow.exits : flow.ids).includes(exitId))
    return reject('Choose an exit in this flow.');
  const exits = exitId === undefined ? flow.exits : [exitId];
  if (!exits.length) return reject('Choose where to leave this loop.');
  if (base.shapes.length + exits.length > maxBoardShapes)
    return reject('Not enough space for the new connectors.');
  const keepPosition = options.keepPosition ?? !flow.canMove;
  if (!keepPosition && !flow.canMove) return reject('Keep this layout in place to preserve its frames.');
  const page = base.shapes.filter((s) => pageOf(s) === pageOf(edge));
  const ids = new Map(page.map((s) => [s.id, s]));
  const a = ids.get(edge.from!)!,
    b = ids.get(edge.to!)!;
  const parents = ancestors(b, ids);
  const parent = ancestors(a, ids).find((f) => parents.includes(f));
  const visible = (s: Shape) => !s.hidden && !ancestors(s, ids).some((f) => f.hidden);
  const scene = projectScene(page.filter((s) => s.kind !== 'wire' && s.kind !== 'comment')).filter(visible);
  const world = new Map(scene.map((s) => [s.id, s]));
  const selected = new Set(flow.ids);
  const links = page.filter((s) => s.kind === 'wire');
  const shown = links.filter((s) => !s.hidden && world.has(s.from!) && world.has(s.to!));
  const neighbors = shown.filter(
    (w) => w.from === a.id || w.to === a.id || w.from === b.id || w.to === b.id || selected.has(w.from!),
  );
  const path = wirePath(
    edge,
    world.get(a.id)!,
    world.get(b.id)!,
    world,
    inletOffsets(neighbors, world).get(edgeId),
    autoRouting(edge) ? obstacleIndex(scene) : undefined,
  );
  const measured = traceWire(
    path,
    edge.routing,
    path.bend,
    autoRouting(edge) ? undefined : edge.waypoints,
    percent,
    true,
    path.detour,
  );
  const originals = flow.ids.map((id) => world.get(id)!);
  const box = canvasOverviewBounds(originals);
  const frame = parent && world.get(parent.id);
  const point = { x: measured.mx, y: measured.my };
  let dx = 0,
    dy = 0,
    shifted = false;
  if (!keepPosition) {
    const center = freeCenter(
      point,
      box,
      !!path.vertical,
      scene.filter((s) => !selected.has(s.id)),
      frame,
    );
    if (!center) return reject('No room here. Move the position or keep the flow in place.');
    shifted = center.x !== point.x || center.y !== point.y;
    dx = center.x - box.width / 2 - box.x;
    dy = center.y - box.height / 2 - box.y;
  }
  const cards = originals.map((s) => {
    const original = ids.get(s.id)!;
    if (keepPosition) return original;
    const placed = { ...s, x: s.x + dx, y: s.y + dy, parent: frame?.id };
    world.set(s.id, placed);
    return {
      ...original,
      x: placed.x - (frame?.x ?? 0),
      y: placed.y - (frame?.y ?? 0),
      ...(frame && { parent: frame.id }),
    };
  });
  const { incoming, outgoing } = splitRoute(
    edge,
    b,
    world.get(entryId)!,
    exits.map((id) => world.get(id)!),
    flow.ids.map((id) => world.get(id)!),
    neighbors,
    world,
    path,
    percent,
    measured,
  );
  const edits = [...(keepPosition ? [] : cards), incoming, ...outgoing];
  try {
    validate({ version: 1, title: base.title, shapes: edits });
  } catch {
    return reject('The proposed flow is outside the board limits.');
  }
  const proposed = neighbors.filter((w) => w !== edge).concat(incoming, ...outgoing);
  const internal = new Set(flow.wires);
  const local = proposed.filter((s) => internal.has(s.id));
  const rendered = new Set([edge.id, ...internal, ...outgoing.map((s) => s.id)]);
  const routes = diagramPaths(proposed, world);
  for (const id of routes.keys()) if (!rendered.has(id)) routes.delete(id);
  const preview = structuredClone(
    [
      world.get(a.id)!,
      world.get(b.id)!,
      ...flow.ids.map((id) => world.get(id)!),
      ...local,
      incoming,
      ...outgoing,
    ].map((s) => ({ ...s, parent: undefined })),
  );
  return {
    ok: true,
    entryId,
    cards: structuredClone(cards),
    incoming: structuredClone(incoming),
    outgoing: structuredClone(outgoing),
    shifted,
    keepPosition,
    preview,
    previewSVG: () => renderVector(preview, routes).svg,
    apply() {
      const stale = () => reject('The board changed. Refresh the preview before inserting.');
      if (board.get() !== base) return stale();
      if (rule) {
        const changed = [incoming, ...outgoing];
        const other = links.filter((s) => s !== edge);
        const nodes = new Map(cards.map((s) => [s.id, s]));
        for (const wire of changed) {
          const reason = connectionProblem(rule, {
            routing: wire.routing ?? 'curve',
            dash: wire.dash ?? 'solid',
            label: wire.text || undefined,
            source: wire === incoming ? a : nodes.get(wire.from!)!,
            target: wire === incoming ? nodes.get(entryId)! : b,
            previous: wire === incoming ? edge : undefined,
            wires: other.concat(changed.filter((w) => w !== wire)),
            fromPort: wire.fromPort,
            toPort: wire.toPort,
          });
          if (reason) return reject(reason);
          if (board.get() !== base) return stale();
        }
      }
      try {
        board.edit(edits);
      } catch {
        return reject('Could not insert this flow. Check the board and try again.');
      }
      return { ok: true };
    },
  };
}
