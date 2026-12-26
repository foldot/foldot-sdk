import { ancestors, firstSheet, maxBoardShapes, wire, wireTips, type Shape } from './contract';
import { connectionProblem, validBranchLabel, validWireDash, type ConnectionRule } from './connections';
import type { FlowLineStyle } from './wire-style';
import { diagramPaths } from './connector';
import { projectScene } from './projection';
import { renderVector } from './scene';
import { canPrototype } from './storyboard';
import { rotatedBounds } from './viewport';
import type { Board } from './model';

export type SequenceOrder = 'rows' | 'columns' | 'snake' | 'selection';
export type SequencePattern = 'chain' | 'branch' | 'merge' | 'split-join';
export { validBranchLabel };
export type SequenceOptions = FlowLineStyle & {
  /** The first step starts a branch. The last step ends a merge. */
  pattern?: SequencePattern;
  /** New branch labels by destination ID, or by source ID for a merge. */
  labels?: ReadonlyMap<string, string>;
  order?: SequenceOrder;
  rule?: ConnectionRule;
};
type Failure = { ok: false; reason: string };
const reject = (reason: string): Failure => ({ ok: false, reason });
const page = (s: Shape) => s.page ?? firstSheet.id;

export function visualOrder(nodes: Shape[], order: SequenceOrder) {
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
  return planSequenceWithCards(board, selection, options, []);
}

// Keep bulk creation and Connect in order on the same routing and rule path.
export function planSequenceWithCards(
  board: Board,
  selection: readonly string[],
  options: SequenceOptions,
  cards: Shape[],
) {
  const base = board.get(),
    { order = 'rows', routing = 'curve', pattern = 'chain', labels, rule } = options;
  if (!['chain', 'branch', 'merge', 'split-join'].includes(pattern))
    return reject('Choose a connection pattern.');
  if (pattern === 'split-join' && selection.length < 4)
    return reject('Choose a start, at least two branches and a shared end.');
  if (pattern !== 'chain' && selection.length < 3)
    return reject('Select at least three steps to branch or merge.');
  if (
    !['rows', 'columns', 'snake', 'selection'].includes(order) ||
    !['straight', 'curve', 'elbow'].includes(routing)
  )
    return reject('Choose an order and a connector type.');
  const { dash, stroke, weight, startTip, endTip } = options;
  if (
    !validWireDash(dash) ||
    (stroke !== undefined && (typeof stroke !== 'string' || !/^#[a-f0-9]{6}$/i.test(stroke))) ||
    (weight !== undefined && (!Number.isFinite(weight) || weight < 1 || weight > 40)) ||
    (startTip !== undefined && !wireTips.includes(startTip)) ||
    (endTip !== undefined && !wireTips.includes(endTip))
  )
    return reject('Choose a valid connector pattern, color, weight and tips.');
  const paint = {
    ...(dash ? { dash } : {}),
    ...(stroke ? { stroke } : {}),
    ...(weight ? { weight } : {}),
    ...(startTip ? { startTip } : {}),
    ...(endTip ? { endTip } : {}),
  };
  const source = new Map(base.shapes.map((s) => [s.id, s]));
  for (const card of cards) source.set(card.id, card);
  const steps = selection.flatMap((id) => source.get(id) ?? []);
  if (steps.length !== selection.length || !canPrototype(steps, source))
    return reject(
      'Select two or more different, unlocked notes or shapes on one page. Check their frames and groups.',
    );
  const items = base.shapes.filter((s) => page(s) === page(steps[0])).concat(cards);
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
  // Use ordered pairs, not just sources. Each fork shares a source and
  // each merge shares a destination. Parallel links still count once.
  const first = ids[0],
    last = ids[ids.length - 1];
  const pairs: { from: string; to: string; labelId?: string; visible?: boolean; hidden?: boolean }[] = [];
  if (pattern === 'chain') {
    for (let i = 1; i < ids.length; i++) pairs.push({ from: ids[i - 1], to: ids[i] });
  } else {
    const branches = ids.slice(pattern === 'merge' ? 0 : 1, pattern === 'branch' ? ids.length : -1);
    if (pattern !== 'merge') for (const id of branches) pairs.push({ from: first, to: id, labelId: id });
    if (pattern !== 'branch')
      for (const id of branches)
        pairs.push({ from: id, to: last, labelId: pattern === 'merge' ? id : undefined });
  }
  const requests = new Map<string, Map<string, (typeof pairs)[number]>>();
  for (const pair of pairs) {
    if (!requests.has(pair.from)) requests.set(pair.from, new Map());
    requests.get(pair.from)!.set(pair.to, pair);
  }
  let other = 0;
  for (const item of [...steps, ...wires]) {
    const from = item.kind === 'wire' ? item.from! : item.id;
    if (!item.to || !selected.has(from)) continue;
    const pair = requests.get(from)?.get(item.to);
    if (pair) pair[item.hidden ? 'hidden' : 'visible'] = true;
    else if (!item.hidden) other++;
  }
  // The document breaks equal z ties by ID. Keep new choices in the
  // reviewed order through persistence, remote edits and prototype creation.
  const z = cards.length ? cards[cards.length - 1].z + 1 : Date.now();
  const added: Shape[] = [];
  const labelIds: string[] = [];
  for (const { from, to, labelId, visible, hidden } of pairs) {
    if (visible) continue;
    if (hidden) return reject('An existing connector is hidden. Show it or change the order.');
    if (base.shapes.length + cards.length + added.length >= maxBoardShapes)
      return reject('This board has no room for all the new connectors.');
    const caption = labelId ? labels?.get(labelId) : undefined;
    if (caption !== undefined && (typeof caption !== 'string' || !validBranchLabel(caption)))
      return reject('Keep each branch label to 25 characters or fewer.');
    if (labelId) labelIds.push(labelId);
    added.push({
      ...wire(source.get(from)!, source.get(to)!, routing),
      ...paint,
      z: z + added.length,
      ...(caption?.trim() ? { text: caption.trim() } : {}),
      ...(routing === 'straight' ? {} : { autoRoute: true }),
    });
  }
  return {
    ok: true as const,
    ids: [...ids],
    added: structuredClone(added),
    labelIds,
    reused: pairs.length - added.length,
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
            ...paint,
            routing: edge.routing ?? 'curve',
            dash: edge.dash ?? 'solid',
            label: edge.text || undefined,
            source: source.get(edge.from!)!,
            target: source.get(edge.to!)!,
            wires: wires.concat(added.filter((w) => w !== edge)),
          });
          if (reason) return reject(reason);
          if (board.get() !== base) return stale();
        }
      }
      try {
        if (added.length) board.edit(cards.concat(added));
      } catch {
        return reject('Could not connect the steps. Check the board and try again.');
      }
      return { ok: true as const };
    },
  };
}
