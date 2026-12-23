import { ancestors, compareShapes, type Shape } from './contract';
import { frameInsets } from './frame-layout';
import { projectScene } from './projection';

export type StepLayout = {
  frameId: string;
  mode: 'horizontal' | 'vertical' | 'grid';
  /** One-based gap counted from the source, also for reverse connections. */
  slot: number;
  slots: number;
  before: { width: number; height: number };
  after: { width: number; height: number };
  requiresExpansion: boolean;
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

/** Use the same projected layout as the editor and renderer. Frame sizing
 * remains authored data. Only an explicit expansion can change fixed bounds. */
export function placeInLayout(
  input: Input,
): Placement | string | { reason: string; slot: number; slots: number } {
  const { parent, source, target, items, card, ids, world } = input;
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
  // The dialog must keep the position control usable even when the chosen
  // gap cannot move a locked layer, so a different gap can be tried.
  const blocked = (reason: string) => ({ reason, slot, slots });
  const index = start < end ? start + slot : start - slot + 1;
  const order = between(layers, layers.indexOf(children[index]), card);
  if (!order) return blocked('Cannot reorder these layers. Check locked items in this frame.');
  card.parent = parent.id;
  if (source.parent === parent.id) {
    if (source.sizingX === 'fill') card.sizingX = 'fill';
    if (source.sizingY === 'fill') card.sizingY = 'fill';
  }
  const patches = new Map(order.map((s) => [s.id, s]));
  const project = () => {
    const revised = [...items.map((s) => patches.get(s.id) ?? s), card];
    return new Map(projectScene(revised).map((s) => [s.id, s]));
  };
  const before = world.get(parent.id)!;
  let projected = project();
  const members = [...children, card];
  // Check actual placements rather than intrinsic widths: fill and stretch
  // can occupy less than the stored size and grids grow by wrapping rows.
  const pad = frameInsets(parent);
  function required() {
    const f = projected.get(parent.id)!;
    let width = f.width,
      height = f.height;
    for (const child of members) {
      const item = projected.get(child.id)!;
      width = Math.max(width, item.x - f.x + item.width + pad.right);
      height = Math.max(height, item.y - f.y + item.height + pad.bottom);
    }
    return { width, height };
  }
  const need = required();
  // The renderer permits 1px Fill children. Leave room for at least one
  // character (one line in a column), including the note's two text insets.
  if (mode !== 'grid') {
    const axis = mode === 'vertical' ? 'height' : 'width';
    const sizing = mode === 'vertical' ? 'sizingY' : 'sizingX';
    const fill = members.filter((s) => s[sizing] === 'fill');
    const share = fill.reduce((min, s) => {
      if (s.id !== card.id && !s.text) return min;
      const note = s.kind === 'note';
      const unit = axis === 'width' ? s.size : s.size * (s.lineHeight ?? (note ? 1.4 : 1.25));
      return Math.max(min, Math.ceil(unit) + (note ? 20 : 0));
    }, 2);
    if (parent[sizing] !== 'hug' && fill.some((s) => projected.get(s.id)![axis] < share)) {
      const padding = axis === 'width' ? pad.left + pad.right : pad.top + pad.bottom;
      need[axis] = Math.max(
        need[axis],
        padding +
          (parent.gap ?? 12) * (members.length - 1) +
          members.reduce((n, s) => n + (s[sizing] === 'fill' ? share : projected.get(s.id)![axis]), 0),
      );
    }
  }
  const growX = !within(need.width, before.width) && parent.sizingX !== 'hug';
  const growY = !within(need.height, before.height) && parent.sizingY !== 'hug';
  if (growX || growY) {
    if ((growX && parent.sizingX === 'fill') || (growY && parent.sizingY === 'fill'))
      return blocked('This frame fills its parent. Make room in the parent first.');
    patches.set(parent.id, {
      ...parent,
      ...(growX ? { width: need.width } : {}),
      ...(growY ? { height: need.height } : {}),
    });
    projected = project();
  }
  const frame = projected.get(parent.id)!;
  const final = required();
  if (!within(final.width, frame.width) || !within(final.height, frame.height))
    return blocked('Make more room in this frame before inserting.');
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
        s.id !== card.id && s.id !== source.id && s.id !== target.id && s.kind !== 'frame' && world.has(s.id),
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
      requiresExpansion: growX || growY,
    },
  };
}
