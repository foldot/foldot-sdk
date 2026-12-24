import { ancestors, firstSheet, maxBoardShapes, wire, type Shape } from './contract';
import { connectionProblem, type ConnectionRule } from './connections';
import { diagramPaths } from './connector';
import { projectScene } from './projection';
import { renderVector } from './scene';
import { canPrototype } from './storyboard';
import { rotatedBounds } from './viewport';
import type { Board } from './model';

export type SequenceOrder = 'rows' | 'columns' | 'snake' | 'selection';
export type SequenceOptions = {
  order?: SequenceOrder;
  routing?: Shape['routing'];
  rule?: ConnectionRule;
};
type Failure = { ok: false; reason: string };
const reject = (reason: string): Failure => ({ ok: false, reason });
const page = (s: Shape) => s.page ?? firstSheet.id;

function visualOrder(nodes: Shape[], order: SequenceOrder) {
  if (order === 'selection') return nodes;
  const vertical = order === 'columns';
  const main = vertical ? 'y' : 'x',
    band = vertical ? 'x' : 'y',
    size = vertical ? 'width' : 'height';
  const cells = nodes
    .map((s) => ({ s, b: rotatedBounds(s) }))
    .sort((a, b) => a.b[band] - b.b[band] || a.b[main] - b.b[main]);
  const rows: (typeof cells)[] = [];
  for (const cell of cells) {
    const row = rows.at(-1),
      first = row?.[0].b;
    if (!row || !first || cell.b[band] >= first[band] + first[size] / 2) rows.push([cell]);
    else row.push(cell);
  }
  return rows.flatMap((row, i) => {
    row.sort((a, b) => a.b[main] - b.b[main]);
    if (order === 'snake' && i % 2) row.reverse();
    return row.map((c) => c.s);
  });
}

/** Connect existing steps in one transaction. The preview never moves a layer.
 * Supply an explicit sequence in selection order, or derive it from visual bounds. */
export function planSequence(board: Board, selection: readonly string[], options: SequenceOptions = {}) {
  const base = board.get(),
    { order = 'rows', routing = 'curve', rule } = options;
  if (
    !['rows', 'columns', 'snake', 'selection'].includes(order) ||
    !['straight', 'curve', 'elbow'].includes(routing)
  )
    return reject('Choose an order and a connector type.');
  const source = new Map(base.shapes.map((s) => [s.id, s]));
  const steps = selection.flatMap((id) => source.get(id) ?? []);
  if (steps.length !== selection.length || !canPrototype(steps, source))
    return reject(
      'Select two or more different, unlocked notes or shapes on one page. Check their frames and groups.',
    );
  const items = base.shapes.filter((s) => page(s) === page(steps[0]));
  const world = new Map(
    projectScene(items.filter((s) => s.kind !== 'wire' && s.kind !== 'comment')).map((s) => [s.id, s]),
  );
  const sorted = visualOrder(
    steps.map((s) => world.get(s.id)!),
    order,
  );
  const ids = sorted.map((s) => s.id);
  const selected = new Set(ids);
  const wires = items.filter((s) => s.kind === 'wire');
  const next = new Map(ids.slice(1).map((id, i) => [ids[i], id]));
  const existing = new Set<string>(),
    hidden = new Set<string>();
  let other = 0;
  for (const item of [...steps, ...wires]) {
    const from = item.kind === 'wire' ? item.from! : item.id;
    if (!item.to || !selected.has(from)) continue;
    if (next.get(from) === item.to) (item.hidden ? hidden : existing).add(from);
    else if (!item.hidden) other++;
  }
  const added: Shape[] = [];
  for (const [from, to] of next) {
    if (existing.has(from)) continue;
    if (hidden.has(from)) return reject('An existing connector is hidden. Show it or change the order.');
    if (base.shapes.length + added.length >= maxBoardShapes)
      return reject('This board has no room for all the new connectors.');
    added.push({
      ...wire(source.get(from)!, source.get(to)!, routing),
      ...(routing === 'straight' ? {} : { autoRoute: true }),
    });
  }
  return {
    ok: true as const,
    ids: [...ids],
    added: structuredClone(added),
    reused: existing.size,
    other,
    previewSVG() {
      const links = wires
        .filter((w) => !w.hidden && (selected.has(w.from!) || selected.has(w.to!)))
        .concat(added);
      const routes = diagramPaths(
        links,
        world,
        (s) => !s.hidden && !ancestors(s, world).some((a) => a.hidden),
      );
      const internal = links.filter((w) => selected.has(w.from!) && selected.has(w.to!));
      const keep = new Set(internal.map((w) => w.id));
      for (const id of routes.keys()) if (!keep.has(id)) routes.delete(id);
      return renderVector([...sorted.map((s) => ({ ...s, parent: undefined })), ...internal], routes).svg;
    },
    apply() {
      const stale = () => reject('The board changed. Refresh the preview before connecting.');
      if (board.get() !== base) return stale();
      if (rule) {
        for (const edge of added) {
          const reason = connectionProblem(rule, {
            source: source.get(edge.from!)!,
            target: source.get(edge.to!)!,
            wires: wires.concat(added.filter((w) => w !== edge)),
          });
          if (reason) return reject(reason);
          if (board.get() !== base) return stale();
        }
      }
      try {
        if (added.length) board.edit(added);
      } catch {
        return reject('Could not connect the steps. Check the board and try again.');
      }
      return { ok: true as const };
    },
  };
}
