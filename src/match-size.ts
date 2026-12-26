import { equal as sameValue } from './values';
import type { DocumentData } from './contract';
import { obstacleIndex, intersects } from './obstacles';
import { alignmentUnits } from './alignment';
import { constrainedEdits } from './constraints';
import { ancestors, firstSheet, validate, type Shape } from './contract';
import { gridOrder } from './grid-order';
import { resizeShift } from './interaction';
import { linearOrder } from './linear-order';
import { projectScene } from './projection';
import { renderVector } from './scene';
import { canvasOverviewBounds, rotatedBounds, type CanvasViewport as Box } from './viewport';
import type { Board } from './model';

export const resizeOrigins = [
  'top-left',
  'top',
  'top-right',
  'left',
  'center',
  'right',
  'bottom-left',
  'bottom',
  'bottom-right',
] as const;
export type ResizeOrigin = (typeof resizeOrigins)[number];

export type MatchSizeOptions = {
  /** Keep this local point fixed on one freely positioned object. Omit for unchanged X and Y. */
  origin?: ResizeOrigin;
  axis?: 'width' | 'height' | 'both';
  /** Delta adds board units to each object. Scale multiplies each object's own dimensions. */
  reference?:
    | 'largest'
    | 'smallest'
    | { keyId: string }
    | { width?: number; height?: number }
    | { delta: number }
    | { scale: number };
  /** Scale the other dimension by the same factor when matching one axis. */
  proportional?: boolean;
  /** Defaults to preserving the visible gaps in a row, column or regular grid. */
  keepGaps?: boolean;
};
type Failure = { ok: false; reason: string };
const fail = (reason: string): Failure => ({ ok: false, reason });
const equal = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const cx = (b: Box) => b.x + b.width / 2;
const cy = (b: Box) => b.y + b.height / 2;
const bounds = (shapes: Shape[]) => canvasOverviewBounds(shapes);

type Unit = {
  layers: Shape[];
  before: Box;
  after: Box;
  resized: Shape[];
  x: number;
  y: number;
};

// Positions are in page space until commit. Reuse the selection ordering
// rules on the visual boxes, including the envelope of a complete group.
function orderOf(units: Unit[]) {
  const cells = units.map(({ layers, before }): Shape => ({
    ...layers[0],
    ...before,
    angle: 0,
    kind: 'rect',
    group: undefined,
    storySlot: undefined,
  }));
  return linearOrder(cells) ?? gridOrder(cells);
}
function keepSpacing(units: Unit[], run: NonNullable<ReturnType<typeof orderOf>>, key?: Unit) {
  const byId = new Map(units.map((u) => [u.layers[0].id, u]));
  const ordered = run.ids.map((id) => byId.get(id)!);
  if (run.direction === 'grid') {
    let dy = 0;
    for (let start = 0; start < ordered.length; start += run.columns) {
      const row = ordered.slice(start, start + run.columns);
      let dx = 0,
        before = 0,
        after = 0;
      for (const item of row) {
        item.x = item.before.x + dx;
        item.y = item.before.y + dy;
        dx += item.after.width - item.before.width;
        before = Math.max(before, item.before.height);
        after = Math.max(after, item.after.height);
      }
      dy += after - before;
    }
  } else {
    const [axis, side] =
      run.direction === 'horizontal' ? (['x', 'width'] as const) : (['y', 'height'] as const);
    let delta = 0;
    for (const item of ordered) {
      item[axis] = item.before[axis] + delta;
      delta += item.after[side] - item.before[side];
    }
  }
  // Anchor the whole arrangement to the reference. With no key, the first
  // edge stays put. Original differences in gaps never get averaged away.
  if (key) {
    const dx = key.before.x - key.x,
      dy = key.before.y - key.y;
    for (const item of ordered) {
      item.x += dx;
      item.y += dy;
    }
  }
}

// A single object is editable in its parent's layout. Alignment and gap
// redistribution only apply to multiple free-layout siblings.
function sizeScope(shapes: Shape[], selection: readonly string[]) {
  if (selection.length !== 1) {
    const scope = alignmentUnits(shapes, selection);
    if (scope.ok && scope.units.length < 2) return fail('Select at least two objects or complete groups.');
    return scope;
  }
  const byId = new Map(shapes.map((s) => [s.id, s]));
  const item = byId.get(selection[0]);
  if (!item || item.kind === 'wire' || item.kind === 'comment') return fail('Select a resizable object.');
  if ([item, ...ancestors(item, byId)].some((s) => s.locked || s.hidden))
    return fail('Show and unlock the object and its frames.');
  return { ok: true as const, units: [[item]], parent: item.parent ? byId.get(item.parent) : undefined };
}

function prepareSizes(board: Board, selection: readonly string[]) {
  const base = board.get();
  const scope = sizeScope(base.shapes, selection);
  if (!scope.ok) return scope;
  const page = scope.units[0][0].page ?? firstSheet.id;
  const items = base.shapes.filter((s) => (s.page ?? firstSheet.id) === page);
  const scene = projectScene(items);
  const world = new Map(scene.map((s) => [s.id, s]));
  const units: Unit[] = scope.units.map((layers) => {
    const before = bounds(layers.map((s) => world.get(s.id)!));
    return { layers, before, after: before, resized: layers, x: before.x, y: before.y };
  });
  // A single layer uses its inspector dimensions before rotation. A group
  // has no authored dimensions, so use its visible envelope.
  const dimensions = (u: Unit) => (u.layers.length === 1 ? world.get(u.layers[0].id)! : u.before);
  return { ok: true as const, base, scope, items, scene, world, units, dimensions };
}

// A numeric draft is just input. Rebuild its plan against the current
// board only when the free layer and its placement context still match.
// Layout, frame and selection edits can depend on other children or gaps.
export function sizeDraftCurrent(base: DocumentData, current: DocumentData, ids: readonly string[]) {
  if (base === current) return true;
  if (ids.length !== 1) return false;
  const before = base.shapes.find((s) => s.id === ids[0]);
  if (!before || before.kind === 'frame' || before.group) return false;
  const latest = new Map(current.shapes.map((s) => [s.id, s]));
  if (!sameValue(before, latest.get(before.id))) return false;
  if (!before.parent) return true;
  const previous = new Map(base.shapes.map((s) => [s.id, s]));
  return ancestors(before, previous).every(
    (frame) => (!frame.layout || frame.layout === 'free') && sameValue(frame, latest.get(frame.id)),
  );
}

/** A missing dimension means the selected objects have different values on that axis. */
export function measureMatchSize(board: Board, selection: readonly string[]) {
  const sizes = prepareSizes(board, selection);
  if (!sizes.ok) return sizes;
  const { units, dimensions } = sizes;
  function common(axis: 'width' | 'height') {
    const value = dimensions(units[0])[axis];
    return units.every((unit) => equal(dimensions(unit)[axis], value)) ? value : undefined;
  }
  return { ok: true as const, count: units.length, width: common('width'), height: common('height') };
}

export function planMatchSize(board: Board, selection: readonly string[], options: MatchSizeOptions = {}) {
  const sizes = prepareSizes(board, selection);
  if (!sizes.ok) return sizes;
  const { base, scope, items, scene, world, units, dimensions } = sizes;
  const { axis = 'both', reference = 'largest', proportional = false } = options;
  const single = units.length === 1;
  const inLayout =
    single &&
    !!scope.parent?.layout &&
    scope.parent.layout !== 'free' &&
    !['line', 'arrow', 'path'].includes(units[0].layers[0].kind);
  const origin = options.origin === undefined ? -1 : resizeOrigins.indexOf(options.origin);
  if (options.origin !== undefined && origin < 0) return fail('Choose a valid resize origin.');
  if (origin >= 0 && (!single || (scope.parent?.layout && scope.parent.layout !== 'free')))
    return fail('Choose one freely positioned object to fix a point.');
  if (!['width', 'height', 'both'].includes(axis)) return fail('Choose width, height or both.');
  if (proportional && axis === 'both') return fail('Choose one dimension to keep proportions.');
  const relative =
    typeof reference === 'object' && reference && ('delta' in reference || 'scale' in reference)
      ? reference
      : undefined;
  if (relative) {
    if (
      'keyId' in relative ||
      'width' in relative ||
      'height' in relative ||
      ('delta' in relative && 'scale' in relative)
    )
      return fail('Choose one size adjustment.');
    if (
      'delta' in relative
        ? !Number.isFinite(relative.delta)
        : !Number.isFinite(relative.scale) || relative.scale <= 0
    )
      return fail('Use a number for the adjustment or a scale greater than zero.');
  }
  const key =
    typeof reference === 'object' && reference && 'keyId' in reference
      ? units.find((u) => u.layers.some((s) => s.id === reference.keyId))
      : undefined;
  function dimension(side: 'width' | 'height') {
    if (axis !== 'both' && axis !== side) return;
    if (key) return dimensions(key)[side];
    if (reference === 'largest' || reference === 'smallest') {
      const compare = reference === 'largest' ? Math.max : Math.min;
      return units.reduce((n, u) => compare(n, dimensions(u)[side]), dimensions(units[0])[side]);
    }
    if (
      typeof reference === 'object' &&
      reference &&
      !('keyId' in reference) &&
      !('delta' in reference) &&
      !('scale' in reference)
    )
      return reference[side];
  }
  if (typeof reference === 'object' && reference && 'keyId' in reference && !key)
    return fail('Choose a reference in the current selection.');
  const commonWidth = dimension('width'),
    commonHeight = dimension('height');
  const valid = (n?: number) => n !== undefined && Number.isFinite(n) && n > 0 && n < 1e8;
  function target(side: 'width' | 'height', current: number, common?: number) {
    if (!relative || (axis !== 'both' && axis !== side)) return common;
    return 'delta' in relative ? current + relative.delta : current * relative.scale;
  }
  for (const unit of units) {
    const size = dimensions(unit);
    const width = target('width', size.width, commonWidth);
    const height = target('height', size.height, commonHeight);
    if ((axis !== 'height' && !valid(width)) || (axis !== 'width' && !valid(height)))
      return fail(
        relative
          ? 'Each result must be positive and within the board limits.'
          : 'Enter a positive size within the board limits.',
      );
    const sx = width !== undefined ? width / size.width : proportional ? height! / size.height : 1;
    const sy = height !== undefined ? height / size.height : proportional ? sx : 1;
    const resizeX = !equal(size.width, size.width * sx);
    const resizeY = !equal(size.height, size.height * sy);
    if (!resizeX && !resizeY) continue;
    if (unit.layers.length > 1 && !equal(sx, sy) && unit.layers.some((s) => !equal(Math.sin(s.angle), 0)))
      return fail('A rotated group needs proportional resizing. Choose one dimension and keep proportions.');
    unit.resized = unit.layers.map((s) => {
      const layer = world.get(s.id)!;
      const w = unit.layers.length === 1 && width !== undefined ? width : layer.width * sx,
        h = unit.layers.length === 1 && height !== undefined ? height : layer.height * sy;
      // Start a single layer at its authored position. Apply a fixed point
      // below once the resulting layout dimensions are known.
      const dx = single ? 0 : (cx(layer) - cx(unit.before)) * (sx - 1) + (layer.width - w) / 2;
      const dy = single ? 0 : (cy(layer) - cy(unit.before)) * (sy - 1) + (layer.height - h) / 2;
      return {
        ...s,
        x: s.x + dx,
        y: s.y + dy,
        ...(!resizeX ? {} : { width: w, ...(s.sizingX || inLayout ? { sizingX: 'fixed' as const } : {}) }),
        ...(!resizeY ? {} : { height: h, ...(s.sizingY || inLayout ? { sizingY: 'fixed' as const } : {}) }),
        ...(s.points ? { points: s.points.map((p) => p.map((n, i) => n * (i % 2 ? sy : sx))) } : {}),
      };
    });
    unit.after = bounds(
      unit.resized.map((s, i) => {
        const old = unit.layers[i],
          layer = world.get(old.id)!;
        return {
          ...layer,
          x: layer.x + s.x - old.x,
          y: layer.y + s.y - old.y,
          width: resizeX ? s.width : layer.width,
          height: resizeY ? s.height : layer.height,
        };
      }),
    );
    unit.x = unit.after.x;
    unit.y = unit.after.y;
  }
  const run = single ? undefined : orderOf(units);
  if (options.keepGaps && !run) return fail('Choose a row, a column or a regular grid to keep gaps.');
  const keep = options.keepGaps ?? !!run;
  if (keep && run) keepSpacing(units, run, key);
  const edits: Shape[] = [];
  for (const u of units) {
    if (u === key) continue;
    for (const [i, s] of u.resized.entries()) {
      const old = u.layers[i];
      const x = s.x + (u.x - u.after.x),
        y = s.y + (u.y - u.after.y);
      if (s === old && equal(x, old.x) && equal(y, old.y)) continue;
      edits.push({ ...s, x: equal(x, old.x) ? old.x : x, y: equal(y, old.y) ? old.y : y });
    }
  }
  if (origin >= 0 && edits.length) {
    const next = edits[0];
    const before = world.get(next.id)!;
    // A wrapping grid can grow or shrink its hug height when only width changes.
    const after =
      next.sizingX === 'hug' || next.sizingY === 'hug'
        ? projectScene(items.map((s) => (s.id === next.id ? next : s))).find((s) => s.id === next.id)!
        : next;
    const shift = resizeShift(
      before.angle,
      after.width - before.width,
      after.height - before.height,
      1 - (origin % 3),
      1 - Math.floor(origin / 3),
    );
    if (!equal(shift.x, 0)) next.x += shift.x;
    if (!equal(shift.y, 0)) next.y += shift.y;
  }
  const all = constrainedEdits(items, edits);
  try {
    validate({ version: 1, title: base.title, shapes: all });
  } catch {
    return fail('The resized objects would exceed the board limits.');
  }
  const lookup = new Map(all.map((s) => [s.id, s]));
  const projected = projectScene(items.map((s) => lookup.get(s.id) ?? s));
  const result = new Map(projected.map((s) => [s.id, s]));
  const final = units.map((u) => bounds(u.layers.map((s) => result.get(s.id)!)));
  const extent = canvasOverviewBounds(final);
  const frame = scope.parent && result.get(scope.parent.id);
  const overflow =
    !!frame &&
    (extent.x < frame.x - 1e-6 ||
      extent.y < frame.y - 1e-6 ||
      extent.x + extent.width > frame.x + frame.width + 1e-6 ||
      extent.y + extent.height > frame.y + frame.height + 1e-6);
  // Only flag new intersections. Existing intentional overlaps, including
  // members of a composed group, are left alone.
  const obstacles = obstacleIndex(projected, (s) => s.parent === scope.parent?.id);
  const area = (s: Shape) => {
    const b = rotatedBounds(s);
    return { left: b.x + 1e-6, top: b.y + 1e-6, right: b.x + b.width - 1e-6, bottom: b.y + b.height - 1e-6 };
  };
  const overlap = edits.some((s) => {
    const previous = area(world.get(s.id)!);
    return obstacles(area(result.get(s.id)!)).some(
      ({ shape }) =>
        shape.id !== s.id &&
        !(s.group && s.group === shape.group) &&
        !intersects(previous, area(world.get(shape.id)!)),
    );
  });
  const viewport = canvasOverviewBounds([...units.map((u) => u.before), ...final]);
  const crop = {
    x: viewport.x - 32,
    y: viewport.y - 32,
    width: viewport.width + 64,
    height: viewport.height + 64,
  };
  return {
    ok: true as const,
    width: commonWidth,
    height: commonHeight,
    extent,
    overflow,
    overlap,
    keepGaps: keep,
    layout: run?.direction,
    changed: edits.map((s) => s.id),
    pageSize: items.length,
    previewSVG(before = false) {
      return renderVector(before ? scene : projected, undefined, crop, undefined, base.paper).svg;
    },
    apply() {
      if (board.get() !== base) return fail('The board changed. Refresh and review the sizes again.');
      if (edits.length) board.edit(edits);
      return { ok: true as const };
    },
  };
}
