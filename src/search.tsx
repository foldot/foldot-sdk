import { useLayoutEffect, useMemo, useState, useRef } from 'react';
import { firstSheet, type Board } from './model';
import { X, Lock, ChevronUp, ChevronDown } from 'kubai-icons-react/line';
import { Btn } from './controls';
import { reviewTextReplacements } from './text-replace';
import type { ConnectionRule } from './connections';
export {
  searchBoard,
  replaceBoardText,
  reviewTextReplacements,
  type SearchOptions,
  type TextOccurrence,
} from './text-replace';

export function FindPanel({
  board,
  page,
  reveal,
  close,
  selection,
  compact,
  rule,
}: {
  board: Board;
  page: string;
  reveal: (id: string) => boolean;
  close: () => void;
  selection: readonly string[];
  compact: boolean;
  rule?: ConnectionRule;
}) {
  const [query, search] = useState(''),
    [value, replace] = useState(''),
    [matchCase, toggle] = useState(false),
    [whole, words] = useState(false),
    [scope, setScope] = useState<'page' | 'board' | 'selection'>('page');
  const [seeds] = useState(() => [...selection]);
  const [message, tell] = useState(''),
    [error, warn] = useState(''),
    [offset, startAt] = useState(0);
  const [collapsed, collapse] = useState(false);
  const batch = 60;
  const data = board.get();
  const plan = useMemo(
    () =>
      reviewTextReplacements(board, query, {
        page: scope === 'page' ? page : undefined,
        ids: scope === 'selection' ? seeds : undefined,
        matchCase,
        wholeWord: whole,
        connectors: true,
      }),
    [board, data, query, matchCase, whole, scope, scope === 'page' ? page : undefined, seeds],
  );
  const [review, update] = useState(plan);
  const [chosen, choose] = useState(new Set<string>());
  const [cursor, point] = useState(-1);
  const [stale, markStale] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // Move focus in the same commit as the new results. A deferred focus
  // can steal the next keystroke from someone who already changed fields.
  const focusAfter = useRef<'first' | 'current' | 'bar' | 'query' | null>(null);
  useLayoutEffect(() => {
    const target = focusAfter.current;
    focusAfter.current = null;
    if (target === 'query') {
      input.current?.focus();
      input.current?.select();
    } else if (target === 'bar') {
      input.current?.closest('aside')?.querySelector<HTMLElement>('[data-restore-search]')?.focus();
    } else if (target) {
      list.current
        ?.querySelector<HTMLElement>(target === 'first' ? '.pr-result' : '[aria-current=true]')
        ?.focus();
    }
    if (!collapsed && cursor >= 0)
      list.current?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' });
  }, [collapsed, offset, cursor]);
  if (plan !== review) {
    update(plan);
    collapse(false);
    point(-1);
    startAt(0);
    choose(new Set());
    if (chosen.size) markStale(true);
  }
  const rows = useMemo(() => plan.page(offset, batch), [plan, offset]);
  const index = useMemo(() => new Map(data.shapes.map((s) => [s.id, s])), [data]);
  const names = new Map((data.pages ?? [firstSheet]).map((p) => [p.id, p.name]));
  function clear() {
    collapse(false);
    tell('');
    warn('');
    markStale(false);
    choose(new Set());
    point(-1);
    startAt(0);
    list.current?.scrollTo(0, 0);
    input.current?.closest('aside')?.scrollTo(0, 0);
  }
  function showPage(next: number) {
    startAt(next);
    point(-1);
    focusAfter.current = 'first';
  }
  function jump(i: number) {
    if (!plan.count) return;
    const next = (i + plan.count) % plan.count;
    const target = rows[next - offset] ?? plan.page(next, 1)[0];
    if (!target || !reveal(target.layer)) return;
    tell('');
    point(next);
    startAt(Math.floor(next / batch) * batch);
    if (compact && !collapsed) {
      focusAfter.current = 'bar';
      collapse(true);
    }
  }
  function apply() {
    if (stale || (!chosen.size && !plan.editable)) return;
    try {
      const n = plan.apply(value, chosen.size ? [...chosen] : undefined, rule);
      clear();
      tell('Updated objects: ' + n);
      input.current?.focus({ preventScroll: true });
    } catch (e) {
      warn(e instanceof Error ? e.message : 'Could not replace the text.');
    }
  }
  return (
    <aside
      className="pr-pop pr-find"
      aria-label="Find and replace"
      data-collapsed={(compact && collapsed) || undefined}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
          e.preventDefault();
          e.stopPropagation();
          if (collapsed) {
            focusAfter.current = 'query';
            collapse(false);
          } else {
            input.current?.focus();
            input.current?.select();
          }
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          close();
          return;
        }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          e.stopPropagation();
          if (!e.repeat && chosen.size && !(collapsed && compact)) apply();
          return;
        }
        if (e.key === 'Enter' && e.target === input.current) {
          e.preventDefault();
          e.stopPropagation();
          jump(e.shiftKey ? (cursor < 0 ? -1 : cursor - 1) : cursor + 1);
          return;
        }
        if ((e.target as HTMLElement).closest('button,input[type=checkbox]') && !(e.ctrlKey || e.metaKey))
          e.stopPropagation();
      }}
    >
      <header>
        {compact && collapsed ? (
          <>
            <button
              data-restore-search=""
              title="Show search results"
              onClick={() => {
                focusAfter.current = 'current';
                collapse(false);
              }}
            >
              <span>{query}</span>
              {cursor + 1} / {plan.count}
              <ChevronDown trigger="parent" title="Show search results" />
            </button>
            <Btn label="Previous match" disabled={!plan.count} run={() => jump(cursor - 1)}>
              <ChevronUp trigger="parent" />
            </Btn>
            <Btn label="Next match" disabled={!plan.count} run={() => jump(cursor + 1)}>
              <ChevronDown trigger="parent" />
            </Btn>
          </>
        ) : (
          <b>Find and replace</b>
        )}
        <Btn label="Close search" run={close}>
          <X trigger="auto" />
        </Btn>
      </header>
      <div className="pr-find-query">
        <input
          autoFocus
          ref={input}
          aria-label="Find text"
          placeholder="Search text, cells and labels"
          maxLength={256}
          value={query}
          onChange={(e) => {
            search(e.target.value);
            clear();
          }}
        />
        <Btn label="Previous match" disabled={!plan.count} run={() => jump(cursor < 0 ? -1 : cursor - 1)}>
          <ChevronUp trigger="parent" />
        </Btn>
        <Btn label="Next match" disabled={!plan.count} run={() => jump(cursor + 1)}>
          <ChevronDown trigger="parent" />
        </Btn>
      </div>
      <div className="pr-find-flags">
        <button
          aria-pressed={scope === 'board'}
          onClick={() => {
            setScope(scope === 'board' ? 'page' : 'board');
            clear();
          }}
        >
          All pages
        </button>
        <button
          aria-pressed={matchCase}
          onClick={() => {
            toggle(!matchCase);
            clear();
          }}
        >
          Match case
        </button>
      </div>
      <div className="pr-find-scopes">
        <button
          aria-pressed={scope === 'selection'}
          disabled={!seeds.length}
          title="Search the selection from when Find opened"
          onClick={() => {
            setScope(scope === 'selection' ? 'page' : 'selection');
            clear();
          }}
        >
          Selection
        </button>
        <button
          aria-pressed={whole}
          onClick={() => {
            words(!whole);
            clear();
          }}
        >
          Whole words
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
          warn('');
        }}
      />
      <div className="pr-find-actions">
        {chosen.size > 0 && (
          <button
            onClick={() => {
              choose(new Set());
              warn('');
            }}
          >
            Clear
          </button>
        )}
        {stale ? (
          <button onClick={clear}>Review latest</button>
        ) : (
          <button disabled={!plan.editable} onClick={apply}>
            {chosen.size ? 'Replace checked (' + chosen.size + ')' : 'Replace all'}
          </button>
        )}
      </div>
      {stale ? (
        <small role="alert">The board changed. Check the latest matches again.</small>
      ) : error ? (
        <small role="alert">{error}</small>
      ) : (
        <small role="status">
          {message ||
            (query
              ? cursor >= 0
                ? cursor + 1 + ' of ' + plan.count
                : plan.count + (plan.count === 1 ? ' match' : ' matches')
              : 'Search this page or choose a scope')}
        </small>
      )}
      {plan.count > plan.editable && <small>Locked objects and linked components are skipped.</small>}
      {!!plan.count && (
        <div ref={list} className="pr-find-list">
          {rows.map(({ id, layer, text, cell, start, end, locked }, i) => {
            const item = index.get(layer)!;
            const name = names.get(item.page ?? firstSheet.id);
            const source = text.slice(start, end);
            const kind = item.kind === 'wire' ? 'connector' : item.kind;
            const suffix =
              cell && item.table
                ? ' · Row ' +
                  (Number(cell.split(':')[0]) + 1) +
                  ' / ' +
                  (item.table.columns.find((c) => c.id === cell.slice(cell.indexOf(':') + 1))?.title ||
                    cell.slice(cell.indexOf(':') + 1))
                : '';
            const label = name + ' · ' + kind + suffix;
            return (
              <div key={id} className="pr-find-hit" data-chosen={chosen.has(id) || undefined}>
                <label title={locked ? 'Protected' : 'Include this match'}>
                  {locked ? (
                    <Lock trigger="auto" title="Protected" />
                  ) : (
                    <input
                      type="checkbox"
                      aria-label={'Include match ' + (offset + i + 1) + ' · ' + label}
                      disabled={stale}
                      checked={chosen.has(id)}
                      onChange={(e) => {
                        const next = new Set(chosen);
                        if (e.target.checked) next.add(id);
                        else next.delete(id);
                        choose(next);
                        warn('');
                        tell('');
                      }}
                    />
                  )}
                </label>
                <button
                  className="pr-result"
                  aria-current={offset + i === cursor}
                  onClick={() => jump(offset + i)}
                >
                  <small>{label}</small>
                  <span>
                    {start > 14 ? '…' : ''}
                    {text.slice(Math.max(0, start - 14), start).replace(/^[\uDC00-\uDFFF]/, '')}
                    <mark>{source}</mark>
                    {text.slice(end, end + 30).replace(/[\uD800-\uDBFF]$/, '')}
                    {text.length > end + 30 ? '…' : ''}
                  </span>
                  {(chosen.has(id) || value) && !locked && (
                    <small className="pr-find-preview">→ {value || 'Delete match'}</small>
                  )}
                </button>
              </div>
            );
          })}
          {plan.count > batch && (
            <div className="pr-find-paging">
              <button disabled={!offset} onClick={() => showPage(offset - batch)}>
                Previous results
              </button>
              <button disabled={offset + batch >= plan.count} onClick={() => showPage(offset + batch)}>
                Next results
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
