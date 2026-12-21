import type { Graph } from './contract';
import { equal } from './values';

// Relations belong to their source. Moving a shape between pages changes
// one object and does not mark both pages as edited.
function index(graph: Graph) {
  const records = new Map(
    graph.entities.map(({ id, type, properties }) => [
      id,
      {
        type,
        properties: Object.fromEntries(Object.entries(properties).filter(([, v]) => v !== undefined)),
        links: {} as Record<string, string>,
      },
    ]),
  );
  for (const { from, kind, target } of graph.relations) {
    const row = records.get(from);
    if (!row || !records.has(target)) throw Error('Unresolved board relation');
    row.links[kind] = target;
  }
  return records;
}
export function compareGraphs(before: Graph, after: Graph) {
  const a = index(before),
    b = index(after);
  const added: string[] = [],
    removed: string[] = [],
    changed: string[] = [];
  for (const [id, prior] of a) {
    const current = b.get(id);
    if (!current) removed.push(id);
    else if (!equal(prior, current)) changed.push(id);
  }
  for (const id of b.keys()) if (!a.has(id)) added.push(id);
  return { added: added.sort(), removed: removed.sort(), changed: changed.sort() };
}
