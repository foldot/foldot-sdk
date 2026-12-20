import { shape, type Shape } from './contract';

// Topics use absolute board coordinates and one explicit parent topic.
export function topic(x: number, y: number, text: string, parent?: Shape) {
  if (parent && parent.kind !== 'topic') throw Error('Expected a parent topic');
  return shape('topic', x, y, {
    text,
    width: parent ? 180 : 212,
    height: parent ? 64 : 80,
    branchOf: parent?.id,
    page: parent?.page,
    fill: parent ? '#d6eeea' : '#0b665e',
    ink: parent ? '#143935' : '#ffffff',
    size: parent ? 17 : 21,
    bold: !parent,
    radius: 18,
  });
}
export function layoutTopics(items: readonly Shape[], id: string) {
  const topics = items.filter((s) => s.kind === 'topic');
  const ids = new Map(topics.map((s) => [s.id, s]));
  let root = ids.get(id);
  if (!root) throw Error('Unknown topic');
  const seen = new Set<string>();
  while (root.branchOf) {
    if (seen.has(root.id)) throw Error('Topic cycle');
    seen.add(root.id);
    const parent = ids.get(root.branchOf);
    if (!parent) break;
    root = parent;
  }
  const children = new Map<string, Shape[]>();
  for (const s of topics)
    if (s.branchOf && !s.hidden) {
      if (!children.has(s.branchOf)) children.set(s.branchOf, []);
      children.get(s.branchOf)!.push(s);
    }
  const heights = new Map<string, number>();
  const gap = 22;
  function measure(item: Shape, level: number): number {
    if (level > 64) throw Error('Too many nested topics');
    const list = item.collapsed ? [] : (children.get(item.id) ?? []);
    const height = Math.max(
      item.height,
      list.reduce((n, s) => n + measure(s, level + 1), 0) + (list.length - 1) * gap,
    );
    heights.set(item.id, height);
    return height;
  }
  measure(root, 0);
  const result: Shape[] = [];
  function place(item: Shape, x: number, y: number) {
    if (item.locked) throw Error('Unlock the branch before arranging it');
    result.push({ ...item, x, y });
    if (item.collapsed) return;
    const list = children.get(item.id) ?? [];
    const total = list.reduce((n, s) => n + heights.get(s.id)!, 0) + (list.length - 1) * gap;
    let top = y + (item.height - total) / 2;
    for (const child of list) {
      const height = heights.get(child.id)!;
      place(child, x + item.width + 84, top + (height - child.height) / 2);
      top += height + gap;
    }
  }
  place(root, root.x, root.y);
  return result;
}
