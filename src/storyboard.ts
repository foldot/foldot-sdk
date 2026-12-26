import type { ChoiceRename } from './flow-choices';
import { prepareScreen, type ScreenDesign } from './screen-design';
import type { Board } from './model';
import {
  ancestors,
  firstSheet,
  maxBoardShapes,
  shape,
  isDiagramKind,
  projectFrames,
  type Shape,
} from './contract';
import { bendBounds, diagramPaths } from './connector';
import { rotatedBounds } from './viewport';
import { readingOrder } from './layout';

type Sources = ReadonlyMap<string, Shape>;
const pageOf = (s: Shape) => s.page ?? firstSheet.id;

/** A nested source is eligible only with its full, editable ancestry.
 * A generated screen's decorations are never steps in another flow. */
export function prototypeSource(s: Shape, ids?: Sources) {
  if (!(s.kind === 'note' || isDiagramKind(s.kind)) || s.hidden || s.locked || s.group || s.storySlot)
    return false;
  if (!s.parent) return true;
  if (!ids || typeof ids.get !== 'function') return false;
  const parents = ancestors(s, ids);
  return (
    !!parents.length &&
    !parents.at(-1)!.parent &&
    parents.every(
      (f) =>
        f.kind === 'frame' &&
        !f.hidden &&
        !f.locked &&
        !f.group &&
        !f.sourceNote &&
        !f.storyRoot &&
        pageOf(f) === pageOf(s),
    )
  );
}

export function canPrototype(notes: readonly Shape[], ids?: Sources) {
  return (
    notes.length >= 2 &&
    new Set(notes.map((s) => s.id)).size === notes.length &&
    notes.every((s) => prototypeSource(s, ids) && pageOf(s) === pageOf(notes[0]))
  );
}

/** A path in the editor is derived from the current frame names, never stored. */
export function sourcePath(s: Shape, ids: Sources) {
  return ancestors(s, ids)
    .reverse()
    .map((f) => f.name?.trim() || f.text.trim() || 'Untitled frame')
    .join(' / ');
}

function sourceGeometry(notes: readonly Shape[], items: readonly Shape[]) {
  const ids = new Map(items.map((s) => [s.id, s]));
  if (!canPrototype(notes, ids))
    throw Error('Choose at least two visible, unlocked steps on one page. Check their frames and groups.');
  const pageItems = items.filter((s) => pageOf(s) === pageOf(notes[0]));
  const scene = projectFrames(pageItems);
  const world = new Map(scene.map((s) => [s.id, s]));
  const steps = notes.map((s) => (s.parent ? world.get(s.id) : s));
  if (!steps.every((s): s is Shape => !!s && prototypeSource(s, ids)))
    throw Error('A source step is missing or unavailable.');
  return { steps, scene };
}

/** Editable screens. Notes are only read again on an explicit update. */
export function prototypeFromNotes(notes: readonly Shape[], items: readonly Shape[], design?: ScreenDesign) {
  return buildScreens(notes, items, design);
}

function byParent(items: readonly Shape[]) {
  const groups = new Map<string, Shape[]>();
  for (const item of items) {
    if (!item.parent) continue;
    const children = groups.get(item.parent) ?? [];
    children.push(item);
    groups.set(item.parent, children);
  }
  return groups;
}
const capacityError = () => Error('Not enough room on this board. Choose fewer steps or a simpler design.');

function buildScreens(
  notes: readonly Shape[],
  items: readonly Shape[],
  design?: ScreenDesign,
  start?: string,
) {
  const template = design && prepareScreen(items, design);
  const available = maxBoardShapes - items.length;
  if (notes.length * (template?.layerCount ?? 5) > available) throw capacityError();
  const geometry = sourceGeometry(notes, items);
  const draft = generate(geometry.steps, geometry.scene, start, template?.width, template?.height);
  if (!template) {
    if (draft.length > available) throw capacityError();
    return draft;
  }
  const slots = byParent(draft);
  const screens: Shape[] = [],
    layers: Shape[] = [];
  for (const frame of draft.filter((s) => s.kind === 'frame')) {
    const { screen, children } = template.build(frame, slots.get(frame.id)!);
    if (screens.length + 1 + layers.length + children.length > available) throw capacityError();
    screens.push(screen);
    for (const child of children) layers.push(child);
  }
  return [...screens, ...layers].map((s, i) => ({ ...s, z: draft[0].z + i }));
}

const label = (text: string) => text.trim().replace(/\s+/gu, ' ');

// Trace destinations once, but let two named routes to the same step
// describe different choices. An unlabelled link is only a fallback.
function connections(nodes: readonly Shape[], items: readonly Shape[]) {
  const steps = new Map(
    nodes.map((s) => [s.id, new Map<string, Map<string, { rank: number; wireId?: string }>>()]),
  );
  for (const [i, s] of items.entries()) {
    if (s.hidden || !s.to) continue;
    const source = s.kind === 'wire' ? s.from! : s.id;
    const links = steps.get(source);
    if (!links || source === s.to) continue;
    const caption = s.kind === 'wire' ? label(s.text) : '';
    const captions = links.get(s.to);
    const origin = { rank: i, wireId: s.kind === 'wire' ? s.id : undefined };
    if (!captions) links.set(s.to, new Map([[caption, origin]]));
    else if (caption && !captions.has(caption)) {
      captions.set(caption, { ...origin, rank: captions.get('')?.rank ?? i });
      captions.delete('');
    }
  }
  return steps;
}

function sourceLinks(items: readonly Shape[], all: Sources) {
  const index = new Map(items.filter((s) => prototypeSource(s, all)).map((s) => [s.id, s]));
  return { index, outgoing: connections([...index.values()], items) };
}

function traceSources({ index, outgoing }: ReturnType<typeof sourceLinks>, starts: string[]) {
  const reachable = new Set(starts);
  let excluded = 0;
  for (const id of reachable) {
    for (const to of outgoing.get(id)!.keys()) {
      if (!index.has(to)) {
        excluded++;
        continue;
      }
      reachable.add(to);
    }
  }
  return { nodes: [...reachable].map((id) => index.get(id)!), excluded };
}

/** Find playable starts that can reach the selected step, without changing
 * the direction of a link or adding disconnected steps to a prototype. */
export function prototypeStarts(items: readonly Shape[], selected: string) {
  const all = new Map(items.map((s) => [s.id, s]));
  const step = all.get(selected);
  const starts: string[] = [];
  const entries: string[] = [];
  if (!step || !prototypeSource(step, all)) return { starts, entries, suggested: undefined };
  const page = items.filter((s) => pageOf(s) === pageOf(step));
  const nodes = page.filter((s) => prototypeSource(s, all));
  const outgoing = connections(nodes, page);
  const incoming = new Map<string, string[]>();
  let canStart = false;
  for (const [from, links] of outgoing) {
    for (const to of links.keys()) {
      if (!outgoing.has(to)) continue;
      if (from === selected) canStart = true;
      const previous = incoming.get(to) ?? [];
      previous.push(from);
      incoming.set(to, previous);
    }
  }
  const upstream = new Set([selected]);
  for (const id of upstream) {
    for (const from of incoming.get(id) ?? []) upstream.add(from);
  }
  // Keep an explicit starting step first. For a terminal step, only
  // preselect a unique entry. Merges and closed loops need a choice.
  if (canStart) starts.push(selected);
  const middle: string[] = [];
  for (const id of upstream) {
    if (id !== selected) (incoming.has(id) ? middle : entries).push(id);
  }
  starts.push(...entries, ...middle);
  const suggested = canStart ? selected : entries.length === 1 ? entries[0] : undefined;
  return { starts, entries, suggested };
}

/** Trace visible connections from a single start. Repeated destinations,
 * joins and cycles generate one screen per source. Only apply() writes. */
export function planFlowPrototype(board: Board, startId: string, design?: ScreenDesign) {
  const base = board.get();
  const first = base.shapes.find((s) => s.id === startId);
  const all = new Map(base.shapes.map((s) => [s.id, s]));
  if (!first || !prototypeSource(first, all))
    throw Error(
      'Choose a visible note or diagram shape. Unlock it and its frames and remove any group first.',
    );
  const page = first.page ?? firstSheet.id;
  const items = base.shapes.filter((s) => (s.page ?? firstSheet.id) === page);
  const { nodes, excluded } = traceSources(sourceLinks(items, all), [startId]);
  if (nodes.length < 2)
    throw Error('Connect this step to another visible, unlocked note or diagram shape on the canvas.');
  const generated = buildScreens(nodes, base.shapes, design, startId);
  const containers = [...new Set(nodes.flatMap((s) => (s.parent ? [ancestors(s, all).at(-1)!.id] : [])))];
  const frames = generated.filter((s) => s.kind === 'frame' && !s.parent);
  const ordered = frames.map((s) => s.sourceNote!);
  const ids = frames.map((s) => s.id);
  return {
    sources: ordered,
    containers,
    excluded,
    preview: structuredClone(generated),
    apply() {
      if (board.get() !== base)
        throw Error('The board changed. Refresh the preview before creating screens.');
      board.edit(generated);
      return ids;
    },
  };
}

function generate(
  notes: readonly Shape[],
  items: readonly Shape[],
  startNote?: string,
  width = 320,
  screenHeight?: number,
  keepReadingOrder = false,
  existingNumbers?: ReadonlyMap<string, number>,
) {
  let order = readingOrder([...notes]);
  const page = order[0].page;
  const steps = connections(order, items);
  const targets = new Set<string>();
  for (const links of steps.values())
    for (const id of links.keys()) {
      if (steps.has(id)) targets.add(id);
      else links.delete(id);
    }
  if (startNote) {
    const start = order.findIndex((s) => s.id === startNote);
    if (start > 0) order.unshift(...order.splice(start, 1));
  }
  if (!targets.size) {
    for (let i = 1; i < order.length; i++)
      steps.get(order[i - 1].id)!.set(order[i].id, new Map([['', { rank: i }]]));
  } else if (!startNote) {
    const start = order.findIndex((s) => !targets.has(s.id) && steps.get(s.id)!.size);
    if (start > 0) order.unshift(...order.splice(start, 1));
  }
  // A fork can point to a higher row or back to the start. Follow arrows
  // before numbering screens so a destination cannot precede its source.
  if (targets.size && !keepReadingOrder) {
    const queue = new Set([order[0].id]);
    for (const id of queue) for (const to of steps.get(id)!.keys()) queue.add(to);
    const rank = new Map([...queue].map((id, i) => [id, i]));
    order = order.sort((a, b) => (rank.get(a.id) ?? order.length) - (rank.get(b.id) ?? order.length));
  }
  // A review can reorder choices without moving the existing frames.
  // Preserve their generated numbers and append new screens in trace order.
  if (existingNumbers)
    order.sort((a, b) => (existingNumbers.get(a.id) ?? Infinity) - (existingNumbers.get(b.id) ?? Infinity));
  const left = Math.min(...order.map((s) => s.x));
  const cols = Math.min(4, order.length);
  const compact = (s: Shape) => {
    const words = Array.from(label(s.text));
    return words.length > 64 ? words.slice(0, 63).join('') + '…' : words.join('');
  };
  const routes = new Map(
    order.map(({ id }) => {
      const choices = [...steps.get(id)!].flatMap(([target, captions]) =>
        [...captions].map(([caption, origin]) => ({ target, caption, ...origin })),
      );
      return [id, choices.sort((a, b) => a.rank - b.rank)];
    }),
  );
  const height =
    screenHeight ?? 432 + 60 * Math.max(0, ...Array.from(routes.values(), (to) => to.length - 2));
  let top = Math.max(...order.map((s) => s.y + s.height)) + 100;
  // Reserve the displayed footprint of enclosing frames and overflowing
  // children. Authored child x/y are relative and may be ignored by layout.
  const sceneIds = new Map(items.map((s) => [s.id, s]));
  for (const s of items) {
    if (
      s.hidden ||
      s.kind === 'wire' ||
      s.kind === 'comment' ||
      (s.parent && ancestors(s, sceneIds).some((p) => p.hidden))
    )
      continue;
    const b = rotatedBounds(s);
    if (b.x + b.width >= left - 40 && b.x <= left + cols * (width + 88))
      top = Math.max(top, b.y + b.height + 100);
  }
  // Source loops can extend well below the lowest node. Leave the same
  // margin beneath the visible curve as beneath the original artwork.
  const sourceIds = new Map(order.map((s) => [s.id, s]));
  const links = items.filter(
    (s) => s.kind === 'wire' && !s.hidden && sourceIds.has(s.from!) && sourceIds.has(s.to!),
  );
  for (const bounds of bendBounds(diagramPaths(links, sourceIds))) {
    top = Math.max(top, bounds.y + bounds.height + 100);
  }
  const number = (i: number) => String(i + 1).padStart(2, '0');
  const names = new Set(items.map((item) => item.flowName));
  let n = 1;
  while (names.has('Flow ' + n)) n++;
  const frames = order.map((s, i) =>
    shape('frame', left + (i % cols) * (width + 88), top + Math.floor(i / cols) * (height + 100), {
      page,
      width,
      height,
      fill: '#fffdf8',
      text: 'Screen ' + number(i),
      sourceNote: s.id,
      ...(i === 0 && { flowName: 'Flow ' + n }),
    }),
  );
  for (const frame of frames.slice(1)) frame.storyRoot = frames[0].id;
  const index = new Map(order.map((s, i) => [s.id, i]));
  const result = [...frames];
  for (const [i, note] of order.entries()) {
    const parent = frames[i].id;
    const text = compact(note) || 'Step ' + number(i);
    const outgoing = routes.get(note.id)!;
    result.push(
      shape('rect', 24, 24, {
        page,
        parent,
        width: 272,
        height: 112,
        fill: note.fill,
        radius: 14,
        storySlot: { role: 'accent', value: note.fill },
      }),
      shape('text', 40, 36, {
        page,
        parent,
        width: 238,
        height: 88,
        text: number(i),
        storySlot: { role: 'index', value: number(i), ink: note.ink },
        size: 58,
        bold: true,
        ink: note.ink,
        align: 'left',
      }),
      shape('text', 24, 154, {
        page,
        parent,
        width: 272,
        height: 114,
        text,
        storySlot: { role: 'title', value: text },
        size: text.length > 36 ? 16 : text.length > 24 ? 20 : 26,
        ink: '#172f39',
        bold: true,
        align: 'left',
      }),
    );
    const actions = outgoing.length
      ? outgoing
      : [{ target: order[0].id, caption: 'Restart', wireId: undefined }];
    let abbreviated = 0;
    actions.forEach(({ target, caption, wireId }, j) => {
      const dest = index.get(target)!;
      const title = caption || label(order[dest].text);
      const chars = Array.from(title);
      const captions = steps.get(note.id)!.get(target);
      let text = title && chars.length <= 25 ? title : 'Go to ' + number(dest);
      if (captions && captions.size > 1 && chars.length > 25) {
        // Preserve the ending too, as qualifiers often come last.
        const summary = chars.slice(0, 8).join('') + '…' + chars.slice(-8).join('');
        do {
          text = ++abbreviated + ' · ' + summary;
        } while (captions.has(text));
      }
      result.push(actionButton(frames[i], frames[dest].id, text, j, actions.length, wireId));
    });
  }
  const z = Date.now();
  return result.map((s, i) => ({ ...s, z: z + i }));
}

function actionButton(
  frame: Shape,
  to: string,
  text: string,
  index: number,
  total: number,
  sourceWire?: string,
) {
  return shape('button', 24, frame.height - 14 - 60 * (total - index), {
    page: frame.page,
    parent: frame.id,
    width: 272,
    height: 50,
    fill: index ? '#d8eee8' : '#104b48',
    ink: index ? '#104b48' : '#ffffff',
    text,
    to,
    size: 15,
    storySlot: { role: 'action', value: text },
    ...(sourceWire ? { sourceWire } : {}),
  });
}

// Reserve exact matches before pairing renamed choices. A sibling that
// survives a deletion keeps its ID, including on boards from earlier builds.
function matchActions(actions: Shape[], existing: Shape[], former: Map<string, Map<string, string>>) {
  const unmatched = new Set(existing);
  const byWire = new Map<string, Shape>();
  const exact = new Map<string, Map<string, Shape>>();
  for (const button of existing) {
    if (!button.to) continue;
    if (button.sourceWire) byWire.set(button.sourceWire, button);
    const group = exact.get(button.to) ?? new Map<string, Shape>();
    group.set(button.storySlot!.value, button);
    exact.set(button.to, group);
  }
  // A newly added parallel route can otherwise take the ID of a renamed one.
  // Reserve known renames before matching unchanged captions and destinations.
  const take = (action: Shape, label?: string) => {
    const button = label && exact.get(action.to!)?.get(label);
    return button && unmatched.delete(button) ? button : undefined;
  };
  // Resolve durable identities before any caption match, including a
  // simultaneous swap of labels or destinations after saving and reopening.
  // A redirected wire keeps the same button across destination changes.
  const matches = actions.map((action) => {
    const button = action.sourceWire ? byWire.get(action.sourceWire) : undefined;
    return button && unmatched.delete(button) ? button : undefined;
  });
  for (const [i, action] of actions.entries())
    matches[i] ??= take(action, former.get(action.to!)?.get(action.text));
  for (const [i, action] of actions.entries()) matches[i] ??= take(action, action.text);
  const remaining = new Map<string, Shape[]>();
  for (const button of [...unmatched].reverse()) {
    if (!button.to) continue;
    const group = remaining.get(button.to) ?? [];
    group.push(button);
    remaining.set(button.to, group);
  }
  for (const [i, action] of actions.entries()) {
    if (matches[i]) continue;
    const button = remaining.get(action.to!)?.pop();
    if (button) {
      matches[i] = button;
      unmatched.delete(button);
    }
  }
  return { matches, unmatched };
}

export type PrototypeChange = {
  screen: string;
  field: 'Title' | 'Accent' | 'Number' | 'Button' | 'Screen' | 'Navigation';
  /** Stable identities and visible destinations for a proposed button retarget. */
  destination?: {
    buttonId: string;
    wireId: string;
    from: string;
    to: string;
    oldTitle: string;
    newTitle: string;
    oldLabel: string;
    newLabel: string;
  };
  before?: string;
  after?: string;
  kept?: string;
};

/** The first screen owns the group, independent of flow name and canvas positions. */
export function prototypeSources(items: readonly Shape[], frameId: string) {
  const frame = items.find((s) => s.id === frameId && s.kind === 'frame');
  if (!frame?.sourceNote) return;
  const id = frame.storyRoot ?? frame.id;
  const root = items.find((s) => s.id === id && s.kind === 'frame' && s.sourceNote && !s.storyRoot);
  if (!root) return;
  return [root, ...items.filter((s) => s.storyRoot === id)];
}

// Share page geometry, link lookups and layer references across the
// prototypes in one export. Never reuse an index after the board changes.
function reviewPage(shapes: readonly Shape[], page: string) {
  const items = shapes.filter((s) => pageOf(s) === page);
  const byId = new Map(items.map((s) => [s.id, s]));
  const scene = projectFrames(items);
  const world = new Map(scene.map((s) => [s.id, s]));
  const siblings = new Map<string, Shape[]>();
  const outgoing = new Map<string, Shape[]>();
  for (const s of scene) {
    if (!s.to || s.hidden) continue;
    const id = s.kind === 'wire' ? s.from! : s.id;
    const links = outgoing.get(id) ?? [];
    links.push(s);
    outgoing.set(id, links);
  }
  const references = new Set<string>();
  const parents = new Map<string, string>();
  for (const s of shapes) {
    if (s.parent) parents.set(s.id, s.parent);
    for (const id of [s.anchor, s.to, s.condition?.otherwise, s.from, s.instanceOf])
      if (id) references.add(id);
    if (s.storyRoot && pageOf(s) === page) {
      const members = siblings.get(s.storyRoot) ?? [];
      members.push(s);
      siblings.set(s.storyRoot, members);
    }
  }
  return {
    outgoing,
    byId,
    scene,
    world,
    siblings,
    references,
    parents,
    existingByFrame: byParent(items),
    sources: sourceLinks(items, byId),
    occupied: scene.filter((s) => !s.parent && !s.hidden && s.kind !== 'wire' && s.kind !== 'comment'),
    topZ: items.reduce((z, s) => Math.max(z, s.z), 0),
  };
}

export type PrototypeUpdate = {
  frameId: string;
  changes: number;
  kept: number;
  connected: number;
  unavailable?: string;
};

/** Check the whole linked prototype once for each group represented in an
 * export. Use the normal review rules, including protection for manual edits.
 * Return only groups that need attention. This never applies a change. */
export function prototypeUpdates(board: Board, frameIds: readonly string[]): PrototypeUpdate[] {
  const base = board.get();
  const ids = new Map(base.shapes.map((s) => [s.id, s]));
  const pages = new Map<string, ReturnType<typeof reviewPage>>();
  const seen = new Set<string>();
  const updates: PrototypeUpdate[] = [];
  for (const frameId of frameIds) {
    const frame = ids.get(frameId);
    if (frame?.kind !== 'frame' || frame.hidden || !frame.sourceNote) continue;
    const root = frame.storyRoot ?? frame.id;
    if (seen.has(root)) continue;
    seen.add(root);
    try {
      const page = pageOf(frame);
      const index = pages.get(page) ?? reviewPage(base.shapes, page);
      pages.set(page, index);
      const plan = comparePrototype(board, index, root, [], undefined, []);
      if (!plan.changes.length && !plan.connected.length) continue;
      updates.push({
        frameId,
        changes: plan.count,
        kept: plan.changes.length - plan.count,
        connected: plan.connected.length,
      });
    } catch (e) {
      updates.push({
        frameId,
        changes: 0,
        kept: 0,
        connected: 0,
        unavailable: e instanceof Error ? e.message : 'Unable to check this prototype.',
      });
    }
  }
  return updates;
}

/** Compare with the last generated value, never with a layer's position or name. */
export function reviewPrototype(
  board: Board,
  frameId: string,
  additionalNotes: readonly string[] = [],
  design?: ScreenDesign,
  renames: readonly ChoiceRename[] = [],
) {
  const base = board.get();
  const frame = base.shapes.find((s) => s.id === frameId && s.kind === 'frame');
  if (!frame?.sourceNote) throw Error('Choose a screen created from a note or diagram shape.');
  return comparePrototype(
    board,
    reviewPage(base.shapes, pageOf(frame)),
    frame.storyRoot ?? frame.id,
    additionalNotes,
    design,
    renames,
  );
}

function comparePrototype(
  board: Board,
  index: ReturnType<typeof reviewPage>,
  rootId: string,
  additionalNotes: readonly string[],
  design: ScreenDesign | undefined,
  renames: readonly ChoiceRename[],
) {
  const base = board.get();
  const { byId, scene, world, siblings, references, parents, existingByFrame, sources } = index;
  const first = byId.get(rootId);
  if (!first?.sourceNote || first.kind !== 'frame' || first.storyRoot)
    throw Error('Choose a screen created from a note or diagram shape.');
  const root = first;
  const members = [root, ...(siblings.get(root.id) ?? [])];
  const noteIds = [...members.map((s) => s.sourceNote!), ...new Set(additionalNotes)];
  const raw = noteIds.map((id) => byId.get(id)).filter((s): s is Shape => !!s);
  if (members.some((s) => s.parent || s.hidden || s.locked)) {
    throw Error('Show, unlock and unnest the linked screens to update this prototype.');
  }
  if (raw.length !== noteIds.length) throw Error('A source is missing. Restore it to update this prototype.');
  const notes = raw.map((s) => world.get(s.id) ?? s);
  if (!canPrototype(notes, byId))
    throw Error('Choose at least two visible, unlocked steps on one page. Check their frames and groups.');
  const known = new Set(noteIds);
  const connected = traceSources(sources, noteIds)
    .nodes.filter((s) => !known.has(s.id))
    .map((s) => s.id);
  const missingScreens = new Set(connected);
  const template = design && additionalNotes.length ? prepareScreen(base.shapes, design) : undefined;
  // Keep the established numbering of note-only prototypes made before
  // flow tracing, even when a branch points to a different visual row.
  const sourceOrder = members.map((f) => f.sourceNote);
  const existingSources = new Set(sourceOrder);
  const legacyOrder =
    notes.every((s) => s.kind === 'note') &&
    readingOrder(notes)
      .filter((s) => s.id !== root.sourceNote && existingSources.has(s.id))
      .every((s, i) => s.id === sourceOrder[i + 1]);
  const numbers = new Map<string, number>();
  for (const member of members) {
    const badges = existingByFrame.get(member.id)?.filter((s) => s.storySlot?.role === 'index');
    const n = badges?.length === 1 ? Number(badges[0].storySlot!.value) : NaN;
    if (Number.isInteger(n) && n >= 1 && n <= members.length) numbers.set(member.sourceNote!, n);
  }
  const complete = numbers.get(root.sourceNote!) === 1 && new Set(numbers.values()).size === members.length;
  // Only additions need placement relative to other artwork. For existing
  // screens, compare the local steps and their outgoing wires in board order.
  const graph = additionalNotes.length ? scene : noteIds.flatMap((id) => index.outgoing.get(id) ?? []);
  const draft = generate(
    notes,
    graph,
    root.sourceNote,
    undefined,
    undefined,
    legacyOrder,
    complete ? numbers : undefined,
  );
  const additions: Shape[] = [];
  const desiredByFrame = byParent(draft);
  const frames = draft.filter((s) => s.kind === 'frame');
  const originals = new Map(members.map((s) => [s.sourceNote!, s]));
  const formerByFrame = new Map<string, Map<string, Map<string, string>>>();
  for (const { wireId, before, after } of renames) {
    const w = byId.get(wireId);
    if (
      !w ||
      w.kind !== 'wire' ||
      w.hidden ||
      !w.from ||
      !w.to ||
      (label(w.text) || label(byId.get(w.to)?.text ?? '')) !== after
    )
      continue;
    const from = originals.get(w.from)?.id,
      to = originals.get(w.to)?.id;
    if (!from || !to) continue;
    const destinations = formerByFrame.get(from) ?? new Map<string, Map<string, string>>();
    const captions = destinations.get(to) ?? new Map<string, string>();
    captions.set(after, before);
    destinations.set(to, captions);
    formerByFrame.set(from, destinations);
  }
  const map = new Map(frames.map((f) => [f.id, originals.get(f.sourceNote!) ?? f]));
  const targetFrames = new Map([...map.values()].map((f) => [f.id, f]));
  function destinationTitle(id: string) {
    const target = targetFrames.get(id);
    if (!target) return 'Other screen';
    const title = existingByFrame.get(id)?.find((s) => s.storySlot?.role === 'title' && !s.hidden);
    const name = title ? label(title.text) : !byId.has(id) ? label(byId.get(target.sourceNote!)?.text ?? '') : '';
    return name ? target.text + ' · ' + name : target.text;
  }
  const changes: PrototypeChange[] = [];
  const starts: { id: string; offset: number }[] = [];
  const links: Shape[] = [];
  const edits: Shape[] = [];
  const removed: string[] = [];
  // Keep the public diff independent of the transaction. A group can span
  // multiple rows and include layout edits with no separate visible row.
  const rows = new Map<string, number[]>();
  const owner = new Map<string, string>();
  const newScreens = 'new-screens';
  function propose(group: string, change: PrototypeChange) {
    const indices = rows.get(group) ?? [];
    indices.push(changes.length);
    rows.set(group, indices);
    changes.push(change);
  }
  function stage(group: string, ...items: Shape[]) {
    for (const item of items) {
      owner.set(item.id, group);
      edits.push(item);
    }
  }
  const canEdit = (s: Shape) => {
    if (s.locked || s.hidden || s.library || s.component || s.displayVariable) return false;
    if (!s.instanceOf) return true;
    // The local note fields are writable even when the appearance is inherited.
    const source = s.parent && byId.get(s.parent)?.instanceOf;
    return (
      !!source &&
      parents.get(s.instanceOf) === source &&
      !!s.overrides?.includes(s.storySlot?.role === 'accent' ? 'fill' : 'text')
    );
  };
  let nextZ = Math.max(index.topZ, Date.now()) + 1;
  // Fill a free space to the right of an existing row before adding
  // a new row. A return link below the row should not cut through a frame.
  const occupied = additionalNotes.length ? [...index.occupied] : index.occupied;
  const positions = readingOrder(members);
  const last = positions.at(-1)!;
  let left = last.x + last.width + 88;
  const bottom = Math.max(...members.map((f) => f.y + f.height));
  let nextRowX = root.x;
  let nextRowY = Math.max(bottom + 100, frames[0].y);
  let rowHeight = 0;
  let rowCount = 0;
  function place(target: Shape) {
    const fits = (x: number, y: number) =>
      !occupied.some(
        (s) =>
          s.x < x + target.width + 24 &&
          s.x + s.width > x - 24 &&
          s.y < y + target.height + 24 &&
          s.y + s.height > y - 24,
      );
    let x = left,
      y = last.y;
    if (x > root.x + 3 * (root.width + 88) + 1 || !fits(x, y)) {
      if (rowCount === 4) {
        nextRowX = root.x;
        nextRowY += rowHeight + 100;
        rowCount = 0;
        rowHeight = 0;
      }
      x = nextRowX;
      y = nextRowY;
      while (!fits(x, y)) x += target.width + 88;
      nextRowX = x + target.width + 88;
      rowHeight = Math.max(rowHeight, target.height);
      rowCount++;
    } else left += target.width + 88;
    const frame = { ...target, storyRoot: root.id, x, y, z: nextZ++ };
    occupied.push(frame);
    return frame;
  }
  for (const target of frames) {
    const frame = map.get(target.id)!;
    const screen = frame.text;
    starts.push({ id: frame.id, offset: changes.length });
    const desired = desiredByFrame
      .get(target.id)!
      .map((s) => ({ ...s, parent: frame.id, to: s.to ? map.get(s.to)!.id : undefined }));
    if (frame === target) {
      const { screen: layout, children } = template?.build(target, desired) ?? {
        screen: target,
        children: desired,
      };
      const created = [place(layout), ...children.map((s) => ({ ...s, z: nextZ++ }))];
      if (base.shapes.length + additions.length + created.length > maxBoardShapes) throw capacityError();
      additions.push(...created);
      stage(newScreens, ...created);
      propose(newScreens, {
        screen,
        field: 'Screen',
        after: desired.find((s) => s.storySlot?.role === 'title')!.text,
      });
      continue;
    }
    const children = existingByFrame.get(frame.id) ?? [];
    for (const slot of desired) {
      const next = slot.storySlot!;
      if (next.role === 'action') continue;
      const matches = children.filter((s) => s.storySlot?.role === next.role);
      const old = matches[0];
      const field = next.role === 'accent' ? 'Accent' : next.role === 'index' ? 'Number' : 'Title';
      if (!matches.length && next.role !== 'title') continue;
      if (matches.length !== 1) {
        changes.push({ screen, field, kept: 'Layer removed or duplicated' });
        continue;
      }
      const prior = old.storySlot!;
      const paint = next.role === 'accent';
      const inkChange = prior.role === 'index' && next.role === 'index' && next.ink !== prior.ink;
      if (prior.value === next.value && !inkChange) continue;
      const value = paint ? old.fill : old.text;
      if (
        !canEdit(old) ||
        value !== prior.value ||
        old.marks?.length ||
        old.style ||
        old.textStyle ||
        old.gradient ||
        (inkChange && prior.role === 'index' && prior.ink !== old.ink)
      ) {
        changes.push({
          screen,
          field,
          before: old.hidden ? undefined : value,
          kept: old.hidden ? 'Hidden layer' : value !== prior.value ? 'Edited manually' : 'Protected layer',
        });
        continue;
      }
      const autoSize = (text: string) => (text.length > 36 ? 16 : text.length > 24 ? 20 : 26);
      const group = next.role === 'index' && additionalNotes.length ? newScreens : 'layer:' + old.id;
      stage(group, {
        ...old,
        storySlot: next,
        ...(paint ? { fill: next.value } : { text: next.value }),
        ...(next.role === 'title' &&
          !old.instanceOf &&
          old.x === 24 &&
          old.y === 154 &&
          old.width === 272 &&
          old.height === 114 &&
          old.size === autoSize(prior.value) && { size: slot.size }),
        ...(inkChange && { ink: slot.ink }),
      });
      propose(group, {
        screen,
        field,
        before: inkChange ? old.ink : value,
        after: inkChange ? slot.ink : next.value,
      });
    }
    const actions = desired.filter((s) => s.kind === 'button');
    const existing = children.filter((s) => s.storySlot?.role === 'action').sort((a, b) => a.y - b.y);
    // A redirected wire may lead outside the current set. Until the author
    // includes that screen, a synthetic Restart or a partial stack would
    // destroy the link needed to recognize the same button on the next review.
    if (
      missingScreens.size &&
      existing.some((button) => {
        const wire = button.sourceWire && byId.get(button.sourceWire);
        return wire && wire.from === frame.sourceNote && wire.to && missingScreens.has(wire.to) && !wire.hidden;
      })
    ) {
      changes.push({ screen, field: 'Navigation', kept: 'Include the new destination first' });
      continue;
    }
    const { matches, unmatched } = matchActions(actions, existing, formerByFrame.get(frame.id) ?? new Map());
    const sameSet = actions.length === existing.length && !unmatched.size;
    const needsScreen = (action: Shape) => !!action.to && !byId.has(action.to);
    const stack = actions.some(needsScreen) ? newScreens : 'stack:' + frame.id;
    // Reflow only an unmodified generated button stack. Untagged layers and
    // custom interactions are never deleted to make space.
    const untouched = existing.every((button, i) => {
      if (
        !button.to ||
        !canEdit(button) ||
        references.has(button.id) ||
        button.text !== button.storySlot!.value
      )
        return false;
      const baseline = actionButton(frame, button.to, button.text, i, existing.length, button.sourceWire);
      return Object.keys({ ...baseline, ...button }).every(
        (k) =>
          ['id', 'z', 'storySlot', 'page'].includes(k) ||
          button[k as keyof Shape] === baseline[k as keyof Shape],
      );
    });
    const canRedirect = (button: Shape) =>
      canEdit(button) &&
      !!button.to &&
      button.text === button.storySlot!.value &&
      !button.marks?.length &&
      !button.interaction &&
      !button.condition &&
      !button.assignment &&
      !references.has(button.id);
    // A one-for-one change does not require reflow. Preserve the designed
    // button's ID and paint when only its generated destination changed.
    if (!sameSet && !untouched && actions.length === 1 && existing.length === 1) {
      const button = existing[0],
        next = actions[0];
      if (button.to && canRedirect(button)) {
        stage(stack, {
          ...button,
          to: next.to,
          text: next.text,
          storySlot: next.storySlot,
          sourceWire: next.sourceWire,
        });
        const title = (id: string) =>
          byId.get(id)?.text ?? [...map.values()].find((s) => s.id === id)?.text;
        propose(stack, {
          screen,
          field: 'Navigation',
          before: button.text + ' → ' + title(button.to),
          after: next.text + ' → ' + title(next.to!),
        });
        continue;
      }
    }
    const minimumHeight = 432 + 60 * Math.max(0, actions.length - 2);
    const grow =
      minimumHeight > frame.height &&
      frame.height === 432 + 60 * Math.max(0, existing.length - 2) &&
      frame.width === 320 &&
      !frame.viewportHeight &&
      !frame.angle &&
      !occupied.some(
        (s) =>
          s.id !== frame.id &&
          s.y < frame.y + minimumHeight + 16 &&
          s.y + s.height > frame.y + frame.height &&
          s.x < frame.x + frame.width &&
          s.x + s.width > frame.x,
      );
    const layout = grow ? { ...frame, height: minimumHeight } : frame;
    const firstY = layout.height - 14 - 60 * actions.length;
    const obstructed =
      frame.width < 320 ||
      firstY < 280 ||
      (frame.layout && frame.layout !== 'free') ||
      children.some(
        (s) =>
          !s.hidden &&
          s.storySlot?.role !== 'action' &&
          s.y + s.height > firstY &&
          s.y < frame.height - 24 &&
          s.x < 296 &&
          s.x + s.width > 24,
      );
    // Matching destination IDs can mask a changed order. Only reposition
    // the original generated stack and keep each surviving button's identity.
    const reordered = sameSet && matches.some((button, i) => button !== existing[i]);
    const reflow = (!sameSet || reordered) && existing.length > 0 && untouched && !obstructed;
    if (reordered && reflow) {
      propose(stack, {
        screen,
        field: 'Navigation',
        before: existing.map((b) => b.text).join(' → '),
        after: actions.map((b) => b.text).join(' → '),
      });
    }
    if (reflow && grow) {
      stage(stack, layout);
      propose(stack, {
        screen,
        field: 'Screen',
        before: frame.height + ' px high',
        after: layout.height + ' px high',
      });
    }
    if ((!sameSet || reordered) && !reflow)
      changes.push({
        screen,
        field: 'Navigation',
        kept: obstructed ? 'Not enough clear space' : 'Custom or removed buttons',
      });
    // Keep focus order in the player aligned with the visual stack.
    // Splitting a label swap would temporarily duplicate a choice. Keep
    // that stack together, just as for moving, adding or deleting a button.
    const captions = new Set(existing.map((button) => button.text));
    const exchange = actions.some(
      (action, i) => matches[i] && matches[i]!.text !== action.text && captions.has(action.text),
    );
    const slots = existing.map((b) => b.z).sort((a, b) => a - b);
    const uniqueSlots = new Set(slots).size === slots.length;
    for (const [i, action] of actions.entries()) {
      const old = matches[i];
      const slot = uniqueSlots ? slots[i] : undefined;
      if (!old) {
        if (reflow) {
          stage(stack, {
            ...actionButton(layout, action.to!, action.text, i, actions.length, action.sourceWire),
            z: slot ?? nextZ++,
          });
          propose(stack, { screen, field: 'Button', after: action.text });
        }
        continue;
      }
      // Only a durable source match can pair different destinations.
      // Keep a protected action intact, including its caption and source link.
      const group = reflow || exchange || needsScreen(action) ? stack : 'button:' + old.id;
      const redirect = old.to !== action.to;
      if (redirect) {
        if (!canRedirect(old)) {
          changes.push({
            screen,
            field: 'Navigation',
            before: old.hidden ? undefined : old.text,
            kept: old.hidden ? 'Hidden button' : 'Custom or protected button',
          });
          continue;
        }
        const oldTitle = destinationTitle(old.to!);
        const newTitle = destinationTitle(action.to!);
        propose(group, {
          screen,
          field: 'Navigation',
          before: old.text + ' → ' + oldTitle,
          after: action.text + ' → ' + newTitle,
          destination: {
            buttonId: old.id,
            wireId: action.sourceWire!,
            from: old.to!,
            to: action.to!,
            oldTitle,
            newTitle,
            oldLabel: old.text,
            newLabel: action.text,
          },
        });
        if (!reflow) {
          stage(group, { ...old, to: action.to, text: action.text, storySlot: action.storySlot });
          continue;
        }
      }
      if (reflow) {
        const z = slot ?? nextZ++;
        const fresh = actionButton(layout, action.to!, action.text, i, actions.length, action.sourceWire);
        if (
          redirect ||
          old.text !== action.text ||
          old.y !== fresh.y ||
          old.fill !== fresh.fill ||
          old.z !== z ||
          old.sourceWire !== action.sourceWire
        )
          stage(stack, { ...fresh, id: old.id, z });
      } else if (
        !old.sourceWire &&
        action.sourceWire &&
        sameSet &&
        old.storySlot!.value === action.text &&
        old.text === action.text &&
        canEdit(old) &&
        !old.interaction &&
        !old.condition &&
        !old.assignment &&
        !old.marks?.length
      ) {
        // Old boards can elect to bind an unchanged, unambiguous action.
        links.push({ ...old, sourceWire: action.sourceWire });
      } else if (old.storySlot!.value !== action.text) {
        if (
          !canEdit(old) ||
          old.text !== old.storySlot!.value ||
          old.marks?.length ||
          old.condition ||
          old.interaction ||
          old.assignment
        ) {
          changes.push({
            screen,
            field: 'Button',
            before: old.hidden ? undefined : old.text,
            kept: old.hidden ? 'Hidden button' : 'Custom or protected button',
          });
          continue;
        }
        stage(group, { ...old, text: action.text, storySlot: action.storySlot, sourceWire: action.sourceWire });
      }
      if (!redirect && old.storySlot!.value !== action.text)
        propose(group, { screen, field: 'Button', before: old.text, after: action.text });
    }
    if (reflow)
      for (const button of unmatched) {
        owner.set(button.id, stack);
        removed.push(button.id);
        propose(stack, { screen, field: 'Button', before: button.text });
      }
  }
  if (base.shapes.length - removed.length + edits.filter((s) => !byId.has(s.id)).length > maxBoardShapes)
    throw capacityError();
  const frameIds = frames.map((f) => map.get(f.id)!.id);
  const screens = starts.flatMap(({ id, offset }, i) => {
    const end = starts[i + 1]?.offset ?? changes.length;
    return end === offset ? [] : [{ id, title: destinationTitle(id) || 'Untitled screen', offset, end }];
  });
  const normalize = (value: string) => value.normalize('NFKC').toLowerCase();
  // Keep the search index out of ordinary export checks. Search only the
  // visible diff and its screen title, never the text of a hidden layer.
  let indexText: string[] | undefined;
  function findChanges({
    query = '',
    frameId,
    field,
  }: { query?: string; frameId?: string; field?: PrototypeChange['field'] } = {}) {
    const terms = normalize(query).split(/\s+/u).filter(Boolean);
    if (terms.length && !indexText) {
      indexText = changes.map(({ field, before, after, kept }) =>
        normalize([field, before, after, kept].filter(Boolean).join(' ')),
      );
    }
    const matches: number[] = [];
    for (const screen of screens) {
      if (frameId !== undefined && frameId !== screen.id) continue;
      const title = normalize(screen.title);
      const words = terms.filter((t) => !title.includes(t));
      for (let i = screen.offset; i < screen.end; i++) {
        if (field && changes[i].field !== field) continue;
        if (words.every((t) => indexText![i].includes(t))) matches.push(i);
      }
    }
    // Never split a stack, a caption exchange or a new screen and its links.
    const indices = new Set(matches);
    const groups: string[] = [];
    for (const [id, members] of rows) {
      if (!members.some((i) => indices.has(i))) continue;
      groups.push(id);
      for (const i of members) indices.add(i);
    }
    return { matches, indices: [...indices].sort((a, b) => a - b), groups };
  }
  return {
    changes,
    screens: screens.map(({ id, title }) => ({ id, title })),
    findChanges,
    /** Indivisible edits, each referencing zero-based indices in changes. Protected rows have no group. */
    groups: Array.from(rows, ([id, indices]) => ({ id, indices: [...indices] })),
    /** Unrepresented reachable steps. Replan with the chosen IDs to add them. */
    connected,
    count: changes.filter((c) => !c.kept).length,
    frames: [...frameIds],
    additions: structuredClone(additions),
    linkable: links.length,
    apply({ linkChoices = false, groups }: { linkChoices?: boolean; groups?: readonly string[] } = {}) {
      if (board.get() !== base) throw Error('The board changed. Review the latest sources before applying.');
      if (groups !== undefined && (!Array.isArray(groups) || groups.some((id) => !rows.has(id))))
        throw Error('Choose changes from the current review.');
      const selected = groups && new Set(groups);
      const include = (id: string) => !selected || selected.has(owner.get(id)!);
      const updates = edits.filter((item) => include(item.id));
      const deletions = removed.filter(include);
      if (linkChoices) updates.push(...links);
      if (updates.length || deletions.length) board.edit(updates, deletions);
      return frameIds.filter((id) => byId.has(id) || include(id));
    },
  };
}
