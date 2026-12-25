import type { Board } from './model';
import {
  ancestors,
  descendants,
  firstSheet,
  uid,
  layoutSources,
  linkedLayoutFields,
  type Shape,
  type LayoutLink,
} from './contract';
import { projectScene } from './projection';
import { frameScene } from './scene';

/** Source IDs on the same board. Only direct children can be bound to notes. */
export type ScreenDesign = {
  frame: string;
  title: string;
  action: string;
  index?: string;
  accent?: string;
  /** Follow style edits on original layers. Content and positioning stay local. */
  linked?: boolean;
  /** Also inherit dimensions and child placement. Requires linked appearance. */
  followLayout?: boolean;
};

/** Suggest bindings for a visible top-level frame, preferring previously assigned roles. */
export function screenDesign(items: readonly Shape[], frameId: string): ScreenDesign | undefined {
  const frame = items.find((s) => s.id === frameId);
  if (!frame || frame.kind !== 'frame' || frame.hidden || frame.parent) return;
  const layers = items.filter((s) => s.parent === frame.id && !s.hidden);
  const texts = layers.filter((s) => s.kind === 'text');
  const buttons = layers.filter((s) => s.kind === 'button');
  const title = texts.find((s) => s.storySlot?.role === 'title') ?? texts.sort((a, b) => b.size - a.size)[0];
  const action = buttons.find((s) => s.storySlot?.role === 'action') ?? buttons[0];
  if (!title || !action) return;
  const index = texts.find((s) => s.id !== title.id && s.storySlot?.role === 'index');
  const accent = layers.find((s) => s.kind === 'rect' && s.storySlot?.role === 'accent');
  return {
    frame: frame.id,
    title: title.id,
    action: action.id,
    ...(index && { index: index.id }),
    ...(accent && { accent: accent.id }),
  };
}

/** Recover the original bindings for extending a linked screen. */
export function linkedScreenDesign(items: readonly Shape[], screenId: string): ScreenDesign | undefined {
  const screen = items.find((s) => s.id === screenId);
  if (!screen?.instanceOf || screen.kind !== 'frame' || !screen.sourceNote) return;
  const frame = items.find((s) => s.id === screen.instanceOf);
  if (!frame || frame.parent || frame.hidden || frame.instanceOf) return;
  const originals = new Set(
    items.filter((s) => s.parent === frame.id && !s.hidden && !s.instanceOf).map((s) => s.id),
  );
  const fields: Partial<ScreenDesign> = {};
  for (const s of items) {
    if (s.parent !== screenId || !s.storySlot) continue;
    const role = s.storySlot.role;
    if (!s.instanceOf || !originals.has(s.instanceOf) || (fields[role] && fields[role] !== s.instanceOf))
      return;
    fields[role] = s.instanceOf;
  }
  if (!fields.title || !fields.action) return;
  return {
    ...fields,
    frame: frame.id,
    title: fields.title,
    action: fields.action,
    linked: true,
    ...(screen.layoutLink && { followLayout: true }),
  };
}

// These overrides belong to the screen, even after resetting its appearance.
export function screenOverrides(s: Shape) {
  const keep = ['text'];
  if (s.marks?.length || s.overrides?.includes('marks')) keep.push('marks');
  if (s.kind === 'image') keep.push('source', 'crop');
  if (s.storySlot?.role === 'index') keep.push('ink');
  if (s.storySlot?.role === 'accent') keep.push('fill', 'gradient', 'outline');
  return keep;
}

export function designLayers(items: readonly Shape[], frame: Shape) {
  if (frame.kind !== 'frame' || !frame.instanceOf) return [];
  const sources = descendants(items, [frame.instanceOf]);
  const copies = descendants(items, [frame.id]);
  return items.filter(
    (s) => copies.has(s.id) && s.instanceOf && (sources.has(s.instanceOf) || s.designChange === 'moved'),
  );
}

/** Local position, size or rotation fields on this layer. */
export function layoutOverrides(item: Shape) {
  return linkedLayoutFields(item).filter((field) => item.layoutLink?.[field] !== undefined);
}

/** Start following an existing design without discarding differences.
 * Reset just one field or a screen, or freeze its geometry and keep style links. */
export function editScreenLayout(
  board: Board,
  screenId: string,
  action: 'link' | 'reset' | 'freeze',
  only?: { layer: string; field?: Exclude<keyof LayoutLink, 'above'> },
) {
  const items = board.get().shapes;
  const index = new Map(items.map((s) => [s.id, s]));
  const screen = index.get(screenId);
  if (!screen?.instanceOf || screen.kind !== 'frame' || screen.parent) throw Error('Choose a linked screen.');
  const layers = designLayers(items, screen);
  if (only && (action !== 'reset' || !layers.some((s) => s.id === only.layer)))
    throw Error('Choose a layer in this screen.');
  const sources = action === 'link' ? layoutSources(items) : undefined;
  const changes: Shape[] = [];
  for (const s of layers) {
    if (only && only.layer !== s.id) continue;
    if ([s, ...ancestors(s, index)].some((item) => item.hidden || item.locked))
      throw Error('Show and unlock the linked layers first.');
    if (action === 'freeze') {
      if (s.layoutLink) changes.push({ ...s, layoutLink: undefined });
    } else if (sources && !s.layoutLink) {
      const base = sources.get(s.instanceOf!)!;
      const link: LayoutLink = {};
      if (s.storySlot?.role === 'action') {
        const peers = layers.filter(
          (item) =>
            item.parent === s.parent && item.instanceOf === s.instanceOf && item.storySlot?.role === 'action',
        );
        const above = peers.length - peers.indexOf(s) - 1;
        if (above > 0 && above <= 11) link.above = above;
      }
      for (const field of linkedLayoutFields(s)) {
        const original = field === 'y' && link.above ? base.y - link.above * (s.height + 10) : base[field];
        if (Math.abs(s[field] - original) > 1e-7) link[field] = s[field];
      }
      changes.push({ ...s, layoutLink: link });
    } else if (action === 'reset' && s.layoutLink) {
      const link = { ...s.layoutLink };
      const fields = layoutOverrides(s).filter((field) => !only?.field || only.field === field);
      if (!fields.length) continue;
      for (const field of fields) delete link[field];
      changes.push({ ...s, layoutLink: link });
    }
  }
  if (changes.length) board.edit(changes);
  return changes.length;
}

export const appearanceLabels = {
  size: 'Font size',
  font: 'Font family',
  bold: 'Bold',
  align: 'Alignment',
  lineHeight: 'Line height',
  letterSpacing: 'Letter spacing',
  fitText: 'Fit text',
  ink: 'Ink',
  fill: 'Fill',
  gradient: 'Gradient',
  outline: 'Outline',
  stroke: 'Stroke color',
  weight: 'Stroke width',
  dash: 'Stroke pattern',
  radius: 'Corner radius',
  opacity: 'Opacity',
  sides: 'Sides',
  innerRadius: 'Inner radius',
} as const;
export type AppearanceField = keyof typeof appearanceLabels;
const appearanceFields = Object.keys(appearanceLabels) as AppearanceField[];

/** Style fields that can independently resume following a linked screen design. */
export function appearanceOverrides(item: Shape): AppearanceField[] {
  const { overrides } = item;
  if (!item.instanceOf || !overrides?.length) return [];
  const keep = screenOverrides(item);
  return appearanceFields.filter((field) => overrides.includes(field) && !keep.includes(field));
}

export function appearanceResetLabel(field: AppearanceField) {
  return 'Reset ' + appearanceLabels[field].toLowerCase() + ' to design';
}

/** Reset an appearance field or layer, or reset/detach a screen in a single edit. */
export function editScreenAppearance(
  board: Board,
  screenId: string,
  action: 'reset' | 'detach',
  only?: { layer: string; field?: AppearanceField },
) {
  const items = board.get().shapes;
  const byId = new Map(items.map((s) => [s.id, s]));
  const frame = byId.get(screenId);
  if (!frame?.instanceOf || frame.kind !== 'frame') throw Error('Choose a linked screen.');
  const layers = designLayers(items, frame);
  if (only && (action !== 'reset' || !layers.some((s) => s.id === only.layer)))
    throw Error('Choose a linked layer in this screen to reset.');
  if (only?.field !== undefined && !appearanceFields.includes(only.field))
    throw Error('Choose an appearance field.');
  const changes: Shape[] = [];
  for (const s of layers) {
    if (only && s.id !== only.layer) continue;
    if ([s, ...ancestors(s, byId)].some((item) => item.hidden || item.locked))
      throw Error('Show and unlock the linked layers first.');
    const keep = screenOverrides(s);
    if (action === 'detach')
      changes.push({
        ...s,
        instanceOf: undefined,
        overrides: undefined,
        layoutLink: undefined,
        designChange: undefined,
      });
    else if (only) {
      const reset = new Set<string>(
        appearanceOverrides(s).filter((field) => only.field === undefined || field === only.field),
      );
      if (reset.size) changes.push({ ...s, overrides: s.overrides?.filter((k) => !reset.has(k)) });
    } else if (s.overrides?.some((k) => !keep.includes(k))) changes.push({ ...s, overrides: keep });
  }
  if (changes.length) board.edit(changes);
  return changes.length;
}

export function linkedLayer(
  item: Shape,
  source: Shape,
  design: Pick<ScreenDesign, 'linked' | 'followLayout'>,
  above = 0,
): Shape {
  if (!design.linked || source.instanceOf || item.kind === 'wire') return item;
  return {
    ...item,
    instanceOf: source.id,
    overrides: screenOverrides(item),
    ...(design.followLayout && { layoutLink: above ? { above } : {} }),
  };
}

export function copyDesignLayer(s: Shape, byId: ReadonlyMap<string, Shape>) {
  const parent = s.parent && byId.get(s.parent);
  const item: Shape = { ...s, x: s.x - (parent ? parent.x : 0), y: s.y - (parent ? parent.y : 0) };
  for (const key of [
    'to',
    'from',
    'condition',
    'interaction',
    'assignment',
    'displayVariable',
    'flowName',
    'sourceNote',
    'sourceWire',
    'storyRoot',
    'storySlot',
    'variantSet',
    'variantValues',
    'instanceOf',
    'layoutLink',
    'designChange',
    'overrides',
    'library',
    'component',
    'props',
    'style',
    'colorMode',
    'textStyle',
    'branchOf',
    'collapsed',
    'group',
    'locked',
    'layout',
    'sizingX',
    'sizingY',
    'insets',
    'rowGap',
    'crossAlign',
    'distribute',
  ] as const)
    delete item[key];
  return item;
}

/** Resolve the displayed layout once, excluding source behavior and component bindings. */
export function prepareScreen(items: readonly Shape[], design: ScreenDesign) {
  if (design.followLayout && !design.linked) throw Error('Link appearance before following layout.');
  const frame = items.find((s) => s.id === design.frame);
  if (!frame || frame.kind !== 'frame' || frame.hidden || frame.parent)
    throw Error('Choose a visible top-level frame.');
  const page = frame.page ?? firstSheet.id;
  const scene = projectScene(items.filter((s) => (s.page ?? firstSheet.id) === page));
  const root = scene.find((s) => s.id === frame.id)!;
  const visible = frameScene(scene, root);
  const byId = new Map(visible.map((s) => [s.id, s]));
  function binding(id: string, kind: Shape['kind']) {
    const item = byId.get(id);
    if (item?.kind !== kind || item.parent !== root.id)
      throw Error('Choose visible layers directly inside the design frame.');
    return item;
  }
  binding(design.title, 'text');
  const action = binding(design.action, 'button');
  if (design.index !== undefined) binding(design.index, 'text');
  if (design.accent !== undefined) binding(design.accent, 'rect');
  if (design.index === design.title) throw Error('Choose different layers for the title and step number.');
  if (
    design.linked &&
    [root.id, design.title, design.action, design.index, design.accent].some(
      (id) => id && byId.get(id)?.instanceOf,
    )
  )
    throw Error('Choose original layers for a linked design, or turn off Link appearance.');
  const layers = visible.filter(
    (s) => s.kind !== 'wire' && s.kind !== 'embed' && (s.kind !== 'button' || s.id === action.id),
  );
  const links = visible.filter((s) => s.kind === 'wire');
  const local = (s: Shape) => copyDesignLayer(s, byId);
  const snapshot = layers.map(local);
  const shell = snapshot.find((s) => s.id === root.id)!;
  const button = snapshot.find((s) => s.id === action.id)!;
  const gap = button.height + 10;
  if (
    button.x < 0 ||
    button.y < 0 ||
    button.x + button.width > root.width ||
    button.y + button.height > root.height
  )
    throw Error('Move the button inside the design frame.');
  return {
    width: root.width,
    height: root.height,
    layerCount: snapshot.length,
    build(target: Shape, slots: Shape[]) {
      const ids = new Map(snapshot.map((s) => [s.id, s.id === root.id ? target.id : uid()]));
      const actions = slots.filter((s) => s.storySlot?.role === 'action');
      const page = target.page;
      const screen: Shape = {
        ...structuredClone(shell),
        id: target.id,
        x: target.x,
        y: target.y,
        z: target.z,
        text: target.text,
        page,
        sourceNote: target.sourceNote,
        storyRoot: target.storyRoot,
        flowName: target.flowName,
      };
      const children: Shape[] = [];
      for (const layer of snapshot) {
        if (layer.id === root.id) continue;
        const copy: Shape = { ...layer, id: ids.get(layer.id)!, parent: ids.get(layer.parent!), page };
        if (layer.id === button.id) {
          for (const [i, slot] of actions.entries()) {
            const y = button.y - (actions.length - i - 1) * gap;
            if (
              i < actions.length - 1 &&
              (y < 0 ||
                snapshot.some(
                  (other) =>
                    other.id !== button.id &&
                    other.parent === root.id &&
                    other.x < button.x + button.width &&
                    other.x + other.width > button.x &&
                    other.y < y + button.height &&
                    other.y + other.height > y,
                ))
            )
              throw Error(
                'This design needs more space above the button for branching. Move the button down or choose another frame.',
              );
            children.push(
              linkedLayer(
                {
                  ...copy,
                  id: i === 0 ? copy.id : uid(),
                  text: slot.text,
                  marks: undefined,
                  to: slot.to,
                  storySlot: slot.storySlot,
                  sourceWire: slot.sourceWire,
                  y,
                },
                action,
                design,
                actions.length - i - 1,
              ),
            );
          }
          continue;
        }
        const role =
          layer.id === design.title
            ? 'title'
            : layer.id === design.index
              ? 'index'
              : layer.id === design.accent
                ? 'accent'
                : undefined;
        if (role) {
          const slot = slots.find((s) => s.storySlot?.role === role)!;
          copy.storySlot = slot.storySlot;
          if (role === 'accent') {
            copy.fill = slot.fill;
            copy.gradient = undefined;
            copy.outline = undefined;
          } else {
            copy.text = slot.text;
            copy.marks = undefined;
            if (role === 'index') copy.ink = slot.ink;
          }
        }
        children.push(linkedLayer(copy, byId.get(layer.id)!, design));
      }
      for (const line of links) {
        const from = ids.get(line.from!),
          to = ids.get(line.to!);
        if (from && to) children.push({ ...local(line), id: uid(), from, to, page });
      }
      return { screen: linkedLayer(screen, frame, design), children: structuredClone(children) };
    },
  };
}
