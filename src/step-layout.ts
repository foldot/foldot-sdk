import { stepClearance, type StepClearance } from './step-clearance';
import { ancestors, compareShapes, type Shape } from './contract';
import { frameInsets } from './frame-layout';
import { projectScene } from './projection';
import { constrainedEdits } from './constraints';

export type StepFrameChange = {
  frameId: string;
  before: { width: number; height: number };
  after: { width: number; height: number };
  /** True when a stored frame dimension changes, false for a derived size. */
  resize: boolean;
};

export type StepLayout = {
  frameId: string;
  mode: 'horizontal' | 'vertical' | 'grid';
  /** One-based gap counted from the source, also for reverse connections. */
  slot: number;
  slots: number;
  before: { width: number; height: number };
  after: { width: number; height: number };
  /** The shared frame itself needs an explicit size change. */
  requiresExpansion: boolean;
  /** Frames on the parent chain whose sizes change, innermost first. */
  frameChanges?: StepFrameChange[];
  /** Only present when expansion would introduce an overlap on the page. */
  clearance?: StepClearance;
};

type Input = {
  parent: Shape;
  source: Shape;
  target: Shape;
  card: Shape;
  items: Shape[];
  ids: ReadonlyMap<string, Shape>;
  world: ReadonlyMap<string, Shape>;
  percent: number;
  slot?: number;
  avoidOverlap?: boolean;
};

type Placement = {
  layout: StepLayout;
  edits: Shape[];
  projected: Map<string, Shape>;
  neighbors: Shape[];
};

// Prefer writing only the new layer. Equal timestamps and exhausted fractional
// gaps need a local rebase. Keep unrelated layer order and hidden children.
function between(layers: Shape[], at: number, card: Shape) {
  if (at === 0 || at === layers.length) {
    const edge = at ? layers[at - 1].z : layers[0].z;
    card.z = edge + (at ? 1 : -1);
    return Number.isFinite(card.z) && card.z !== edge ? [] : undefined;
  }
  const low = layers[at - 1].z,
    high = layers[at].z;
  const mid = low / 2 + high / 2;
  if (mid > low && mid < high) {
    card.z = mid;
    return [];
  }
  const edits: Shape[] = [];
  card.z = low + 1;
  let previous = card.z;
  if (!(previous > low)) return;
  for (let i = at; i < layers.length && layers[i].z <= previous; i++) {
    const layer = layers[i];
    if (layer.locked || !(previous + 1 > previous)) return;
    edits.push({ ...layer, z: ++previous });
  }
  return edits;
}

const size = ({ width, height }: Shape) => ({ width, height });
const within = (a: number, b: number) => a <= b + 1e-6;
const differs = (a: Shape, b: Shape) =>
  (['x', 'y', 'width', 'height'] as const).some((k) => Math.abs(a[k] - b[k]) > 1e-6);

// Measure the projected children, not their authored dimensions. Fill can
// redistribute space, grids can wrap, and free frames have no implicit inset.
function requiredSize(
  raw: Shape,
  members: Shape[],
  projected: Map<string, Shape>,
  world: ReadonlyMap<string, Shape>,
  newId: string,
) {
  const f = projected.get(raw.id)!,
    oldFrame = world.get(raw.id)!;
  const free = !raw.layout || raw.layout === 'free';
  const pad = free ? { left: 0, right: 0, top: 0, bottom: 0 } : frameInsets(raw);
  const immediate = members.some((s) => s.id === newId);
  let width = f.width,
    height = f.height;
  for (const child of members) {
    const item = projected.get(child.id)!,
      old = world.get(child.id);
    const right = item.x - f.x + item.width + pad.right;
    const bottom = item.y - f.y + item.height + pad.bottom;
    // An unrelated object may already extend past the edge. Preserve its
    // old overflow instead of making a pinned object chase a growing frame.
    const oldRight =
      old && !immediate ? Math.max(0, old.x - oldFrame.x + old.width + pad.right - oldFrame.width) : 0;
    const oldBottom =
      old && !immediate ? Math.max(0, old.y - oldFrame.y + old.height + pad.bottom - oldFrame.height) : 0;
    width = Math.max(width, right - oldRight);
    height = Math.max(height, bottom - oldBottom);
  }
  if (free || raw.layout === 'grid') return { width, height };
  const axis = raw.layout === 'vertical' ? 'height' : 'width',
    sizing = raw.layout === 'vertical' ? 'sizingY' : 'sizingX';
  const fill = members.filter((s) => s[sizing] === 'fill');
  if (raw[sizing] !== 'hug' && fill.length) {
    const share = fill.reduce((min, s) => {
      if (s.id !== newId && !s.text) return min;
      const note = s.kind === 'note';
      const unit = axis === 'width' ? s.size : s.size * (s.lineHeight ?? (note ? 1.4 : 1.25));
      return Math.max(min, Math.ceil(unit) + (note ? 20 : 0));
    }, 2);
    if (
      fill.some(
        (s) =>
          projected.get(s.id)![axis] < share &&
          (immediate || projected.get(s.id)![axis] < world.get(s.id)![axis]),
      )
    ) {
      const padding = axis === 'width' ? pad.left + pad.right : pad.top + pad.bottom;
      const total =
        padding +
        (raw.gap ?? 12) * (members.length - 1) +
        members.reduce((n, s) => n + (s[sizing] === 'fill' ? share : projected.get(s.id)![axis]), 0);
      if (axis === 'width') width = Math.max(width, total);
      else height = Math.max(height, total);
    }
  }
  return { width, height };
}

/** Use the same projected layout as the editor and renderer. Frame sizing
 * remains authored data. Only an explicit expansion can change fixed bounds. */
export function placeInLayout(
  input: Input,
): Placement | string | { reason: string; slot: number; slots: number } {
  const { parent, source, target, items, ids } = input;
  const mode = parent.layout;
  if (!mode || mode === 'free') return 'Choose an auto-layout frame.';
  const layers = items.filter((s) => s.parent === parent.id).sort(compareShapes);
  const children = layers.filter((s) => !s.hidden);
  const branch = (s: Shape) => [s, ...ancestors(s, ids)].find((child) => child.parent === parent.id);
  const first = branch(source),
    last = branch(target);
  if (!first || !last || first === last) return 'Choose a connector between different items in the frame.';
  const start = children.indexOf(first),
    end = children.indexOf(last);
  const slots = Math.abs(end - start);
  const slot = input.slot ?? Math.max(1, Math.ceil((slots * input.percent) / 100));
  if (!Number.isInteger(slot) || slot < 1 || slot > slots)
    return 'Choose a position between the two connected items.';
  const index = start < end ? start + slot : start - slot + 1;
  return placeOrderedStep(input, layers, layers.indexOf(children[index]), slot, slots);
}

export type StepOrder = 'before' | 'after' | 'end';
type LayoutInput = Omit<Input, 'target' | 'percent' | 'slot'>;

export function continueInLayout(input: LayoutInput, order: StepOrder) {
  const layers = input.items.filter((s) => s.parent === input.parent.id).sort(compareShapes);
  const at = layers.findIndex((s) => s.id === input.source.id);
  if (at < 0) return 'Choose a step inside this frame.';
  const index = order === 'end' ? layers.length : order === 'before' ? at : at + 1;
  const slot = layers.slice(0, index).filter((s) => !s.hidden).length + 1;
  return placeOrderedStep(input, layers, index, slot, layers.filter((s) => !s.hidden).length + 1);
}

function placeOrderedStep(
  input: LayoutInput & { target?: Shape },
  layers: Shape[],
  index: number,
  slot: number,
  slots: number,
): Placement | string | { reason: string; slot: number; slots: number } {
  const { parent, source, target, items, card, ids, world } = input;
  const mode = parent.layout;
  if (!mode || mode === 'free') return 'Choose an auto-layout frame.';
  // Keep the position control usable if a different slot avoids moving a locked layer.
  const blocked = (reason: string) => ({ reason, slot, slots });
  const order = between(layers, index, card);
  if (!order) return blocked('Cannot reorder these layers. Check locked items in this frame.');
  card.parent = parent.id;
  if (!ids.has(card.id) && source.parent === parent.id) {
    if (source.sizingX === 'fill') card.sizingX = 'fill';
    if (source.sizingY === 'fill') card.sizingY = 'fill';
  }
  const patches = new Map(order.map((s) => [s.id, s]));
  const chain = [parent, ...ancestors(parent, ids)];
  const membersByFrame = new Map(chain.map((f) => [f.id, [] as Shape[]]));
  for (const s of items) if (s.parent && world.has(s.id)) membersByFrame.get(s.parent)?.push(s);
  const members = membersByFrame.get(parent.id)!;
  members.push(card);
  function project() {
    // Predict the exact constraint changes Board.edit will apply to other
    // children of a resized free frame, including end pins and nested scales.
    const pending = constrainedEdits(items, [...patches.values(), card]);
    const changes = new Map(pending.map((s) => [s.id, s]));
    return new Map(projectScene([...items.map((s) => changes.get(s.id) ?? s), card]).map((s) => [s.id, s]));
  }
  const before = world.get(parent.id)!;
  let projected = project();
  const resized = new Set<string>();
  // A Fill child has no independent dimension on that axis. Pass the
  // shortfall to the container that distributes space, keeping Fill intact.
  const extra = { width: 0, height: 0 };
  for (const raw of chain) {
    const frame = projected.get(raw.id)!;
    const group = membersByFrame.get(raw.id)!;
    const need = requiredSize(raw, group, projected, world, card.id);
    const outer = raw.parent && ids.get(raw.parent);
    for (const axis of ['width', 'height'] as const) {
      const sizeKey = axis === 'width' ? 'sizingX' : 'sizingY';
      need[axis] = Math.max(need[axis], frame[axis] + extra[axis]);
      extra[axis] = 0;
      if (within(need[axis], frame[axis])) continue;
      if (raw[sizeKey] === 'hug') return blocked('Make more room in this frame before inserting.');
      if (!outer || !outer.layout || outer.layout === 'free') continue;
      const main = outer.layout === 'vertical' ? 'height' : 'width';
      const stretch = main !== axis && outer.crossAlign === 'stretch' && !raw[sizeKey];
      if (raw[sizeKey] !== 'fill' && !stretch) continue;
      if (outer.layout === 'grid' || outer[sizeKey] === 'hug')
        return blocked('Make room in the enclosing frame or use fixed sizing for this layer.');
      // Main-axis Fill splits remaining room evenly across flexible items.
      const count =
        main === axis ? membersByFrame.get(outer.id)!.filter((s) => s[sizeKey] === 'fill').length : 1;
      extra[axis] = (need[axis] - frame[axis]) * count;
      need[axis] = frame[axis];
    }
    const growX = !within(need.width, frame.width);
    const growY = !within(need.height, frame.height);
    if (!growX && !growY) continue;
    const patch = patches.get(raw.id) ?? raw;
    patches.set(raw.id, {
      ...patch,
      ...(growX ? { width: Math.max(patch.width, need.width) } : {}),
      ...(growY ? { height: Math.max(patch.height, need.height) } : {}),
    });
    resized.add(raw.id);
    projected = project();
  }
  const root = chain.at(-1)!;
  const clearance = stepClearance(root, items, world, projected);
  if (clearance && input.avoidOverlap) {
    if (!clearance.offset) return blocked('Make space around the outer frame before inserting.');
    const { x, y } = clearance.offset;
    patches.set(root.id, { ...(patches.get(root.id) ?? root), x: root.x + x, y: root.y + y });
    projected = project();
    clearance.moved = true;
  }
  const frame = projected.get(parent.id)!;
  const frameChanges: StepFrameChange[] = [];
  for (const raw of chain) {
    const old = world.get(raw.id)!,
      current = projected.get(raw.id)!;
    const final = requiredSize(raw, membersByFrame.get(raw.id)!, projected, world, card.id);
    if (!within(final.width, current.width) || !within(final.height, current.height))
      return blocked('Make more room in the enclosing frame first.');
    if (resized.has(raw.id) || old.width !== current.width || old.height !== current.height)
      frameChanges.push({
        frameId: raw.id,
        before: size(old),
        after: size(current),
        resize: resized.has(raw.id),
      });
  }
  const node = projected.get(card.id)!;
  if (node.width < 2 || node.height < 2)
    return blocked('Make more room for the new step or change the frame size.');
  for (const s of items) {
    const old = world.get(s.id);
    if (!old) continue;
    const next = projected.get(s.id)!;
    if (!differs(old, next)) continue;
    if (s.locked) return blocked('Unlock affected layers before reflowing this frame.');
    if ((old.width >= 2 && next.width < 2) || (old.height >= 2 && next.height < 2))
      return blocked('Make more room for the existing items first.');
    if (!s.parent) continue;
    const outer = projected.get(s.parent)!;
    const oldOuter = world.get(s.parent)!;
    if (!outer || !oldOuter) continue;
    if (
      !within(
        next.x + next.width - outer.x - outer.width,
        Math.max(0, old.x + old.width - oldOuter.x - oldOuter.width),
      ) ||
      !within(
        next.y + next.height - outer.y - outer.height,
        Math.max(0, old.y + old.height - oldOuter.y - oldOuter.height),
      )
    )
      return blocked('Make more room in the enclosing frame first.');
  }
  card.x = node.x - frame.x;
  card.y = node.y - frame.y;
  const neighbors = members
    .filter(
      (s) =>
        s.id !== card.id &&
        s.id !== source.id &&
        s.id !== target?.id &&
        s.kind !== 'frame' &&
        world.has(s.id),
    )
    .sort((a, b) => Math.abs(a.z - card.z) - Math.abs(b.z - card.z))
    .slice(0, 12)
    .map((s) => projected.get(s.id)!);
  return {
    edits: [...patches.values()],
    projected,
    neighbors: [{ ...frame, text: '' }, ...neighbors],
    layout: {
      frameId: parent.id,
      mode,
      slot,
      slots,
      before: size(before),
      after: size(frame),
      requiresExpansion: resized.has(parent.id),
      frameChanges,
      ...(clearance && { clearance }),
    },
  };
}
