import { prepareScreen, type ScreenDesign } from './screen-design';
import type { Board } from './model';
import { firstSheet, shape, isDiagramKind, type Shape } from './contract';
import { bendBounds, diagramPaths } from './connector';
import { readingOrder } from './layout';

export function prototypeSource(s: Shape) {
  return (s.kind === 'note' || isDiagramKind(s.kind)) && !s.locked && !s.hidden && !s.parent && !s.group;
}

export function canPrototype(notes: readonly Shape[]) {
  return (
    notes.length >= 2 &&
    notes.length <= 12 &&
    new Set(notes.map((s) => s.id)).size === notes.length &&
    notes.every((s) => prototypeSource(s) && (s.page ?? firstSheet.id) === (notes[0].page ?? firstSheet.id))
  );
}

/** Editable screens. Notes are only read again on an explicit update. */
export function prototypeFromNotes(notes: readonly Shape[], items: readonly Shape[], design?: ScreenDesign) {
  return buildScreens(notes, items, design);
}

function buildScreens(
  notes: readonly Shape[],
  items: readonly Shape[],
  design?: ScreenDesign,
  start?: string,
) {
  const template = design && prepareScreen(items, design);
  const draft = generate(notes, items, start, template?.width, template?.height);
  if (!template) return draft;
  const screens: Shape[] = [],
    layers: Shape[] = [];
  for (const frame of draft.filter((s) => s.kind === 'frame')) {
    const { screen, children } = template.build(
      frame,
      draft.filter((s) => s.parent === frame.id),
    );
    screens.push(screen);
    layers.push(...children);
  }
  return [...screens, ...layers].map((s, i) => ({ ...s, z: draft[0].z + i }));
}

function connections(nodes: readonly Shape[], items: readonly Shape[]) {
  const steps = new Map(nodes.map((s) => [s.id, new Map<string, string>()]));
  for (const s of items) {
    if (s.hidden || !s.to) continue;
    const source = s.kind === 'wire' ? s.from! : s.id;
    const links = steps.get(source);
    if (!links || source === s.to) continue;
    links.set(s.to, (s.kind === 'wire' && s.text.trim()) || links.get(s.to) || '');
  }
  return steps;
}

/** Trace visible connections from a single start. Repeated destinations,
 * joins and cycles generate one screen per source. Only apply() writes. */
export function planFlowPrototype(board: Board, startId: string, design?: ScreenDesign) {
  const base = board.get();
  const first = base.shapes.find((s) => s.id === startId);
  if (!first || !prototypeSource(first))
    throw Error('Choose a visible, unlocked note or diagram shape outside frames and groups.');
  const page = first.page ?? firstSheet.id;
  const items = base.shapes.filter((s) => (s.page ?? firstSheet.id) === page);
  const index = new Map(items.filter(prototypeSource).map((s) => [s.id, s]));
  const outgoing = connections([...index.values()], items);
  const reachable = new Set([startId]);
  let excluded = 0;
  for (const id of reachable) {
    for (const to of outgoing.get(id)!.keys()) {
      if (!index.has(to)) {
        excluded++;
        continue;
      }
      reachable.add(to);
      if (reachable.size > 12)
        throw Error('This flow has more than 12 steps. Select a smaller set and choose Create prototype.');
    }
  }
  if (reachable.size < 2)
    throw Error('Connect this step to another visible, unlocked note or diagram shape on the canvas.');
  const nodes = [...reachable].map((id) => index.get(id)!);
  const generated = buildScreens(nodes, base.shapes, design, startId);
  const frames = generated.filter((s) => s.kind === 'frame' && !s.parent);
  const ordered = frames.map((s) => s.sourceNote!);
  const ids = frames.map((s) => s.id);
  return {
    sources: ordered,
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
) {
  if (!canPrototype(notes))
    throw Error('Select 2–12 unlocked, ungrouped notes or diagram shapes on the canvas.');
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
    for (let i = 1; i < order.length; i++) steps.get(order[i - 1].id)!.set(order[i].id, '');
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
  const left = Math.min(...order.map((s) => s.x));
  const cols = Math.min(4, order.length);
  const label = (text: string) => text.trim().replace(/\s+/gu, ' ');
  const compact = (s: Shape) => {
    const words = Array.from(label(s.text));
    return words.length > 64 ? words.slice(0, 63).join('') + '…' : words.join('');
  };
  const height = screenHeight ?? 432 + 60 * Math.max(0, ...Array.from(steps.values(), (to) => to.size - 2));
  let top = Math.max(...order.map((s) => s.y + s.height)) + 100;
  for (const s of items) {
    if (
      !s.parent &&
      !s.hidden &&
      s.kind !== 'wire' &&
      (s.page ?? firstSheet.id) === (page ?? firstSheet.id) &&
      s.x + s.width >= left - 40 &&
      s.x <= left + cols * (width + 88)
    )
      top = Math.max(top, s.y + s.height + 100);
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
    const outgoing = Array.from(steps.get(note.id)!);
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
    const actions = outgoing.length ? outgoing : [[order[0].id, 'Restart']];
    actions.forEach(([target, caption], j) => {
      const dest = index.get(target)!;
      const title = label(caption) || label(order[dest].text);
      const short = title && Array.from(title).length <= 25;
      result.push(
        actionButton(frames[i], frames[dest].id, short ? title : 'Go to ' + number(dest), j, actions.length),
      );
    });
  }
  const z = Date.now();
  return result.map((s, i) => ({ ...s, z: z + i }));
}

function actionButton(frame: Shape, to: string, text: string, index: number, total: number) {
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
  });
}

export type PrototypeChange = {
  screen: string;
  field: 'Title' | 'Accent' | 'Number' | 'Button' | 'Screen' | 'Navigation';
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

/** Compare with the last generated value, never with a layer's position or name. */
export function reviewPrototype(
  board: Board,
  frameId: string,
  additionalNotes: readonly string[] = [],
  design?: ScreenDesign,
) {
  const base = board.get();
  const members = prototypeSources(base.shapes, frameId);
  if (!members) throw Error('Choose a screen created from a note or diagram shape.');
  const root = members[0],
    page = root.page ?? firstSheet.id;
  const items = base.shapes.filter((s) => (s.page ?? firstSheet.id) === page);
  const byId = new Map(items.map((s) => [s.id, s]));
  const noteIds = [...members.map((s) => s.sourceNote!), ...new Set(additionalNotes)];
  const notes = noteIds.map((id) => byId.get(id)).filter((s): s is Shape => !!s);
  if (members.some((s) => s.parent || s.hidden || s.locked)) {
    throw Error('Show, unlock and unnest the linked screens to update this prototype.');
  }
  if (notes.length !== noteIds.length)
    throw Error('A source is missing. Restore it to update this prototype.');
  if (!canPrototype(notes))
    throw Error(
      'Use 2–12 visible, unlocked, ungrouped notes or diagram shapes outside frames on the same page.',
    );
  const template = design && additionalNotes.length ? prepareScreen(base.shapes, design) : undefined;
  // Keep the established numbering of note-only prototypes made before
  // flow tracing, even when a branch points to a different visual row.
  const sourceOrder = members.map((f) => f.sourceNote);
  const legacyOrder =
    notes.every((s) => s.kind === 'note') &&
    readingOrder(notes)
      .filter((s) => s.id !== root.sourceNote && sourceOrder.includes(s.id))
      .every((s, i) => s.id === sourceOrder[i + 1]);
  const draft = generate(notes, items, root.sourceNote, undefined, undefined, legacyOrder);
  const additions: Shape[] = [];
  const frames = draft.filter((s) => s.kind === 'frame');
  const originals = new Map(members.map((s) => [s.sourceNote!, s]));
  const map = new Map(frames.map((f) => [f.id, originals.get(f.sourceNote!) ?? f]));
  const changes: PrototypeChange[] = [];
  const edits: Shape[] = [];
  const removed: string[] = [];
  const references = new Set<string>();
  const parents = new Map<string, string>();
  for (const s of base.shapes) {
    if (s.parent) parents.set(s.id, s.parent);
    for (const id of [s.anchor, s.to, s.condition?.otherwise, s.from, s.instanceOf])
      if (id) references.add(id);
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
  let nextZ = items.reduce((z, s) => Math.max(z, s.z), Date.now()) + 1;
  // Fill a free space to the right of an existing row before adding
  // a new row. A return link below the row should not cut through a frame.
  const occupied = items.filter((s) => !s.parent && !s.hidden && s.kind !== 'wire' && s.kind !== 'comment');
  const positions = readingOrder(members);
  const last = positions.at(-1)!;
  let left = last.x + last.width + 88;
  const bottom = Math.max(...members.map((f) => f.y + f.height));
  let nextRowX = root.x;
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
      x = nextRowX;
      y = Math.max(bottom + 100, frames[0].y);
      while (!fits(x, y)) x += target.width + 88;
      nextRowX = x + target.width + 88;
    } else left += target.width + 88;
    const frame = { ...target, storyRoot: root.id, x, y, z: nextZ++ };
    occupied.push(frame);
    return frame;
  }
  for (const target of frames) {
    const frame = map.get(target.id)!;
    const screen = frame.text;
    const desired = draft
      .filter((s) => s.parent === target.id)
      .map((s) => ({ ...s, parent: frame.id, to: s.to ? map.get(s.to)!.id : undefined }));
    if (frame === target) {
      const { screen: layout, children } = template?.build(target, desired) ?? {
        screen: target,
        children: desired,
      };
      const created = [place(layout), ...children.map((s) => ({ ...s, z: nextZ++ }))];
      additions.push(...created);
      edits.push(...created);
      changes.push({
        screen,
        field: 'Screen',
        after: desired.find((s) => s.storySlot?.role === 'title')!.text,
      });
      continue;
    }
    const children = items.filter((s) => s.parent === frame.id);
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
      edits.push({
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
      changes.push({
        screen,
        field,
        before: inkChange ? old.ink : value,
        after: inkChange ? slot.ink : next.value,
      });
    }
    const actions = desired.filter((s) => s.kind === 'button');
    const existing = children.filter((s) => s.storySlot?.role === 'action').sort((a, b) => a.y - b.y);
    const needed = new Set(actions.map((s) => s.to));
    const sameSet =
      actions.length === existing.length && actions.every((s) => existing.some((o) => o.to === s.to));
    const byTarget = new Map(existing.map((s) => [s.to, s]));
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
      const baseline = actionButton(frame, button.to, button.text, i, existing.length);
      return Object.keys({ ...baseline, ...button }).every(
        (k) =>
          ['id', 'z', 'storySlot', 'page'].includes(k) ||
          button[k as keyof Shape] === baseline[k as keyof Shape],
      );
    });
    // A one-for-one change does not require reflow. Preserve the designed
    // button's ID and paint when only its generated destination changed.
    if (!sameSet && !untouched && actions.length === 1 && existing.length === 1) {
      const button = existing[0],
        next = actions[0];
      if (
        canEdit(button) &&
        button.to &&
        button.text === button.storySlot!.value &&
        !button.marks?.length &&
        !button.interaction &&
        !button.condition &&
        !button.assignment &&
        !references.has(button.id)
      ) {
        edits.push({ ...button, to: next.to, text: next.text, storySlot: next.storySlot });
        const title = (id: string) =>
          items.find((s) => s.id === id)?.text ?? [...map.values()].find((s) => s.id === id)?.text;
        changes.push({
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
    const reflow = !sameSet && existing.length > 0 && untouched && !obstructed;
    if (reflow && grow) {
      edits.push(layout);
      changes.push({
        screen,
        field: 'Screen',
        before: frame.height + ' px high',
        after: layout.height + ' px high',
      });
    }
    if (!sameSet && !reflow)
      changes.push({
        screen,
        field: 'Navigation',
        kept: obstructed ? 'Not enough clear space' : 'Custom or removed buttons',
      });
    for (const [i, action] of actions.entries()) {
      const old = byTarget.get(action.to);
      if (!old) {
        if (reflow) {
          edits.push({ ...actionButton(layout, action.to!, action.text, i, actions.length), z: nextZ++ });
          changes.push({ screen, field: 'Button', after: action.text });
        }
        continue;
      }
      if (reflow) {
        const fresh = actionButton(layout, action.to!, action.text, i, actions.length);
        if (old.text !== action.text || old.y !== fresh.y || old.fill !== fresh.fill)
          edits.push({ ...fresh, id: old.id, z: old.z });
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
        edits.push({ ...old, text: action.text, storySlot: action.storySlot });
      }
      if (old.storySlot!.value !== action.text)
        changes.push({ screen, field: 'Button', before: old.text, after: action.text });
    }
    if (reflow)
      for (const button of existing)
        if (!needed.has(button.to)) {
          removed.push(button.id);
          changes.push({ screen, field: 'Button', before: button.text });
        }
  }
  return {
    changes,
    count: changes.filter((c) => !c.kept).length,
    frames: frames.map((f) => map.get(f.id)!.id),
    additions: structuredClone(additions),
    apply() {
      if (board.get() !== base) throw Error('The board changed. Review the latest sources before applying.');
      if (edits.length || removed.length) board.edit(edits, removed);
    },
  };
}
