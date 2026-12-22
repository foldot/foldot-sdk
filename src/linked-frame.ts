import {
  ancestors,
  descendants,
  firstSheet,
  type DocumentData,
  type Interaction,
  type Shape,
} from './contract';
import { copyShapes } from './scene';
import { projectScene } from './projection';
import { rotatedBounds } from './viewport';

/** Build a reversible second screen from a free hotspot. Commit edits together. */
export function linkedFrame(data: DocumentData, triggerId: string) {
  const ids = new Map(data.shapes.map((s) => [s.id, s]));
  const trigger = ids.get(triggerId);
  const source = trigger && ancestors(trigger, ids).at(-1);
  if (
    !trigger ||
    !source ||
    trigger.to ||
    trigger.interaction ||
    [trigger, ...ancestors(trigger, ids)].some((s) => s.hidden || s.locked)
  )
    throw Error('Choose an unlocked layer without an action inside a visible frame.');
  const page = data.shapes.filter((s) => (s.page ?? firstSheet.id) === (source.page ?? firstSheet.id));
  const members = descendants(page, [source.id]);
  const hidden = descendants(
    page,
    page.filter((s) => s.hidden).map((s) => s.id),
  );
  const inside = (id: string) => members.has(id) && !hidden.has(id);
  const originals = page.filter(
    (s) =>
      !s.hidden &&
      s.kind !== 'comment' &&
      (s.kind === 'wire' ? inside(s.from!) && inside(s.to!) : inside(s.id)),
  );
  const world = projectScene(page);
  const shown = world.find((s) => s.id === source.id)!;
  // Leave the original and the existing canvas layout in place.
  let x = shown.x + shown.width + 96;
  const row = world
    .filter((s) => !s.parent && !s.hidden && s.kind !== 'wire' && s.kind !== 'comment')
    .map(rotatedBounds)
    .sort((a, b) => a.x - b.x);
  for (const item of row) {
    if (item.y >= shown.y + shown.height || item.y + item.height <= shown.y) continue;
    if (item.x < x + shown.width + 32 && item.x + item.width > x - 32) x = item.x + item.width + 96;
  }
  const names = new Set(originals.map((s) => s.name?.trim()));
  const counts = new Map<string, number>();
  const edits: Shape[] = [];
  const layers = originals.map((s) => {
    if (!s.parent || s.name?.trim() || s.locked || ancestors(s, ids).some((f) => f.locked)) return s;
    let n = counts.get(s.kind) ?? 0;
    const label = s.kind[0].toUpperCase() + s.kind.slice(1) + ' ';
    do {
      n++;
    } while (names.has(label + n));
    counts.set(s.kind, n);
    const layer = { ...s, name: label + n };
    if (s.id !== triggerId) edits.push(layer);
    return layer;
  });
  const copies = copyShapes(layers, x - source.x, 0);
  const next = copies[originals.indexOf(source)];
  const title = source.text.trim() || 'Frame';
  const titles = new Set(page.filter((s) => s.kind === 'frame' && !s.parent).map((s) => s.text));
  let i = 2;
  while (titles.has(title + ' · ' + i)) i++;
  next.text = title + ' · ' + i;
  next.flowName = undefined;
  const index = originals.indexOf(trigger);
  const interaction: Interaction = {
    action: 'navigate',
    transition: { effect: 'smart', duration: 350, easing: 'ease-in-out' },
  };
  edits.push({ ...layers[index], to: next.id, interaction });
  copies[index].to = source.id;
  copies[index].interaction = interaction;
  edits.push(...copies);
  return { edits, source: source.id, target: next.id, trigger: copies[index].id };
}
