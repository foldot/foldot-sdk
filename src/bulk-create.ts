import { ancestors, firstSheet, foldedTopics, maxBoardShapes, shape, type Shape } from './contract';
import { isStepKind } from './change-shape';
import type { StepKind } from './insert-step';
import { planSequenceWithCards, type SequencePattern, type SequenceOptions } from './sequence';
import { noteColors } from './paper';
import { projectScene } from './projection';
import { renderVector } from './scene';
import type { Board } from './model';
import { canvasOverviewBounds, rotatedBounds } from './viewport';

export type BulkLayout = 'grid' | 'row' | 'column' | SequencePattern;
export type BulkCreateOptions = Pick<SequenceOptions, 'routing' | 'rule'> & {
  page?: string;
  center?: { x: number; y: number };
  split?: 'lines' | 'paragraphs' | 'cells';
  removeMarkers?: boolean;
  layout?: BulkLayout;
  columns?: number;
  kind?: StepKind;
  fill?: string;
  /** For branches, turn the first item into a decision. */
  decision?: boolean;
  /** Read optional "label | title" prefixes on the branch items only. */
  labelBranches?: boolean;
};
type Failure = { ok: false; reason: string };
const reject = (reason: string): Failure => ({ ok: false, reason });
const independent = ['grid', 'row', 'column'];
export function connectedLayout(layout: BulkLayout): layout is SequencePattern {
  return !independent.includes(layout);
}

function parse(text: string, options: BulkCreateOptions) {
  const { split = 'lines', removeMarkers = false } = options;
  if (typeof text !== 'string' || !['lines', 'paragraphs', 'cells'].includes(split))
    return reject('Choose how to split the text.');
  const parts = text
    .replace(/\r\n?/g, '\n')
    .split(split === 'paragraphs' ? /\n[ \t]*\n+/ : split === 'cells' ? /[\n\t]/ : /\n/);
  const lines = parts.map((s) => s.trim()).filter(Boolean);
  if (!lines.length) return reject('Enter at least one item.');
  if (lines.length > 500) return reject('Create up to 500 items at once.');
  if (removeMarkers)
    for (let i = 0; i < lines.length; i++) {
      lines[i] = lines[i].replace(/^(?:[-*+•]|\d+[.)])\s+/u, '').trim();
    }
  return { ok: true as const, lines };
}

/** Preview a batch at the requested center. New cards and wires share one
 * commit. No preference or draft text is stored in the board. */
export function planBulkCreate(board: Board, text: string, options: BulkCreateOptions = {}) {
  if (
    !options ||
    typeof options !== 'object' ||
    [options.labelBranches, options.decision, options.removeMarkers].some(
      (value) => value !== undefined && typeof value !== 'boolean',
    )
  )
    return reject('Choose valid bulk settings.');
  const base = board.get(),
    parsed = parse(text, options);
  if (!parsed.ok) return parsed;
  const { lines } = parsed,
    n = lines.length;
  const pages = base.pages ?? [firstSheet];
  const {
    layout = 'grid',
    kind = 'note',
    page = pages[0]?.id,
    fill = noteColors[0],
    center = { x: 0, y: 0 },
    routing = 'curve',
    rule,
  } = options;
  if (!pages.some((s) => s.id === page)) return reject('Choose an existing page.');
  if (
    !center ||
    ![center.x, center.y].every((value) => Number.isFinite(value) && Number.isSafeInteger(Math.trunc(value)))
  )
    return reject('Choose a position on the canvas.');
  if (!isStepKind(kind) || typeof fill !== 'string' || !/^#[0-9a-f]{6}$/i.test(fill))
    return reject('Choose a card type and a six-digit fill color.');
  if (![...independent, 'chain', 'branch', 'merge', 'split-join'].includes(layout))
    return reject('Choose a layout.');
  if (n + base.shapes.length > maxBoardShapes)
    return reject('There is not enough room on the board for this batch.');
  const connected = connectedLayout(layout);
  const fork = layout === 'branch' || layout === 'split-join',
    join = layout === 'merge' || layout === 'split-join';
  const minimum = layout === 'split-join' ? 4 : fork || join ? 3 : connected ? 2 : 1;
  if (n < minimum) return reject('Enter at least ' + minimum + ' items for this layout.');
  const columns = options.columns ?? Math.ceil(Math.sqrt(n));
  if (
    (layout === 'grid' || layout === 'chain') &&
    (!Number.isSafeInteger(columns) || columns < 1 || columns > 500)
  )
    return reject('Use 1 to 500 columns.');
  const z = Date.now(),
    size = 192,
    step = connected ? 320 : 216;
  const labels = new Map<string, string>();
  const rgb = [1, 3, 5].map((k) => parseInt(fill.slice(k, k + 2), 16));
  const ink = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 < 128 ? '#ffffff' : '#171717';
  const cards: Shape[] = [];
  // Place children in rows between a centered start and/or finish.
  const branches = n - Number(fork) - Number(join);
  for (const [i, line] of lines.entries()) {
    const first = fork && i === 0,
      last = join && i === n - 1;
    const bar = options.labelBranches && (fork || join) && !first && !last ? line.indexOf('|') : -1;
    const title = bar === -1 ? line : line.slice(bar + 1).trim();
    if (!title || Array.from(title).length > 256)
      return reject('Keep item ' + (i + 1) + ' between 1 and 256 characters.');
    let x, y;
    if (fork || join) {
      x = first ? 0 : last ? 1 + Number(fork) : Number(fork);
      y = first || last ? (branches - 1) / 2 : i - Number(fork);
    } else {
      const cols = layout === 'row' ? n : layout === 'column' ? 1 : columns;
      y = Math.floor(i / cols);
      x = layout === 'chain' && y % 2 ? cols - 1 - (i % cols) : i % cols;
    }
    const type = first && options.decision ? 'diamond' : kind;
    const card = shape(type, x * step, y * (fork || join ? 256 : step), {
      width: size,
      height: size,
      z: z + i,
      fill,
      ink,
      text: title,
      ...(page === firstSheet.id ? {} : { page }),
      ...(type === 'note' ? {} : { size: 22, fitText: true }),
    });
    if (bar >= 0) labels.set(card.id, line.slice(0, bar).trim());
    cards.push(card);
  }
  const box = canvasOverviewBounds(cards);
  let x = center.x - box.width / 2;
  const y = center.y - box.height / 2;
  // Move the whole batch past occupied intervals, without disturbing existing work.
  const items = base.shapes.filter(
    (s) => (s.page ?? firstSheet.id) === page && s.kind !== 'wire' && s.kind !== 'comment',
  );
  const ids = new Map(items.map((s) => [s.id, s]));
  const folded = foldedTopics(items);
  const occupied = projectScene(items)
    .filter((s) => !s.hidden && !folded.has(s.id) && !ancestors(s, ids).some((p) => p.hidden))
    .map(rotatedBounds)
    .filter((b) => b.y + b.height + 24 > y && b.y < y + box.height + 24)
    .sort((a, b) => a.x - b.x);
  const initial = x;
  for (const b of occupied) {
    if (b.x >= x + box.width + 24) break;
    x = Math.max(x, b.x + b.width + 24);
  }
  for (const card of cards) {
    card.x += x;
    card.y += y;
  }
  const selection = cards.map((s) => s.id);
  const sequence = connected
    ? planSequenceWithCards(
        board,
        selection,
        { pattern: layout, order: 'selection', labels, routing, rule },
        cards,
      )
    : undefined;
  if (sequence && !sequence.ok) return sequence;
  return {
    ok: true as const,
    cards: structuredClone(cards),
    wires: sequence?.added ?? [],
    moved: x !== initial,
    previewSVG: () => (sequence ? sequence.previewSVG() : renderVector(cards).svg),
    apply() {
      if (board.get() !== base) return reject('The board changed. Refresh the preview before creating.');
      if (sequence) {
        const result = sequence.apply();
        if (!result.ok) return result;
      } else {
        try {
          board.edit(cards);
        } catch {
          return reject('Could not create these cards. Check the board and try again.');
        }
      }
      return { ok: true as const, ids: [...selection] };
    },
  };
}
