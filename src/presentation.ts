import { ancestors, firstSheet, reviewDocument, type DocumentData, type Shape } from './contract';

export type Presentation = { data: DocumentData; initial?: string };

/** Visible frames on one page. Unframed notes and links to them stay with the author. */
export function presentationDocument(data: DocumentData, page = firstSheet.id, start?: string): Presentation {
  const { shapes } = reviewDocument({
    ...data,
    shapes: data.shapes.filter((s) => (s.page ?? firstSheet.id) === page),
  });
  const ids = new Map(shapes.map((s) => [s.id, s]));
  const frames = new Map<string, string>();
  for (const item of shapes) {
    if (item.kind !== 'frame' && !item.parent) continue;
    frames.set(item.id, ancestors(item, ids).at(-1)?.id ?? item.id);
  }
  if (!frames.size) throw Error('This page has no visible frames.');
  const visible = shapes.filter((s) => {
    if (s.kind !== 'wire') return frames.has(s.id);
    return frames.has(s.from!) && frames.get(s.from!) === frames.get(s.to!);
  });
  // IDs and layer names can carry author notes. Keep only links between playback items.
  const keys = new Map(visible.map((s, i) => [s.id, 'p' + i]));
  const key = (id?: string) => (id ? keys.get(id) : undefined);
  const items = visible.map((s, i): Shape => ({
    ...s,
    id: keys.get(s.id)!,
    z: i,
    name: undefined,
    page: undefined,
    group: undefined,
    locked: undefined,
    parent: key(s.parent),
    from: key(s.from),
    to: key(s.to),
    interaction: s.to && !key(s.to) ? undefined : s.interaction,
  }));
  return {
    data: { version: 1, title: 'Presentation', shapes: items },
    initial: start ? key(frames.get(start)) : undefined,
  };
}
