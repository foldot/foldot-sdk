import {
  ancestors,
  checkRelations,
  compareShapes,
  firstSheet,
  validate,
  type ConnectionPort,
  type Shape,
} from './contract';
import { continueInLayout, type StepOrder } from './step-layout';
import { constrainedEdits } from './constraints';
import { canChangeShape, isStepKind } from './change-shape';
import { prepareConnection, type ConnectionRule } from './connections';
import { layerTitle } from './layer-names';
import { managedFrameLayer } from './move-to-frame';
import type { Board } from './model';
import { projectScene, renderVector } from './scene';
import { canvasOverviewBounds, rotatedBounds, type CanvasViewport } from './viewport';
import type { FlowLineStyle } from './wire-style';

export type FramedStepOptions = FlowLineStyle & {
  /** Place relative to the source in a horizontal, vertical or wrapping layout. */
  order?: StepOrder;
  label?: string;
  fromPort?: ConnectionPort;
  /** Sticky notes can continue without a wire. */
  unconnected?: boolean;
};
type Area = CanvasViewport;
const reject = (reason: string) => ({ ok: false as const, reason });
const free = (s: Shape) => s.kind === 'frame' && (!s.layout || s.layout === 'free');
const page = (s: Shape) => s.page ?? firstSheet.id;
const area = ({ x, y, width, height }: Area) => ({ x, y, width, height });
const crosses = (a: Area, b: Area) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

export function outsideFrame(frame: Area, card: Area) {
  return (
    card.x < frame.x ||
    card.y < frame.y ||
    card.x + card.width > frame.x + frame.width ||
    card.y + card.height > frame.y + frame.height
  );
}

// Add a gutter only on a side that the next card would cross.
function extend(f: Area, b: Area) {
  const x = b.x < f.x ? b.x - 24 : f.x,
    y = b.y < f.y ? b.y - 24 : f.y;
  const right = b.x + b.width > f.x + f.width ? b.x + b.width + 24 : f.x + f.width;
  const bottom = b.y + b.height > f.y + f.height ? b.y + b.height + 24 : f.y + f.height;
  return { x, y, width: right - x, height: bottom - y };
}

/** The proposed new shape uses page coordinates. Nothing is written until apply. */
export function planFramedStep(board: Board, from: string, card: Shape, options: FramedStepOptions = {}) {
  const base = board.get();
  const ids = new Map(base.shapes.map((s) => [s.id, s]));
  const source = ids.get(from);
  if (
    !source?.parent ||
    !canChangeShape(source) ||
    source.to ||
    !isStepKind(card.kind) ||
    ids.has(card.id) ||
    card.parent ||
    card.hidden ||
    card.locked ||
    card.instanceOf ||
    card.component ||
    card.library ||
    managedFrameLayer(card) ||
    page(card) !== page(source)
  )
    return reject('Choose a framed step and a new shape on the same page.');
  const chain = ancestors(source, ids);
  if (!chain.length || [source, ...chain].some((s) => s.locked || s.hidden))
    return reject('Choose a visible step inside an unlocked frame.');
  const order = options.order;
  if (free(chain[0]) ? order !== undefined : !order || !['after', 'before', 'end'].includes(order))
    return reject(
      free(chain[0]) ? 'Omit order in a free frame.' : 'Choose before, after or end in auto layout.',
    );
  if (options.unconnected && (source.kind !== 'note' || card.kind !== 'note' || options.label))
    return reject('Only unlabeled sticky notes can continue without a line.');
  try {
    validate({ version: 1, title: base.title, shapes: [card] });
  } catch {
    return reject('Choose a valid new step.');
  }
  const fresh = structuredClone(card);
  const { routing = 'curve', dash, weight, stroke, startTip, endTip, label } = options;
  const fromPort = structuredClone(options.fromPort);
  const unconnected = !!options.unconnected;
  const items = base.shapes.filter((s) => page(s) === page(source));
  const scene = projectScene(items);
  const world = new Map(scene.map((s) => [s.id, s]));
  const grown = new Map<string, Area>();
  const frames: { id: string; name: string; before: Area; after: Area; derived?: boolean }[] = [];
  const conflicts = new Set<string>();
  let blocked = '';
  const masters = new Set(base.shapes.filter((s) => s.layoutLink).map((s) => s.instanceOf));
  const instances = new Set(base.shapes.map((s) => s.instanceOf).filter(Boolean));
  const protectedLayer = (s: Shape) => managedFrameLayer(s) || s.instanceOf || s.library || s.component;
  let child = { ...fresh };
  let edits: Shape[] = [];
  let slot = 0;
  let slots = 0;
  let reflow = 0;
  let append = false;
  let placed = area(fresh);
  if (order) {
    const visible = new Map(
      scene
        .filter(
          (s) =>
            s.kind !== 'wire' &&
            s.kind !== 'comment' &&
            !s.hidden &&
            !ancestors(s, ids).some((f) => f.hidden),
        )
        .map((s) => [s.id, s]),
    );
    const layout = continueInLayout(
      { parent: chain[0], source, items, card: child, ids, world: visible },
      order,
    );
    if (typeof layout === 'string') blocked = layout;
    else if ('reason' in layout) blocked = layout.reason;
    else {
      slot = layout.layout.slot;
      slots = layout.layout.slots;
      placed = area(layout.projected.get(child.id)!);
      edits = constrainedEdits(items, layout.edits);
      if (edits.some((s) => protectedLayer(s) || masters.has(s.id)))
        blocked = 'A linked layer would need new coordinates.';
      for (const frame of chain) {
        const before = world.get(frame.id)!;
        const after = layout.projected.get(frame.id)!;
        if (protectedLayer(frame) || frame.group || frame.angle || instances.has(frame.id))
          blocked = 'Detach the linked layout or ungroup the frame before adding a step.';
        const change = layout.layout.frameChanges?.find((f) => f.frameId === frame.id);
        if (!change) continue;
        grown.set(frame.id, area(after));
        frames.push({
          id: frame.id,
          name: layerTitle(frame),
          before: area(before),
          after: area(after),
          derived: !change.resize,
        });
        for (const s of visible.values()) {
          if (s.id === frame.id || s.parent !== frame.parent || s.opacity === 0) continue;
          if (
            crosses(after, rotatedBounds(layout.projected.get(s.id)!)) &&
            !crosses(before, rotatedBounds(s))
          )
            conflicts.add(s.id);
        }
      }
      // A repeat at the end may grow Hug frames, but must not rewrite a
      // stored size, reorder a layer or move an existing object. Check the
      // new slot too, even when the enclosing frame already overlaps a peer.
      append = order === 'after' && slot === slots && !edits.length;
      const bounds = rotatedBounds(layout.projected.get(child.id)!);
      const parents = new Set(chain.map((f) => f.id));
      for (const s of visible.values()) {
        const next = layout.projected.get(s.id)!;
        if (append && !parents.has(s.id) && s.opacity !== 0 && crosses(bounds, rotatedBounds(next)))
          append = false;
        if (s.x === next.x && s.y === next.y && s.width === next.width && s.height === next.height) continue;
        if (protectedLayer(s) || masters.has(s.id)) blocked = 'A linked layer would need new coordinates.';
        if (!grown.has(s.id) || s.x !== next.x || s.y !== next.y) append = false;
        if (s.kind !== 'frame') reflow++;
      }
    }
  } else {
    let bounds = rotatedBounds(fresh);
    for (const frame of chain) {
      const before = world.get(frame.id)!;
      if (!outsideFrame(before, bounds)) break;
      if (!free(frame) || frame.angle || protectedLayer(frame) || frame.group || instances.has(frame.id)) {
        blocked = 'Resize the linked, grouped or automatic layout separately.';
        break;
      }
      const after = extend(before, bounds);
      grown.set(frame.id, after);
      frames.push({ id: frame.id, name: layerTitle(frame), before: area(before), after: area(after) });
      for (const s of scene) {
        if (
          s.id === frame.id ||
          s.parent !== frame.parent ||
          s.hidden ||
          s.opacity === 0 ||
          s.kind === 'wire' ||
          s.kind === 'comment'
        )
          continue;
        const box = rotatedBounds(s);
        if (crosses(after, box) && !crosses(before, box)) conflicts.add(s.id);
      }
      bounds = after;
    }
    if (grown.size && chain.some((f) => !free(f) || protectedLayer(f)))
      blocked = 'Resize the linked or automatic layout separately.';
    for (const s of items) {
      const next = grown.get(s.id),
        parent = s.parent ? grown.get(s.parent) : undefined;
      if (!next && !parent) continue;
      const old = s.parent ? world.get(s.parent) : undefined;
      const dx = (next ? next.x - world.get(s.id)!.x : 0) + (parent ? old!.x - parent.x : 0);
      const dy = (next ? next.y - world.get(s.id)!.y : 0) + (parent ? old!.y - parent.y : 0);
      // Explicit edits keep end, center, stretch and scale constraints from
      // reflowing existing artwork during this one frame expansion.
      if (!next && !dx && !dy && !s.horizontal && !s.vertical) continue;
      if ((dx || dy || next) && (s.locked || protectedLayer(s) || masters.has(s.id))) {
        blocked = 'A locked or linked layer would need new coordinates.';
        break;
      }
      edits.push({ ...s, x: s.x + dx, y: s.y + dy, ...(next && { width: next.width, height: next.height }) });
    }
    const parent = grown.get(source.parent) ?? world.get(source.parent)!;
    child = { ...fresh, x: fresh.x - parent.x, y: fresh.y - parent.y, parent: source.parent };
  }
  const current = () => board.get() === base;
  function proposal(onPage: boolean, rule?: ConnectionRule) {
    const target = onPage ? fresh : child;
    const changes = onPage ? [] : edits;
    const changed = new Map(changes.map((s) => [s.id, s]));
    const data = { ...base, shapes: base.shapes.map((s) => changed.get(s.id) ?? s) };
    const added = [target];
    if (!unconnected) {
      const link = prepareConnection(data, from, target, {
        routing,
        dash,
        weight,
        stroke,
        startTip,
        endTip,
        label,
        fromPort,
        rule,
        autoRoute: true,
      });
      if (!link.ok) return link;
      added.push(link.edge);
    }
    const next = { ...data, shapes: [...data.shapes, ...added] };
    try {
      validate(next);
      checkRelations(
        new Map(next.shapes.map((s) => [s.id, s])),
        next.pages,
        next.textStyles,
        next.variantSets,
        next.colorModes,
        next.variables,
      );
    } catch {
      return reject('Check the frame size and board limits.');
    }
    return { ok: true as const, changes: [...changes, ...added], next };
  }
  function viewport(onPage: boolean) {
    const crop = canvasOverviewBounds([
      world.get(from)!,
      onPage ? fresh : placed,
      ...chain.map((s) => world.get(s.id)!),
      ...grown.values(),
    ]);
    const margin = Math.max(24, Math.max(crop.width, crop.height) * 0.06);
    return {
      x: crop.x - margin,
      y: crop.y - margin,
      width: crop.width + 2 * margin,
      height: crop.height + 2 * margin,
    };
  }
  const pagePlan = proposal(true);
  if (!pagePlan.ok) return pagePlan;
  const inside = blocked ? reject(blocked) : proposal(false);
  const projectedPage = (onPage: boolean) => {
    const plan = onPage ? pagePlan : inside;
    if (!plan.ok || !current()) return;
    return projectScene(plan.next.shapes.filter((s) => page(s) === page(source)).sort(compareShapes));
  };
  const stale = () => reject('The board changed. Start again from the current step.');

  return {
    ok: true as const,
    current,
    frames,
    layout: order
      ? { order, mode: chain[0].layout, slot, slots, reflow, source: layerTitle(source) }
      : undefined,
    placed: inside.ok ? { ...placed } : undefined,
    viewport: viewport(false),
    background: chain[0].fill,
    canGrow: inside.ok,
    /** An automatic repeat can append without changing existing layers or fixed sizes. */
    canAppend: inside.ok && append && !conflicts.size,
    reason: inside.ok ? '' : inside.reason,
    frame: layerTitle(chain[0]),
    overlaps: [...conflicts].map((id) => ({ id, name: layerTitle(ids.get(id)!) })),
    pageSize: items.length,
    /** Projected page coordinates for custom previews. The draft is isolated from the board and the plan. */
    previewScene(onPage = false) {
      const result = projectedPage(onPage);
      return result && structuredClone(result);
    },
    previewSVG(onPage = false) {
      const result = projectedPage(onPage);
      if (result) return renderVector(result, undefined, viewport(onPage), undefined, base.paper).svg;
    },
    apply(placement: 'frame' | 'page', rule?: ConnectionRule, allowOverlap = false) {
      if (!current()) return stale();
      if (placement !== 'page' && placement !== 'frame') return reject('Choose a placement.');
      if (placement === 'frame' && !inside.ok) return reject(inside.reason);
      if (placement === 'frame' && conflicts.size && !allowOverlap)
        return reject('Review the new overlap before expanding the frame.');
      const plan =
        rule && !unconnected
          ? proposal(placement === 'page', rule)
          : placement === 'page'
            ? pagePlan
            : inside;
      if (!plan.ok) return plan;
      if (!current()) return stale();
      try {
        board.edit(plan.changes);
      } catch {
        return reject('Could not add the step. Check the board and try again.');
      }
      return { ok: true as const, id: fresh.id };
    },
  };
}
