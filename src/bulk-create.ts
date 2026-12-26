import { ancestors, firstSheet, foldedTopics, maxBoardShapes, shape, type Shape } from './contract';
import { prototypeSource } from './storyboard';
import { validBranchLabel, type ConnectionRule } from './connections';
import { wireCaptionSize } from './connector';
import { quickCard } from './quick-create';
import { canChangeShape, isStepKind } from './change-shape';
import type { StepKind } from './insert-step';
import { planSequenceWithCards, type SequencePattern } from './sequence';
import type { FlowLineStyle } from './wire-style';
import { noteColors } from './paper';
import { projectScene } from './projection';
import { renderVector } from './scene';
import type { Board } from './model';
import { canvasOverviewBounds, rotatedBounds } from './viewport';

export type BulkLayout = 'grid' | 'row' | 'column' | SequencePattern;
export type BulkCreateOptions = FlowLineStyle & {
  rule?: ConnectionRule;
  /** An existing step replaces the first card of a chain, branch or split-join. */
  fromId?: string;
  /** Direction on the page from the existing step. */
  direction?: 'right' | 'down' | 'left' | 'up';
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

export function canExtendFlow(s: Shape, ids: ReadonlyMap<string, Shape>) {
  return canChangeShape(s) && !s.to && prototypeSource(s, ids);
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

/** Preview a batch at the requested center or extend an existing step. New cards and wires share one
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
  const { fromId, direction = 'right' } = options;
  const from = fromId === undefined ? undefined : base.shapes.find((s) => s.id === fromId);
  if (fromId !== undefined && (!from || !canExtendFlow(from, new Map(base.shapes.map((s) => [s.id, s])))))
    return reject('Select an available, unlocked note or shape to extend.');
  const {
    layout = from ? 'chain' : 'grid',
    kind = from && isStepKind(from.kind) ? from.kind : 'note',
    page = from ? (from.page ?? firstSheet.id) : pages[0]?.id,
    fill = noteColors[0],
    center = { x: 0, y: 0 },
  } = options;
  if (from && (from.page ?? firstSheet.id) !== page) return reject('The starting step is on another page.');
  if (from && !['chain', 'branch', 'split-join'].includes(layout))
    return reject('Extend a sequence, a branch or a branch with a shared end.');
  if (!['right', 'down', 'left', 'up'].includes(direction) || (!from && options.direction !== undefined))
    return reject('Choose a direction from an existing step.');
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
  const minimum = (layout === 'split-join' ? 4 : fork || join ? 3 : connected ? 2 : 1) - Number(!!from);
  if (n < minimum) return reject('Enter at least ' + minimum + ' items for this layout.');
  const columns = options.columns ?? (from && layout === 'chain' ? n : Math.ceil(Math.sqrt(n)));
  if (
    (layout === 'grid' || layout === 'chain') &&
    (!Number.isSafeInteger(columns) || columns < 1 || columns > 500)
  )
    return reject('Use 1 to 500 columns.');
  const z = Date.now();
  const items = base.shapes.filter(
    (s) => (s.page ?? firstSheet.id) === page && s.kind !== 'wire' && s.kind !== 'comment',
  );
  const ids = new Map(items.map((s) => [s.id, s]));
  const scene = projectScene(items);
  const source = from && scene.find((s) => s.id === from.id);
  const width = source?.width ?? 192,
    height = source?.height ?? 192;
  const vertical = direction === 'down' || direction === 'up';
  const reverse = direction === 'left' || direction === 'up';
  const along = vertical ? height : width,
    across = vertical ? width : height;
  const gap = source ? 96 : connected ? 128 : 24;
  const labels = new Map<string, string>();
  const rgb = [1, 3, 5].map((k) => parseInt(fill.slice(k, k + 2), 16));
  const ink = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 < 128 ? '#ffffff' : '#171717';
  const cards: Shape[] = [];
  // Place children in rows between a centered start and/or finish.
  const firstIsNew = fork && !source;
  const branches = n - Number(firstIsNew) - Number(join);
  // Captions stay horizontal at the midpoint of each wire. Leave room
  // between the columns, or between adjacent midpoints on a vertical fork.
  const measure = source && fork && options.labelBranches ? wireCaptionSize() : undefined;
  let captionWidth = 0;
  const entries = lines.map((line, i) => {
    const first = firstIsNew && i === 0,
      last = join && i === n - 1;
    const bar = options.labelBranches && (fork || join) && !first && !last ? line.indexOf('|') : -1;
    const label = bar === -1 ? undefined : line.slice(0, bar).trim();
    const title = bar === -1 ? line : line.slice(bar + 1).trim();
    return { first, last, label, title };
  });
  if (measure) {
    for (const { label } of entries) {
      if (!label) continue;
      if (!validBranchLabel(label)) return reject('Keep each branch label to 25 characters or fewer.');
      captionWidth = Math.max(captionWidth, 2 * measure(label).rx);
    }
  }
  const stride = Math.max(across + (fork || join ? 64 : gap), vertical ? 2 * (captionWidth + 12) : 0);
  const clearance = Math.max(gap, vertical ? stride / 2 - width + 24 : captionWidth + 40);
  for (const [i, { first, last, label, title }] of entries.entries()) {
    if (!title || Array.from(title).length > 256)
      return reject('Keep item ' + (i + 1) + ' between 1 and 256 characters.');
    let x, y;
    if (fork || join) {
      x = first ? 0 : last ? 1 + Number(firstIsNew) : Number(firstIsNew);
      y = first || last ? (branches - 1) / 2 : i - Number(firstIsNew);
    } else {
      const cols = layout === 'row' ? n : layout === 'column' ? 1 : columns;
      y = Math.floor(i / cols);
      x = layout === 'chain' && y % 2 ? cols - 1 - (i % cols) : i % cols;
    }
    const type = first && options.decision ? 'diamond' : kind;
    const main = x * (along + gap);
    const cross = y * stride;
    const card = source
      ? quickCard(source, type)
      : shape(type, 0, 0, {
          width,
          height,
          fill,
          ink,
          ...(page === firstSheet.id ? {} : { page }),
          ...(type === 'note' ? {} : { size: 22 }),
        });
    if (source && options.fill !== undefined) {
      card.fill = fill;
      card.ink = ink;
      delete card.gradient;
      delete card.outline;
    }
    card.x = vertical ? cross : main;
    card.y = vertical ? main : cross;
    card.z = z + i;
    card.text = title;
    if (type !== 'note') card.fitText = true;
    if (label !== undefined) labels.set(card.id, label);
    cards.push(card);
  }
  const box = canvasOverviewBounds(cards);
  const start = source && rotatedBounds(source);
  // Work in the direction of travel. The first card is centered on the
  // source for a chain. A fork is centered across all its branches.
  const length = vertical ? box.height : box.width;
  const breadth = vertical ? box.width : box.height;
  const axis = vertical ? 'y' : 'x',
    side = vertical ? 'x' : 'y';
  const extent = vertical ? 'height' : 'width',
    span = vertical ? 'width' : 'height';
  const leading = start
    ? (reverse ? -start[axis] : start[axis] + start[extent]) + clearance
    : center.x - length / 2;
  const offset = start
    ? start[side] + start[span] / 2 - (fork ? breadth : across) / 2
    : center.y - breadth / 2;
  const folded = foldedTopics(items);
  const occupied = scene
    .filter((s) => !s.hidden && !folded.has(s.id) && !ancestors(s, ids).some((p) => p.hidden))
    .map(rotatedBounds)
    .filter((b) => b[side] + b[span] + 24 > offset && b[side] < offset + breadth + 24)
    .map((b) => ({ at: reverse ? -b[axis] - b[extent] : b[axis], size: b[extent] }))
    .sort((a, b) => a.at - b.at);
  let position = leading;
  for (const b of occupied) {
    if (b.at >= position + length + 24) break;
    position = Math.max(position, b.at + b.size + 24);
  }
  for (const card of cards) {
    card[axis] = reverse ? -position - card[axis] - along : position + card[axis];
    card[side] += offset;
    if (Math.max(Math.abs(card.x), Math.abs(card.y)) >= 1e8)
      return reject('These steps would exceed the board limits. Choose another direction or position.');
  }
  const selection = cards.map((s) => s.id);
  const sequence = connected
    ? planSequenceWithCards(
        board,
        source ? [source.id, ...selection] : selection,
        { ...options, pattern: layout, order: 'selection', labels },
        cards,
      )
    : undefined;
  if (sequence && !sequence.ok) return sequence;
  return {
    ok: true as const,
    cards: structuredClone(cards),
    wires: sequence?.added ?? [],
    source: source && structuredClone(source),
    moved: position !== leading,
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
