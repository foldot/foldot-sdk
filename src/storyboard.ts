import { firstSheet, shape, type Shape } from './contract';
import { readingOrder } from './layout';

export function canPrototype(notes: readonly Shape[]) {
  return (
    notes.length >= 2 &&
    notes.length <= 12 &&
    new Set(notes.map((s) => s.id)).size === notes.length &&
    notes.every(
      (s) =>
        s.kind === 'note' &&
        !s.locked &&
        !s.hidden &&
        !s.parent &&
        !s.group &&
        (s.page ?? firstSheet.id) === (notes[0].page ?? firstSheet.id),
    )
  );
}

// Produce ordinary editable layers in a single insert. No ongoing binding to the source notes.
export function prototypeFromNotes(notes: readonly Shape[], items: readonly Shape[]) {
  if (!canPrototype(notes)) throw Error('Select 2–12 unlocked, ungrouped notes on the canvas.');
  const order = readingOrder([...notes]);
  const page = order[0].page;
  const steps = new Map(order.map((s) => [s.id, new Map<string, string>()]));
  const targets = new Set<string>();
  for (const s of items) {
    if (s.hidden || !s.to || !steps.has(s.to)) continue;
    const source = s.kind === 'wire' ? s.from! : s.id;
    const links = steps.get(source);
    if (!links || source === s.to) continue;
    links.set(s.to, (s.kind === 'wire' && s.text.trim()) || links.get(s.to) || '');
    targets.add(s.to);
  }
  if (!targets.size) {
    for (let i = 1; i < order.length; i++) steps.get(order[i - 1].id)!.set(order[i].id, '');
  } else {
    const start = order.findIndex((s) => !targets.has(s.id) && steps.get(s.id)!.size);
    if (start > 0) order.unshift(...order.splice(start, 1));
  }
  const left = Math.min(...order.map((s) => s.x));
  const cols = Math.min(4, order.length);
  const label = (text: string) => text.trim().replace(/\s+/gu, ' ');
  const compact = (s: Shape) => {
    const words = Array.from(label(s.text));
    return words.length > 64 ? words.slice(0, 63).join('') + '…' : words.join('');
  };
  const height = 432 + 60 * Math.max(0, ...Array.from(steps.values(), (to) => to.size - 2));
  let top = Math.max(...order.map((s) => s.y + s.height)) + 100;
  for (const s of items) {
    if (
      !s.parent &&
      !s.hidden &&
      s.kind !== 'wire' &&
      (s.page ?? firstSheet.id) === (page ?? firstSheet.id) &&
      s.x + s.width >= left - 40 &&
      s.x <= left + cols * 408
    )
      top = Math.max(top, s.y + s.height + 100);
  }
  const number = (i: number) => String(i + 1).padStart(2, '0');
  const names = new Set(items.map((item) => item.flowName));
  let n = 1;
  while (names.has('Flow ' + n)) n++;
  const frames = order.map((s, i) =>
    shape('frame', left + (i % cols) * 408, top + Math.floor(i / cols) * (height + 100), {
      page,
      width: 320,
      height,
      fill: '#fffdf8',
      text: 'Screen ' + number(i),
      ...(i === 0 && { flowName: 'Flow ' + n }),
    }),
  );
  const index = new Map(order.map((s, i) => [s.id, i]));
  const result = [...frames];
  for (const [i, note] of order.entries()) {
    const parent = frames[i].id;
    const text = compact(note) || 'Step ' + number(i);
    const outgoing = Array.from(steps.get(note.id)!);
    result.push(
      shape('rect', 24, 24, { page, parent, width: 272, height: 112, fill: note.fill, radius: 14 }),
      shape('text', 40, 36, {
        page,
        parent,
        width: 238,
        height: 88,
        text: number(i),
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
        shape('button', 24, height - 24 - 60 * (actions.length - j) + 10, {
          page,
          parent,
          width: 272,
          height: 50,
          fill: j ? '#d8eee8' : '#104b48',
          ink: j ? '#104b48' : '#ffffff',
          text: short ? title : 'Go to ' + number(dest),
          to: frames[dest].id,
          size: 15,
        }),
      );
    });
  }
  const z = Date.now();
  return result.map((s, i) => ({ ...s, z: z + i }));
}
