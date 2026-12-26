import { ancestors, checkRelations, firstSheet, validate, type ConnectionPort, type Shape } from './contract';
import { canChangeShape, isStepKind } from './change-shape';
import { prepareConnection, type ConnectionRule } from './connections';
import { layerTitle } from './layer-names';
import { managedFrameLayer } from './move-to-frame';
import type { Board } from './model';
import { projectScene, renderVector } from './scene';
import { canvasOverviewBounds, rotatedBounds, type CanvasViewport } from './viewport';
import type { FlowLineStyle } from './wire-style';

export type FramedStepOptions = FlowLineStyle & {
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
  if (!chain.length || !free(chain[0]) || [source, ...chain].some((s) => s.locked || s.hidden))
    return reject('Choose a visible step inside an unlocked free frame.');
  if (options.unconnected && (source.kind !== 'note' || card.kind !== 'note' || options.label))
    return reject('Only unlabeled sticky notes can continue without a line.');
  const fresh = structuredClone(card);
  const { routing = 'curve', dash, weight, stroke, startTip, endTip, label } = options;
  const fromPort = structuredClone(options.fromPort);
  const unconnected = !!options.unconnected;
  const items = base.shapes.filter((s) => page(s) === page(source));
  const scene = projectScene(items);
  const world = new Map(scene.map((s) => [s.id, s]));
  const grown = new Map<string, Area>();
  const frames: { id: string; name: string; before: Area; after: Area }[] = [];
  const conflicts = new Set<string>();
  let bounds = rotatedBounds(fresh);
  let blocked = '';
  const masters = new Set(base.shapes.filter((s) => s.layoutLink).map((s) => s.instanceOf));
  const protectedLayer = (s: Shape) => managedFrameLayer(s) || s.instanceOf || s.library || s.component;
  for (const frame of chain) {
    const before = world.get(frame.id)!;
    if (!outsideFrame(before, bounds)) break;
    if (
      !free(frame) ||
      frame.angle ||
      protectedLayer(frame) ||
      frame.group ||
      base.shapes.some((s) => s.instanceOf === frame.id)
    ) {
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
  const edits: Shape[] = [];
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
  const child = { ...fresh, x: fresh.x - parent.x, y: fresh.y - parent.y, parent: source.parent };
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
  const pagePlan = proposal(true);
  if (!pagePlan.ok) return pagePlan;
  const inside = blocked ? reject(blocked) : proposal(false);
  const stale = () => reject('The board changed. Start again from the current step.');

  return {
    ok: true as const,
    current,
    frames,
    canGrow: inside.ok,
    reason: inside.ok ? '' : inside.reason,
    frame: layerTitle(chain[0]),
    overlaps: [...conflicts].map((id) => ({ id, name: layerTitle(ids.get(id)!) })),
    pageSize: items.length,
    previewSVG(onPage = false) {
      const plan = onPage ? pagePlan : inside;
      if (!plan.ok || !current()) return;
      const result = projectScene(plan.next.shapes.filter((s) => page(s) === page(source)));
      const crop = canvasOverviewBounds([
        world.get(from)!,
        fresh,
        ...chain.map((s) => world.get(s.id)!),
        ...grown.values(),
      ]);
      const margin = Math.max(24, Math.max(crop.width, crop.height) * 0.06);
      return renderVector(
        result,
        undefined,
        {
          x: crop.x - margin,
          y: crop.y - margin,
          width: crop.width + 2 * margin,
          height: crop.height + 2 * margin,
        },
        undefined,
        base.paper,
      ).svg;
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
