import {
  ancestors,
  isOverlay,
  portableLinks,
  variableSubset,
  variableBindings,
  firstSheet,
  reviewDocument,
  type DocumentData,
  type Shape,
} from './contract';

import type { LayerKeys } from './smart-animate';
export type Presentation = {
  data: DocumentData;
  initial?: string;
  flowOnly?: boolean;
  layerKeys?: LayerKeys;
};

/** Walk the prototype from one starting frame. Overlay-only frames have no slide number. */
export function prototypeFlow(shapes: readonly Shape[], start: string) {
  const ids = new Map(shapes.map((s) => [s.id, s]));
  const entry = ids.get(start);
  if (!entry || entry.kind !== 'frame' || entry.hidden || entry.parent) return;
  const page = entry.page ?? firstSheet.id;
  const destinations = new Map<string, { frame: Shape; overlay: boolean }[]>();
  function owner(s: Shape | undefined) {
    if (!s || s.hidden || (s.page ?? firstSheet.id) !== page) return;
    const parents = ancestors(s, ids);
    if (parents.some((p) => p.hidden)) return;
    const frame = parents.at(-1) ?? s;
    return frame.kind === 'frame' ? frame : undefined;
  }
  for (const s of shapes) {
    // A frame's own link is not a hotspot in its slide. Diagram wires do not navigate.
    if (!s.parent || !s.to || s.kind === 'wire' || s.kind === 'comment') continue;
    const from = owner(s);
    if (!from) continue;
    const targets = [s.to, ...(s.condition ? [s.condition.otherwise] : [])].map((id) => owner(ids.get(id)));
    if (s.condition && targets.includes(undefined)) continue;
    for (const target of targets) {
      if (!target || from === target) continue;
      if (!destinations.has(from.id)) destinations.set(from.id, []);
      destinations
        .get(from.id)!
        .push({ frame: target, overlay: !!s.interaction && isOverlay(s.interaction) });
    }
  }
  const included = new Set([entry]);
  const screens = new Set([entry]);
  for (const source of included) {
    for (const { frame, overlay } of destinations.get(source.id) ?? []) {
      included.add(frame);
      if (!overlay) screens.add(frame);
    }
  }
  return { frames: [...included], screens: [...screens] };
}

/** Visible frames on one page. Unframed notes and links to them stay with the author. */
export function presentationDocument(
  data: DocumentData,
  page = firstSheet.id,
  start?: string,
  scope: 'page' | 'flow' = 'page',
): Presentation {
  const { shapes } = reviewDocument({
    ...data,
    shapes: data.shapes.filter((s) => (s.page ?? firstSheet.id) === page),
  });
  const ids = new Map(shapes.map((s) => [s.id, s]));
  const frames = new Map<string, string>();
  const flow = scope === 'flow' && start ? prototypeFlow(shapes, start) : undefined;
  if (scope === 'flow' && !flow) throw Error('Choose a visible starting frame on this page.');
  const included = flow && new Set(flow.frames.map((frame) => frame.id));
  for (const item of shapes) {
    if (item.kind !== 'frame' && !item.parent) continue;
    const owner = ancestors(item, ids).at(-1)?.id ?? item.id;
    if (!included || included.has(owner)) frames.set(item.id, owner);
  }
  if (!frames.size) throw Error('This page has no visible frames.');
  const visible = shapes.filter((s) => {
    if (s.kind !== 'wire') return frames.has(s.id);
    return frames.has(s.from!) && frames.get(s.from!) === frames.get(s.to!);
  });
  // IDs and layer names can carry author notes. Keep only links between playback items.
  const keys = new Map(visible.map((s, i) => [s.id, 'p' + i]));
  const key = (id?: string) => (id ? keys.get(id) : undefined);
  // Local equality keys are enough for smart transitions. Never include the raw layer names.
  const names = new Map<string, number>();
  const layerKeys: Record<string, number> = {};
  if (
    visible.some(
      (s) =>
        s.to &&
        key(s.to) &&
        s.interaction?.action === 'navigate' &&
        s.interaction.transition.effect === 'smart',
    )
  ) {
    for (const s of visible) {
      const name = s.name?.trim();
      if (!name || !s.parent) continue;
      if (!names.has(name)) names.set(name, names.size + 1);
      layerKeys[keys.get(s.id)!] = names.get(name)!;
    }
  }
  const filtered = visible.map((s) => ({ ...s, ...portableLinks(s, key) }));
  const variables = variableSubset(data.variables, filtered);
  const local = new Map(variables?.map((v, i) => [v.id, 'v' + i]));
  const items = filtered.map((s, i): Shape => ({
    ...s,
    id: keys.get(s.id)!,
    z: i,
    name: undefined,
    flowName: undefined,
    page: undefined,
    group: undefined,
    locked: undefined,
    parent: key(s.parent),
    from: key(s.from),
    ...variableBindings(s, (id) => local.get(id)),
  }));
  return {
    data: {
      version: 1,
      title: 'Presentation',
      shapes: items,
      ...(variables?.length && {
        variables: variables.map((v, i) => ({
          id: local.get(v.id)!,
          name: 'Value ' + (i + 1),
          initial: v.initial,
          ...(v.labels && { labels: v.labels }),
        })),
      }),
    },
    initial: start ? key(frames.get(start)) : undefined,
    ...(flow && { flowOnly: true }),
    ...(names.size && { layerKeys }),
  };
}
