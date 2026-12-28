import { ancestors, foldedTopics } from './contract';
import { useMemo, useState } from 'react';
import { firstSheet, type Board, type Shape } from './model';
import { X, Lock } from 'kubai-icons-react/line';
import { Btn } from './controls';
export type SearchOptions = { page?: string; matchCase?: boolean };
export function searchBoard(items: readonly Shape[], query: string, options: SearchOptions = {}) {
  if (!query) return [];
  const ids = new Map(items.map((s) => [s.id, s]));
  const folded = foldedTopics(items);
  const masters = new Set(items.map((s) => s.instanceOf).filter(Boolean));
  const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), options.matchCase ? 'gu' : 'giu');
  const output: { item: Shape; cell?: string; text: string; locked: boolean; pattern: RegExp }[] = [];
  for (const item of items) {
    const parents = ancestors(item, ids);
    if (
      item.hidden ||
      folded.has(item.id) ||
      parents.some((f) => f.hidden) ||
      (options.page && (item.page ?? firstSheet.id) !== options.page) ||
      ['comment', 'wire', 'embed', 'image', 'line', 'arrow', 'path'].includes(item.kind)
    )
      continue;
    const locked = !!(
      item.locked ||
      parents.some((f) => f.locked) ||
      item.instanceOf ||
      masters.has(item.id)
    );
    function add(text: string, cell?: string) {
      pattern.lastIndex = 0;
      if (pattern.test(text)) output.push({ item, text, locked, cell, pattern });
    }
    if (item.table) {
      for (const [cell, text] of Object.entries(item.table.cells)) add(text, cell);
    } else add(item.text);
  }
  return output;
}
export function replaceBoardText(board: Board, query: string, value: string, options: SearchOptions = {}) {
  const results = searchBoard(board.get().shapes, query, options);
  const updates = new Map<string, Shape>();
  for (const { item, text, locked, cell, pattern } of results) {
    if (locked) continue;
    const replacement = text.replace(pattern, () => value);
    if (replacement === text) continue;
    if (replacement.length > 1000000) throw Error('Replacement is too long');
    if (cell && item.table) {
      let next = updates.get(item.id);
      if (!next) {
        next = { ...item, table: { ...item.table, cells: { ...item.table.cells } } };
        updates.set(item.id, next);
      }
      next.table!.cells[cell] = replacement;
    } else updates.set(item.id, { ...item, text: replacement });
  }
  if (updates.size) board.edit([...updates.values()]);
  return updates.size;
}
export function FindPanel({
  board,
  page,
  reveal,
  close,
}: {
  board: Board;
  page: string;
  reveal: (id: string) => boolean;
  close: () => void;
}) {
  const [query, search] = useState(''),
    [value, replace] = useState(''),
    [matchCase, toggle] = useState(false),
    [every, all] = useState(false);
  const [message, tell] = useState(''),
    [limit, more] = useState(60);
  const data = board.get();
  const options = { page: every ? undefined : page, matchCase };
  const matches = useMemo(
    () => searchBoard(data.shapes, query, options),
    [query, every, matchCase, page, data],
  );
  const names = new Map((data.pages ?? [firstSheet]).map((p) => [p.id, p.name]));
  return (
    <aside className="pr-pop pr-find" aria-label="Find and replace">
      <header>
        <b>Find and replace</b>
        <Btn label="Close search" run={close}>
          <X trigger="auto" />
        </Btn>
      </header>
      <input
        autoFocus
        aria-label="Find text"
        placeholder="Search text and cells"
        value={query}
        maxLength={256}
        onChange={(e) => {
          search(e.target.value);
          more(60);
          tell('');
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && matches[0]) reveal(matches[0].item.id);
        }}
      />
      <div className="pr-find-flags">
        <button
          aria-pressed={every}
          onClick={() => {
            all(!every);
            tell('');
          }}
        >
          All pages
        </button>
        <button
          aria-pressed={matchCase}
          onClick={() => {
            toggle(!matchCase);
            tell('');
          }}
        >
          Match case
        </button>
      </div>
      <input
        aria-label="Replacement"
        placeholder="Replace with"
        maxLength={1000}
        value={value}
        onChange={(e) => {
          replace(e.target.value);
          tell('');
        }}
      />
      <button
        disabled={!matches.some((r) => !r.locked)}
        onClick={() => {
          try {
            tell('Updated objects: ' + replaceBoardText(board, query, value, options));
          } catch {
            tell('Unable to replace. Try a shorter value.');
          }
        }}
      >
        Replace all
      </button>
      <small role="status">
        {message ||
          (query
            ? matches.length + (matches.length === 1 ? ' match' : ' matches')
            : 'Search the current page or all pages')}
      </small>
      {matches.some((r) => r.locked) && <small>Locked objects and linked components are skipped.</small>}
      {matches.slice(0, limit).map(({ item, cell, text, locked }) => (
        <button key={item.id + '/' + cell} className="pr-result" onClick={() => reveal(item.id)}>
          <small>
            {names.get(item.page ?? firstSheet.id)} · {item.kind}
            {locked && <Lock trigger="auto" size={12} />}
          </small>
          <span>{text}</span>
        </button>
      ))}
      {matches.length > limit && <button onClick={() => more(limit + 60)}>More results</button>}
    </aside>
  );
}
