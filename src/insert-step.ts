import { placeInLayout, type StepLayout } from './step-layout';
import {
  ancestors,
  firstSheet,
  foldedTopics,
  maxBoardShapes,
  shape,
  wire,
  validate,
  type Shape,
  type DiagramKind,
  isDiagramKind as isDiagram,
} from './contract';
import { type Board } from './model';
import { connectionProblem, type ConnectionRule } from './connections';
import { connectionEnds, inletOffsets, wirePath } from './connector';
import { wireAppearance } from './wire-style';
import { projectScene } from './projection';
import { autoRouting, obstacleIndex } from './obstacles';
import { rotatedBounds } from './viewport';
import { traceWire, wireOffset, type Point } from './waypoints';
import { quickCard } from './quick-create';
import { renderVector } from './scene';

export type StepKind = 'note' | DiagramKind;
type Rejected = { ok: false; reason: string; layout?: StepLayout; gap?: { slot: number; slots: number } };
export type ConnectorStep = {
  ok: true;
  /** The inserted object in its frame’s local coordinates, and both diagram edges. */
  card: Shape;
  incoming: Shape;
  outgoing: Shape;
  /** Preview in page coordinates. This is not a document to save. */
  preview: Shape[];
  /** A local picture with the two paths routed against the proposed page. */
  previewSVG: (name?: string) => string;
  shifted: boolean;
  layout?: StepLayout;
  apply: (name?: string) => { ok: true } | Rejected;
};
const reject = (reason: string): Rejected => ({ ok: false, reason });
const pageOf = (s: Shape) => s.page ?? firstSheet.id;

export type StepConnection = {
  edgeId: string;
  peerId: string;
  peer: string;
  label: string;
  direction: 'after' | 'before';
};

/** Visible, editable links touching a step. Preserve parallel links by ID.
 * These are candidates. The selected route still needs a placement plan. */
export function stepConnections(shapes: readonly Shape[], stepId: string) {
  const step = shapes.find((s) => s.id === stepId);
  if (!step || (step.kind !== 'note' && !isDiagram(step.kind))) return [];
  const page = shapes.filter((s) => pageOf(s) === pageOf(step));
  const ids = new Map(page.map((s) => [s.id, s]));
  const folded = foldedTopics(page);
  const available = (s: Shape) =>
    !folded.has(s.id) && ![s, ...ancestors(s, ids)].some((item) => item.locked || item.hidden);
  if (!available(step)) return [];
  const outgoing: StepConnection[] = [],
    incoming: StepConnection[] = [];
  for (const edge of page) {
    if (edge.kind !== 'wire' || edge.hidden || edge.locked) continue;
    const after = edge.from === stepId;
    if (!after && edge.to !== stepId) continue;
    const peer = ids.get((after ? edge.to : edge.from)!);
    if (!peer || !available(peer)) continue;
    const item = {
      edgeId: edge.id,
      peerId: peer.id,
      peer: (peer.text.trim() || peer.name?.trim() || peer.kind).replace(/\s+/gu, ' '),
      label: edge.text.trim().replace(/\s+/gu, ' '),
      direction: after ? ('after' as const) : ('before' as const),
    };
    (after ? outgoing : incoming).push(item);
  }
  return [...outgoing, ...incoming];
}

/** Standalone cards can be moved without breaking an existing flow.
 * Comment pins are independent of navigation and stay on the original ID. */
export function connectorStepCandidates(shapes: readonly Shape[], edge: Shape) {
  if (edge.kind !== 'wire' || edge.locked || edge.hidden) return [];
  return availableSteps(
    shapes.filter((s) => pageOf(s) === pageOf(edge)),
    edge,
  );
}

function availableSteps(page: readonly Shape[], edge: Shape, onlyId?: string) {
  const ids = new Map(page.map((s) => [s.id, s]));
  const source = ids.get(edge.from!),
    target = ids.get(edge.to!);
  if (!source || !target) return [];
  const targetFrames = ancestors(target, ids);
  const shared = ancestors(source, ids).find((f) => targetFrames.includes(f));
  const used = new Set<string>([source.id, target.id]);
  for (const s of page) {
    if (s.to) {
      used.add(s.id);
      used.add(s.to);
    }
    if (s.from) used.add(s.from);
    if (s.condition?.otherwise) used.add(s.condition.otherwise);
  }
  const pool = onlyId === undefined ? page : page.filter((s) => s.id === onlyId);
  return pool.filter((s) => {
    if (
      (s.kind !== 'note' && !isDiagram(s.kind)) ||
      s.locked ||
      s.hidden ||
      s.group ||
      s.component ||
      s.instanceOf ||
      s.library ||
      s.variantSet ||
      s.storySlot ||
      s.layoutLink ||
      used.has(s.id)
    )
      return false;
    const parents = ancestors(s, ids);
    if (parents.some((f) => f.locked || f.hidden || f.group || f.sourceNote || f.instanceOf || f.library))
      return false;
    const frame = parents[0];
    return !frame?.layout || frame.layout === 'free' || frame === shared;
  });
}

// Keep the chosen point on the main axis. Obstacles exclude intervals on
// the perpendicular axis. Merge them in one sweep and take the nearest gap.
export function freeCenter(
  point: Point,
  card: Pick<Shape, 'width' | 'height'>,
  vertical: boolean,
  scene: Shape[],
  frame: Shape | undefined,
) {
  const [x, y] = vertical ? [point.y, point.x] : [point.x, point.y];
  const half = (vertical ? card.height : card.width) / 2,
    cross = (vertical ? card.width : card.height) / 2;
  let low = -Infinity,
    high = Infinity;
  if (frame) {
    const start = vertical ? frame.y : frame.x,
      size = vertical ? frame.height : frame.width;
    if (x - half < start || x + half > start + size) return;
    low = (vertical ? frame.x : frame.y) + cross;
    high = (vertical ? frame.x + frame.width : frame.y + frame.height) - cross;
    if (low > high) return;
  }
  const obstacles = scene
    .filter((s) => s.kind !== 'frame' && s.opacity !== 0 && !['line', 'path', 'arrow'].includes(s.kind))
    .map(rotatedBounds);
  for (const gap of [24, 8]) {
    const blocked = obstacles
      .flatMap((b) => {
        const start = vertical ? b.y : b.x,
          size = vertical ? b.height : b.width;
        if (x + half + gap <= start || x - half - gap >= start + size) return [];
        const edge = vertical ? b.x : b.y;
        return [{ lo: edge - cross - gap, hi: edge + (vertical ? b.width : b.height) + cross + gap }];
      })
      .sort((a, b) => a.lo - b.lo);
    let candidate = Infinity,
      cursor = low;
    function consider(end: number) {
      if (cursor > end) return;
      const c = Math.max(cursor, Math.min(end, y));
      if (Math.abs(c - y) <= Math.abs(candidate - y)) candidate = c;
    }
    for (const { lo, hi } of blocked) {
      if (lo > high) break;
      consider(lo);
      cursor = Math.max(cursor, hi);
      if (cursor > high) break;
    }
    consider(high);
    if (Number.isFinite(candidate))
      return vertical ? { x: candidate, y: point.y } : { x: point.x, y: candidate };
  }
}

/** Plan a split without editing the board. Only apply() invokes the host's
 * connection rule. Each leg is checked against the other proposed leg. */
export function planConnectorStep(
  board: Board,
  edgeId: string,
  options: {
    kind?: StepKind;
    /** Move an existing standalone card instead of creating one. Do not pass kind or text. */
    existingId?: string;
    text?: string;
    /** Position along the rendered route, 5 to 95. Fractions are preserved. */
    percent?: number;
    /** One-based gap between visible layout items, counted from the source. */
    slot?: number;
    /** Allow an explicit expansion of the fixed shared frame if needed. */
    expandFrame?: boolean;
    /** Separately allow stored size changes to fixed ancestors of the shared frame. */
    expandAncestors?: boolean;
    /** Move only the outer frame to clear a new page overlap. Reject if this cannot fit. */
    avoidOverlap?: boolean;
    rule?: ConnectionRule;
  } = {},
): ConnectorStep | Rejected {
  const base = board.get(),
    edge = base.shapes.find((s) => s.id === edgeId);
  if (!edge || edge.kind !== 'wire' || edge.locked || edge.hidden)
    return reject('Select one visible, unlocked connector.');
  const { percent = 50, rule, existingId, text: proposedName = '' } = options;
  const page = base.shapes.filter((s) => pageOf(s) === pageOf(edge));
  const existing = existingId === undefined ? undefined : availableSteps(page, edge, existingId)[0];
  if (existingId !== undefined && !existing)
    return reject('Choose an unconnected, unlocked note or shape on this page.');
  if (existing && (options.kind !== undefined || options.text !== undefined))
    return reject('An existing step keeps its shape and text.');
  const text = existing?.text ?? proposedName;
  if (base.shapes.length + (existing ? 1 : 2) > maxBoardShapes)
    return reject(
      existing
        ? 'Not enough space for another connector.'
        : 'Not enough space for two more objects on this board.',
    );
  if (!existing && (typeof text !== 'string' || text.length > 240))
    return reject('Choose a valid step name.');
  if (!Number.isFinite(percent) || percent < 5 || percent > 95)
    return reject('Choose a position between 5% and 95%.');
  const items = page.filter((s) => s.kind !== 'wire' && s.kind !== 'comment');
  const ids = new Map(items.map((s) => [s.id, s]));
  const a = ids.get(edge.from!),
    b = ids.get(edge.to!);
  const folded = foldedTopics(items);
  const visible = (s: Shape) => !s.hidden && !folded.has(s.id) && !ancestors(s, ids).some((f) => f.hidden);
  if (!a || !b || [a, b].some((s) => !visible(s) || s.locked || ancestors(s, ids).some((f) => f.locked)))
    return reject('Unlock both endpoints and their frames before inserting a step.');
  const kind = existing?.kind ?? options.kind ?? (a.kind === 'note' ? 'note' : 'rect');
  if (kind !== 'note' && !isDiagram(kind)) return reject('Choose a diagram shape or a sticky note.');
  const scene = projectScene(items).filter(visible),
    world = new Map(scene.map((s) => [s.id, s]));
  const parents = ancestors(b, ids);
  const parent = ancestors(a, ids).find((f) => parents.includes(f));
  const frame = parent && world.get(parent.id);
  // The other edges only contribute port rankings. Never route a whole board
  // on each tick of the position slider.
  const neighbors = page.filter(
    (s) => s.kind === 'wire' && !s.hidden && [s.from, s.to].some((id) => id === a.id || id === b.id),
  );
  const path = wirePath(
    edge,
    world.get(a.id)!,
    world.get(b.id)!,
    world,
    inletOffsets(neighbors, world).get(edgeId),
    autoRouting(edge) ? obstacleIndex(scene) : undefined,
  );
  // Measure the picked route before removing the card from its old position.
  const card = existing
    ? structuredClone(existing)
    : (kind === 'note' ? a.kind === 'note' : isDiagram(a.kind))
      ? quickCard(a, kind)
      : shape(kind, 0, 0, { page: a.page });
  card.text = text;
  if (existing) {
    world.delete(card.id);
    delete card.parent;
  }
  const measure = () =>
    traceWire(
      path,
      edge.routing,
      path.bend,
      autoRouting(edge) ? undefined : edge.waypoints,
      percent,
      true,
      path.detour,
    );
  let measured: ReturnType<typeof measure> | undefined;
  let layout: StepLayout | undefined,
    layoutEdits: Shape[] = [],
    neighborsPreview: Shape[] = [];
  let shifted = false;
  if (parent?.layout && parent.layout !== 'free') {
    const placement = placeInLayout({
      parent,
      source: a,
      target: b,
      items: existing ? items.filter((s) => s.id !== card.id) : items,
      card,
      ids,
      world,
      percent,
      slot: options.slot,
      avoidOverlap: options.avoidOverlap,
    });
    if (typeof placement === 'string') return reject(placement);
    if ('reason' in placement)
      return { ok: false, reason: placement.reason, gap: { slot: placement.slot, slots: placement.slots } };
    layout = placement.layout;
    if (
      layout.frameChanges?.some((c) => c.resize && c.frameId !== parent.id) &&
      options.expandAncestors !== true
    )
      return { ok: false, layout, reason: 'The step needs more space in an enclosing frame.' };
    if (layout.requiresExpansion && options.expandFrame !== true)
      return { ok: false, layout, reason: 'The step needs more space in this fixed frame.' };
    layoutEdits = placement.edits;
    neighborsPreview = placement.neighbors;
    for (const [id, s] of placement.projected) if (id === card.id || world.has(id)) world.set(id, s);
  } else {
    measured = measure();
    const point = { x: measured.mx, y: measured.my };
    const footprint = card.angle ? { ...card, ...rotatedBounds(card) } : card;
    const center = freeCenter(
      point,
      footprint,
      !!path.vertical,
      existing ? scene.filter((s) => s.id !== card.id) : scene,
      frame,
    );
    if (!center) return reject('No room here. Try a different position or make space inside the frame.');
    card.x = center.x - card.width / 2;
    card.y = center.y - card.height / 2;
    shifted = center.x !== point.x || center.y !== point.y;
    if (frame) card.parent = frame.id;
    world.set(card.id, { ...card });
    if (frame) {
      card.x -= frame.x;
      card.y -= frame.y;
    }
  }
  const projected = world.get(card.id)!;
  const cut = layout ? (100 * (layout.slot - 0.5)) / layout.slots : percent;
  const {
    incoming,
    outgoing: [outgoing],
    offsets,
  } = splitRoute(edge, b, projected, [projected], [projected], neighbors, world, path, cut, measured);
  try {
    validate({ version: 1, title: base.title, shapes: [card, incoming, outgoing, ...layoutEdits] });
  } catch {
    return reject('The step or connector is outside the board limits.');
  }
  const edits = structuredClone([card, incoming, outgoing, ...layoutEdits]);
  const blocks = autoRouting(edge) ? obstacleIndex(world.values()) : undefined;
  const routes = new Map(
    [incoming, outgoing].map((leg) => [
      leg.id,
      wirePath(leg, world.get(leg.from!)!, world.get(leg.to!)!, world, offsets.get(leg.id), blocks),
    ]),
  );
  const preview = structuredClone(
    [world.get(a.id)!, world.get(b.id)!, projected, incoming, outgoing, ...neighborsPreview].map((s) => ({
      ...s,
      parent: undefined,
    })),
  );
  return {
    ok: true,
    card,
    incoming: structuredClone(incoming),
    outgoing: structuredClone(outgoing),
    shifted,
    layout,
    preview,
    previewSVG(name = text) {
      return renderVector(
        existing ? preview : preview.map((s) => (s.id === projected.id ? { ...s, text: name } : s)),
        routes,
      ).svg;
    },
    apply(name = text) {
      const changed = () => board.get() !== base;
      const stale = () => reject('The board changed. Refresh the preview before inserting.');
      if (changed()) return stale();
      if (existing && name !== text) return reject('An existing step keeps its shape and text.');
      if (!existing && (typeof name !== 'string' || name.length > 240))
        return reject('Keep the step name within 240 characters.');
      const [, first, last, ...frameEdits] = edits;
      const node = { ...edits[0], text: name };
      if (rule) {
        const others = page.filter((s) => s.kind === 'wire' && s !== edge);
        for (const context of [
          {
            source: a,
            target: node,
            routing: first.routing ?? 'curve',
            dash: first.dash ?? 'solid',
            label: first.text || undefined,
            previous: edge,
            wires: [...others, last],
            fromPort: first.fromPort,
          },
          {
            source: node,
            target: b,
            routing: last.routing ?? 'curve',
            dash: last.dash ?? 'solid',
            label: last.text || undefined,
            wires: [...others, first],
            toPort: last.toPort,
          },
        ]) {
          const reason = connectionProblem(rule, context);
          if (reason) return reject(reason);
          if (changed()) return stale();
        }
      }
      try {
        board.edit([node, first, last, ...frameEdits]);
      } catch {
        return reject('The new step could not be saved. Check the board limits and try again.');
      }
      return { ok: true };
    },
  };
}

// Both single-step and multi-step insertion preserve the original source
// connector. Rebase authored waypoints in traversal order on every new leg.
export function splitRoute(
  edge: Shape,
  destination: Shape,
  entry: Shape,
  exits: Shape[],
  moved: Shape[],
  neighbors: Shape[],
  world: Map<string, Shape>,
  path: ReturnType<typeof wirePath>,
  cut: number,
  measured?: ReturnType<typeof traceWire>,
) {
  const incoming: Shape = { ...edge, to: entry.id, toPort: undefined, waypoints: undefined, bend: undefined };
  const outgoing: Shape[] = exits.map((exit) => ({
    ...wire(exit, destination, edge.routing),
    ...wireAppearance(edge),
    autoRoute: edge.autoRoute,
    toPort: edge.toPort,
  }));
  const peers = neighbors.flatMap((s) => (s.id === edge.id ? [incoming, ...outgoing] : [s]));
  const offsets = inletOffsets(peers, world);
  if (path.points.length) {
    const stops =
      measured ?? traceWire(path, edge.routing, path.bend, edge.waypoints, cut, true, path.detour);
    const covered = (p: Point) =>
      moved.some((s) => {
        const dx = p.x - s.x - s.width / 2,
          dy = p.y - s.y - s.height / 2;
        const cos = Math.cos(s.angle),
          sin = Math.sin(s.angle);
        return Math.abs(dx * cos + dy * sin) <= s.width / 2 && Math.abs(dy * cos - dx * sin) <= s.height / 2;
      });
    const points = path.points
      .map((p, i) => ({ point: p, first: stops.pointPercents![i] <= cut }))
      .filter((s) => !covered(s.point));
    for (const leg of [incoming, ...outgoing]) {
      const ends = connectionEnds(
        world.get(leg.from!)!,
        world.get(leg.to!)!,
        world,
        offsets.get(leg.id),
        true,
        leg,
      );
      for (const { point, first } of points)
        if (first === (leg === incoming)) (leg.waypoints ??= []).push(wireOffset(ends, point));
    }
  }
  return { incoming, outgoing, offsets };
}
