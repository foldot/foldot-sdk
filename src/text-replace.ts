import { ancestors, descendants, firstSheet, foldedTopics, type Shape, type Mark } from './contract';
import { connectionProblem, type ConnectionRule } from './connections';
import type { Board } from './model';

export type SearchOptions = {
  page?: string;
  matchCase?: boolean;
  wholeWord?: boolean;
  /** Include captions on visible diagram connectors. Off by default for existing integrations. */
  connectors?: boolean;
  /** Restrict the search to these layers, their descendants and internal connectors. */
  ids?: readonly string[];
};

type Field = { item: Shape; cell?: string; text: string; locked: boolean; pattern: RegExp };
const pageOf = (item: Shape) => item.page ?? firstSheet.id;

export function searchBoard(items: readonly Shape[], query: string, options: SearchOptions = {}) {
  const output: Field[] = [];
  if (!query) return output;
  const index = new Map(items.map((s) => [s.id, s]));
  const folded = foldedTopics(items);
  const scope = options.ids && descendants(items, options.ids);
  const masters = new Set(items.map((s) => s.instanceOf).filter(Boolean));
  const literal = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const word = '[\\p{L}\\p{N}\\p{M}_]';
  const pattern = new RegExp(
    options.wholeWord ? '(?<!' + word + ')' + literal + '(?!' + word + ')' : literal,
    options.matchCase ? 'gu' : 'giu',
  );
  const hidden = (s: Shape) => s.hidden || folded.has(s.id) || ancestors(s, index).some((a) => a.hidden);
  const lockedLayer = (s: Shape) => s.locked || ancestors(s, index).some((a) => a.locked);
  for (const item of items) {
    const wire = item.kind === 'wire';
    if (
      (options.page && pageOf(item) !== options.page) ||
      (scope && !scope.has(item.id) && !(wire && scope.has(item.from!) && scope.has(item.to!))) ||
      ['comment', 'embed', 'image', 'line', 'arrow', 'path'].includes(item.kind) ||
      (wire && !options.connectors) ||
      hidden(item)
    )
      continue;
    const ends = wire ? [index.get(item.from!), index.get(item.to!)] : [];
    if (ends.some((s) => !s || hidden(s))) continue;
    const locked = !!(
      lockedLayer(item) ||
      item.instanceOf ||
      masters.has(item.id) ||
      ends.some((s) => lockedLayer(s!))
    );
    function add(text: string, cell?: string) {
      pattern.lastIndex = 0;
      if (pattern.test(text)) output.push({ item, text, locked, cell, pattern });
    }
    if (item.table) {
      for (const [cell, text] of Object.entries(item.table.cells)) add(text, cell);
    } else add(item.text);
  }
  pattern.lastIndex = 0;
  return output;
}

export type TextOccurrence = Readonly<{
  id: string;
  layer: string;
  cell?: string;
  start: number;
  end: number;
  locked: boolean;
  text: string;
}>;

type Edit = { start: number; end: number };
// Boundary positions in a replacement inherit the formatting of its first character.
// Keep offsets in UTF-16, as in the document and textarea selections.
function shiftMarks(marks: Mark[], edits: Edit[], length: number) {
  const shifts: number[] = [0];
  for (const e of edits) shifts.push(shifts.at(-1)! + length - (e.end - e.start));
  function offset(pos: number) {
    let lo = 0,
      hi = edits.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (edits[mid].start < pos) lo = mid + 1;
      else hi = mid;
    }
    return Math.max(pos, edits[lo - 1]?.end ?? 0) + shifts[lo];
  }
  return marks
    .map((m) => ({ ...m, start: offset(m.start), end: offset(m.end) }))
    .filter((m) => m.end > m.start);
}

function checkCaptions(items: Shape[], changes: Map<string, Shape>, rule?: ConnectionRule) {
  const wires = items.filter((s) => s.kind === 'wire');
  const edited = wires.filter((w) => changes.has(w.id));
  if (!edited.length) return;
  const index = new Map(items.map((s) => [s.id, changes.get(s.id) ?? s]));
  const proposed = wires.map((w) => index.get(w.id)!);
  const pairs = new Map<string, Shape[]>();
  for (const edge of proposed) {
    if (edge.hidden) continue;
    const key = edge.from + ':' + edge.to;
    const group = pairs.get(key) ?? [];
    group.push(edge);
    pairs.set(key, group);
  }
  for (const old of edited) {
    const edge = changes.get(old.id)!;
    const source = index.get(edge.from!)!,
      target = index.get(edge.to!)!;
    const caption = (s: Shape) => s.text.trim().replace(/\s+/gu, ' ');
    const group = pairs.get(edge.from + ':' + edge.to)!;
    const label = caption(edge);
    if (
      (!label && source.to === edge.to) ||
      group.some((s) => s !== edge && (!label || !caption(s) || caption(s) === label))
    )
      throw Error('Give parallel connectors different labels.');
    if (rule) {
      const problem = connectionProblem(rule, {
        routing: edge.routing ?? 'curve',
        dash: edge.dash ?? 'solid',
        source,
        target,
        previous: old,
        label: edge.text || undefined,
        fromPort: edge.fromPort,
        toPort: edge.toPort,
        wires: proposed.filter((w) => w !== edge && pageOf(w) === pageOf(edge)),
      });
      if (problem) throw Error(problem);
    }
  }
}

/** A local snapshot. The first page of occurrences is enough for a preview.
 * Apply with explicit occurrence IDs, or omit them for all editable matches. */
export function reviewTextReplacements(board: Board, query: string, options: SearchOptions = {}) {
  const base = board.get();
  const fields = searchBoard(base.shapes, query, options);
  const connectors = options.connectors;
  function* occurrences() {
    for (const [i, field] of fields.entries()) {
      for (const match of field.text.matchAll(field.pattern)) {
        const start = match.index!;
        yield {
          id: i + ':' + start,
          layer: field.item.id,
          cell: field.cell,
          start,
          end: start + match[0].length,
          locked: field.locked,
          text: field.text,
        } satisfies TextOccurrence;
      }
    }
  }
  function page(offset = 0, limit = 60): TextOccurrence[] {
    const rows: TextOccurrence[] = [];
    if (limit <= 0) return rows;
    for (const row of occurrences()) {
      if (offset-- > 0) continue;
      rows.push(row);
      if (rows.length >= limit) break;
    }
    return rows;
  }
  let count = 0,
    editable = 0;
  for (const field of fields) {
    while (field.pattern.test(field.text)) {
      count++;
      if (!field.locked) editable++;
    }
  }
  function apply(value: string, selected?: readonly string[], rule?: ConnectionRule) {
    const check = () => {
      if (board.get() !== base) throw Error('The board changed. Review the latest matches first.');
    };
    check();
    const pending = selected && new Set(selected);
    if (pending && !pending.size) return 0;
    const changes = new Map<string, Shape>();
    for (const [i, { item, cell, text, locked, pattern }] of fields.entries()) {
      if (locked) continue;
      const edits: Edit[] = [];
      let length = text.length;
      const parts: string[] = [];
      let from = 0;
      for (const match of text.matchAll(pattern)) {
        const start = match.index!;
        if (pending && !pending.delete(i + ':' + start)) continue;
        if (match[0] === value) continue;
        const end = start + match[0].length;
        length += value.length - match[0].length;
        if (length > 1000000) throw Error('Replacement is too long.');
        parts.push(text.slice(from, start), value);
        if (item.marks?.length && !cell) edits.push({ start, end });
        from = end;
      }
      if (!from) continue;
      parts.push(text.slice(from));
      const result = parts.join('');
      if (cell && item.table) {
        let next = changes.get(item.id);
        if (!next) {
          next = { ...item, table: { ...item.table, cells: { ...item.table.cells } } };
          changes.set(item.id, next);
        }
        next.table!.cells[cell] = result;
      } else {
        if (item.kind === 'wire' && result.length > 120)
          throw Error('Keep connector labels within 120 characters.');
        const next = { ...item, text: result };
        if (item.marks) next.marks = shiftMarks(item.marks, edits, value.length);
        changes.set(item.id, next);
      }
    }
    if (pending?.size) throw Error('Choose editable matches from this review.');
    if (!changes.size) return 0;
    if (connectors) checkCaptions(base.shapes, changes, rule);
    check();
    board.edit([...changes.values()]);
    return changes.size;
  }
  return { count, editable, page, apply };
}

export function replaceBoardText(board: Board, query: string, value: string, options: SearchOptions = {}) {
  return reviewTextReplacements(board, query, options).apply(value);
}
