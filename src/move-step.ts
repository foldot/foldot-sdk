import {
  transferRoutePoints,
  type RoutePointMode,
  type RoutePointReview,
  hasRoutePoints,
} from './step-route';
import type { Board } from './model';
import { ancestors, firstSheet, foldedTopics, isDiagramKind, validate, type Shape } from './contract';
import { connectionProblem, type ConnectionRule } from './connections';
import { inletOffsets, wireEnds, wirePath } from './connector';
import { autoRouting, obstacleIndex } from './obstacles';
import { traceWire } from './waypoints';
import { rotatedBounds } from './viewport';
import { projectScene } from './projection';
import { renderVector } from './scene';
import { freeCenter } from './insert-step';
import { placeInLayout, type StepLayout } from './step-layout';
import { protectedButton } from './remove-step';

const reject = (reason: string) => ({ ok: false as const, reason });
const caption = (s: Shape) => s.text.trim().replace(/\s+/gu, ' ');
const name = (s: Shape) => caption(s) || s.name?.trim() || s.kind;
const linked = (s: Shape) =>
  s.group ||
  s.instanceOf ||
  s.library ||
  s.component ||
  s.variantSet ||
  s.storySlot ||
  s.layoutLink ||
  s.sourceNote;
const pageOf = (s: Shape) => s.page ?? firstSheet.id;

export type StepDestination = { edgeId: string; from: string; to: string; label: string };
export type StepMove =
  | (ReturnType<typeof reject> & { points?: RoutePointReview })
  | {
      ok: true;
      points?: RoutePointReview;
      card: Shape;
      /** Old gap, new incoming line, new outgoing line. IDs follow the source. */
      edges: [Shape, Shape, Shape];
      preview: Shape[];
      previewSVG: () => string;
      layout?: StepLayout;
      redirects: number;
      apply: () => { ok: true } | ReturnType<typeof reject>;
    };

function routeIndex(shapes: readonly Shape[], stepId: string, routePoints?: RoutePointMode) {
  const step = shapes.find((s) => s.id === stepId);
  if (!step || !(step.kind === 'note' || isDiagramKind(step.kind)))
    return reject('Choose a sticky note or diagram shape.');
  const page = shapes.filter((s) => pageOf(s) === pageOf(step));
  const ids = new Map(page.map((s) => [s.id, s]));
  const folded = foldedTopics(page);
  const available = (s: Shape) =>
    !folded.has(s.id) && ![s, ...ancestors(s, ids)].some((a) => a.locked || a.hidden || linked(a));
  const wires = page.filter((s) => s.kind === 'wire');
  const incoming = wires.filter((s) => s.to === stepId),
    outgoing = wires.filter((s) => s.from === stepId);
  if (incoming.length !== 1 || outgoing.length !== 1)
    return reject('Choose a step with one line in and one out. Hidden lines count too.');
  const first = incoming[0],
    last = outgoing[0];
  const left = ids.get(first.from!)!,
    right = ids.get(last.to!)!;
  if (!left || !right) return reject('Check the original endpoints.');
  if (left === right) return reject('Moving this step would create a self-link.');
  if (
    ![step, first, last, left, right].every(available) ||
    step.to ||
    step.interaction ||
    step.assignment ||
    shapes.some(
      (s) =>
        s.instanceOf === stepId ||
        (s.kind !== 'wire' && (s.to === stepId || s.condition?.otherwise === stepId)),
    )
  )
    return reject('Choose unlocked steps without groups, components or direct navigation.');
  if (!routePoints && (hasRoutePoints(first) || hasRoutePoints(last)))
    return reject('Choose whether to keep or reset manual route points.');
  const parent = step.parent ? ids.get(step.parent) : undefined;
  const automatic = parent?.layout && parent.layout !== 'free';
  const destinations = wires.filter((w) => {
    if (w === first || w === last || (!routePoints && hasRoutePoints(w)) || !available(w)) return false;
    const a = ids.get(w.from!)!,
      b = ids.get(w.to!)!;
    if (!a || !b || !available(a) || !available(b)) return false;
    // An automatic layout owns the card's order. Keep a move in that layout.
    if (automatic && (a.parent !== step.parent || b.parent !== step.parent)) return false;
    return true;
  });
  return { ok: true as const, page, step, ids, wires, first, last, left, right, destinations, folded };
}

/** Candidate lines in paint order. Keep parallel paths distinct by ID. */
export function stepDestinations(
  shapes: readonly Shape[],
  stepId: string,
  { routePoints }: { routePoints?: RoutePointMode } = {},
): StepDestination[] {
  const index = routeIndex(shapes, stepId, routePoints);
  if (!index.ok) return [];
  return index.destinations.map((w) => ({
    edgeId: w.id,
    label: caption(w),
    from: name(index.ids.get(w.from!)!),
    to: name(index.ids.get(w.to!)!),
  }));
}

// Preserve generated screen artwork and the action ID at each source.
// Require one complete, matching set of actions before changing navigation.
function redirectButtons(page: Shape[], ids: Map<string, Shape>, edges: Shape[]) {
  const actions = page.filter((s) => s.sourceWire && edges.some((w) => w.id === s.sourceWire));
  const touched = new Set(edges.flatMap((w) => [w.from!, w.to!]));
  const frames = page.filter((s) => s.sourceNote && touched.has(s.sourceNote));
  if (!frames.length && !actions.length) return [];
  const byStep = new Map(frames.map((f) => [f.sourceNote!, f]));
  if (
    actions.length !== 3 ||
    byStep.size !== touched.size ||
    frames.length !== byStep.size ||
    new Set(frames.map((f) => f.storyRoot ?? f.id)).size !== 1 ||
    frames.some((f) => f.parent || f.locked || f.hidden || f.group || f.instanceOf || f.library)
  )
    return 'Use a destination in the same linked prototype. Review missing or shared screens first.';
  const changes: Shape[] = [];
  for (const edge of edges) {
    const old = ids.get(edge.id)!;
    const button = actions.find((s) => s.sourceWire === edge.id);
    if (
      !button ||
      protectedButton(button) ||
      button.parent !== byStep.get(old.from!)!.id ||
      button.to !== byStep.get(old.to!)!.id
    )
      return 'Review customized or outdated prototype buttons before moving this step.';
    const text = caption(edge) || caption(ids.get(edge.to!)!);
    if (!text || Array.from(text).length > 25)
      return 'Use a short destination or connector label for each linked button.';
    changes.push({
      ...button,
      text,
      to: byStep.get(edge.to!)!.id,
      storySlot: { role: 'action', value: text },
    });
  }
  return changes;
}

/** Close A → X → B and insert X on C → D in one undoable edit. */
export function planStepMove(
  board: Board,
  stepId: string,
  edgeId: string,
  {
    percent = 50,
    slot,
    rule,
    routePoints,
  }: { percent?: number; slot?: number; rule?: ConnectionRule; routePoints?: RoutePointMode } = {},
): StepMove {
  const base = board.get();
  const index = routeIndex(base.shapes, stepId, routePoints);
  if (!index.ok) return index;
  const { page, ids, wires, step, first, last, left, right, folded } = index;
  const line = index.destinations.find((s) => s.id === edgeId);
  if (!line) return reject('Choose an available line in a compatible layout and check its routing settings.');
  if (!Number.isFinite(percent) || percent < 5 || percent > 95)
    return reject('Choose a position between 5% and 95%.');
  const a = ids.get(line.from!)!,
    b = ids.get(line.to!)!;
  const redirect = (w: Shape, dest: Shape): Shape => ({
    ...w,
    to: dest.to,
    toPort: dest.toPort,
    endTip: wireEnds(dest).endTip,
  });
  const edges: [Shape, Shape, Shape] = [redirect(first, last), redirect(line, first), redirect(last, line)];
  const changes = new Map(edges.map((w) => [w.id, w]));
  const proposed = wires.map((s) => changes.get(s.id) ?? s);
  if (
    edges.some((w) =>
      proposed.some((t) => t.id !== w.id && t.from === w.from && t.to === w.to && caption(t) === caption(w)),
    )
  )
    return reject(
      'This would duplicate an existing connection. Choose another line or distinguish the labels.',
    );
  const buttons = redirectButtons(page, ids, edges);
  if (typeof buttons === 'string') return reject(buttons);
  const items = page.filter((s) => s.kind !== 'wire' && s.kind !== 'comment');
  const visible = (s: Shape) => !folded.has(s.id) && ![s, ...ancestors(s, ids)].some((f) => f.hidden);
  const scene = projectScene(items).filter(visible);
  const before = new Map(scene.map((s) => [s.id, s]));
  let world = before;
  const peers = ancestors(b, ids);
  const parent = ancestors(a, ids).find((f) => peers.includes(f));
  const frame = parent && world.get(parent.id);
  const card = structuredClone(step);
  const rest = items.filter((s) => s.id !== stepId);
  let edits: Shape[] = [],
    layout: StepLayout | undefined;
  if (parent?.layout && parent.layout !== 'free') {
    const placed = placeInLayout({
      parent,
      source: a,
      target: b,
      items: rest,
      card,
      ids,
      world,
      percent,
      slot,
    });
    if (typeof placed === 'string') return reject(placed);
    if ('reason' in placed) return reject(placed.reason);
    if (placed.layout.frameChanges?.some((f) => f.resize) || placed.layout.clearance)
      return reject('Make room in the destination frame before moving this step.');
    edits = placed.edits;
    layout = placed.layout;
    world = placed.projected;
  } else {
    if (slot !== undefined) return reject('Choose a position along the path instead of a layout slot.');
    const path = wirePath(
      line,
      world.get(a.id)!,
      world.get(b.id)!,
      world,
      inletOffsets(wires, world, visible).get(line.id),
      autoRouting(line) ? obstacleIndex(scene) : undefined,
    );
    const mark = traceWire(
      path,
      line.routing,
      path.bend,
      autoRouting(line) ? undefined : line.waypoints,
      percent,
      true,
      path.detour,
    );
    const point = freeCenter(
      { x: mark.mx, y: mark.my },
      rotatedBounds(card),
      !!path.vertical,
      scene.filter((s) => s.id !== stepId),
      frame,
    );
    if (!point) return reject('No room here. Choose a different position or make space first.');
    card.parent = frame?.id;
    card.x = point.x - card.width / 2 - (frame?.x ?? 0);
    card.y = point.y - card.height / 2 - (frame?.y ?? 0);
    if ([first, last, line].some(hasRoutePoints)) world = new Map(before);
    world.set(card.id, { ...card, x: card.x + (frame?.x ?? 0), y: card.y + (frame?.y ?? 0) });
  }
  const offsets = inletOffsets(proposed, world, visible);
  const transfer = transferRoutePoints({
    mode: routePoints,
    first,
    last,
    wires,
    before,
    after: world,
    offsets,
    joined: edges[0],
    split: {
      line,
      cut: layout ? (100 * (layout.slot - 0.5)) / layout.slots : percent,
      incoming: edges[1],
      outgoing: edges[2],
    },
  });
  if (transfer.reason) return { ...reject(transfer.reason), points: transfer.points };
  const pending = [card, ...edits, ...edges, ...buttons];
  try {
    validate({ version: 1, title: base.title, shapes: pending });
  } catch {
    return { ...reject('This move falls outside the board limits.'), points: transfer.points };
  }
  const blocks = edges.some(autoRouting) ? obstacleIndex(world.values(), visible) : undefined;
  const paths = new Map(
    edges.map((w) => [
      w.id,
      wirePath(w, world.get(w.from!)!, world.get(w.to!)!, world, offsets.get(w.id), blocks),
    ]),
  );
  const nodes = [...new Set([left.id, right.id, a.id, b.id, stepId])].map((id) => ({
    ...world.get(id)!,
    parent: undefined,
  }));
  const preview = [...nodes, ...edges];
  const stale = () => reject('The board changed. Refresh the preview before moving.');
  return {
    ok: true,
    ...structuredClone({ card, edges, preview }),
    layout,
    redirects: buttons.length,
    points: transfer.points,
    previewSVG: () => renderVector(preview, paths).svg,
    apply() {
      if (board.get() !== base) return stale();
      if (rule)
        for (const edge of edges) {
          const reason = connectionProblem(rule, {
            source: edge.from === stepId ? card : ids.get(edge.from!)!,
            target: edge.to === stepId ? card : ids.get(edge.to!)!,
            wires: proposed.filter((s) => s.id !== edge.id),
            previous: ids.get(edge.id),
            label: edge.text || undefined,
            fromPort: edge.fromPort,
            toPort: edge.toPort,
            routing: edge.routing ?? 'curve',
            dash: edge.dash ?? 'solid',
            stroke: edge.stroke,
            weight: edge.weight,
            ...wireEnds(edge),
          });
          if (reason) return reject(reason);
          if (board.get() !== base) return stale();
        }
      try {
        board.edit(pending);
      } catch {
        return reject('Could not move the step. Check the selected connection.');
      }
      return { ok: true };
    },
  };
}
