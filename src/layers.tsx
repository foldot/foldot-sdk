import { ancestors, foldedTopics } from './contract';
import { useState, useLayoutEffect, useRef } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Pencil,
  ListChecks,
  MoreHorizontal as Ellipsis,
  Check,
  Search,
  X,
} from 'kubai-icons-react/line';
import { Btn } from './controls';
import type { Board, Shape } from './model';

export function Layers({
  frames,
  selected,
  items,
  board,
  close,
  focus,
  clear,
  select,
  renameLayers,
}: {
  frames: boolean;
  selected: ReadonlySet<string>;
  items: Shape[];
  board: Board;
  close: () => void;
  focus: (s: Shape, fromKeyboard?: boolean) => void;
  clear: () => void;
  select: (ids: string[]) => void;
  renameLayers: (ids: string[]) => void;
}) {
  const [query, search] = useState('');
  const [renaming, rename] = useState<string>();
  const [selecting, multiple] = useState(false);
  const [expanded, options] = useState<string>();
  const rangeStart = useRef<{ id: string; before: string[] } | undefined>(undefined);
  const original = useRef<string | undefined>(undefined);
  const [conflict, warn] = useState('');
  const [collapsed, fold] = useState<Set<string>>(new Set());
  const [start, begin] = useState(0);
  const [limit, more] = useState(100);
  const children = new Map<string, Shape[]>();
  const ordered = frames ? items : items.slice().reverse();
  for (const s of ordered)
    if (s.parent) {
      if (!children.has(s.parent)) children.set(s.parent, []);
      children.get(s.parent)!.push(s);
    }
  const term = query.trim().toLowerCase();
  const matches = (s: Shape) =>
    [s.name, s.text, s.kind, s.flowName, ...(term && s.table ? Object.values(s.table.cells) : [])].some((v) =>
      v?.toLowerCase().includes(term),
    );
  function visit(s: Shape): Shape[] {
    const nested = term || !collapsed.has(s.id) ? (children.get(s.id) ?? []).flatMap(visit) : [];
    return matches(s) || nested.length ? [s, ...nested] : [];
  }
  const rows = ordered.filter((s) => !s.parent).flatMap(visit);
  const first = start < rows.length ? start : 0;
  const names = new Map(items.map((item) => [item.id, item]));
  const originals = board.get().shapes.filter((s) => names.has(s.id));
  const neighbors = new Map<string, { up?: Shape; down?: Shape }>();
  const siblings = new Map<string, Shape[]>();
  for (const item of originals) {
    const key = item.parent ?? (item.kind === 'frame' ? '#frames' : '#root');
    if (!siblings.has(key)) siblings.set(key, []);
    const list = siblings.get(key)!;
    const prev = list.at(-1);
    neighbors.set(item.id, { down: prev });
    if (prev) neighbors.get(prev.id)!.up = item;
    list.push(item);
  }
  const move = (s: Shape, up: boolean) => {
    const other = neighbors.get(s.id)?.[up ? 'up' : 'down'];
    if (!other || other.locked) return;
    const list = siblings.get(s.parent ?? (s.kind === 'frame' ? '#frames' : '#root'))!;
    const current = list.find((v) => v.id === s.id)!;
    const index = list.indexOf(current),
      target = list.indexOf(other);
    if (current.z !== other.z) {
      board.edit([
        { ...current, z: other.z },
        { ...other, z: current.z },
      ]);
      return;
    }
    const ordered = list.slice();
    ordered[index] = other;
    ordered[target] = current;
    if (ordered.some((v) => v.locked)) return;
    board.edit(ordered.map((v, z) => ({ ...v, z })));
  };
  const panel = useRef<HTMLDivElement>(null);
  const pending = useRef<string | undefined>(undefined);
  const jump = (s: Shape) => {
    const index = rows.indexOf(s);
    if (index < 0) return;
    if (index < first || index >= first + limit) {
      pending.current = s.id;
      begin(Math.floor(index / 100) * 100);
      more(100);
    } else panel.current?.querySelector<HTMLButtonElement>('[data-layer-key="' + s.id + '"]')?.focus();
  };
  useLayoutEffect(() => {
    const id = pending.current;
    if (!id) return;
    pending.current = undefined;
    panel.current?.querySelector<HTMLButtonElement>('[data-layer-key="' + id + '"]')?.focus();
  }, [first, limit]);
  const folded = foldedTopics(items);
  const navigable = (s: Shape) => !s.hidden && !ancestors(s, names).some((parent) => parent.hidden);
  const editable = (s: Shape) =>
    !s.locked && !s.hidden && !folded.has(s.id) && !ancestors(s, names).some((p) => p.locked || p.hidden);
  const available = rows.filter((s) => editable(s) && (!term || matches(s)));
  const matched = available.map((s) => s.id);
  const chosen = [...selected].filter((id) => {
    const s = names.get(id);
    return s && editable(s);
  });
  const searchOnly = !!term && !selecting;
  const targets = searchOnly ? matched : chosen;
  const toggle = (s: Shape, range: boolean) => {
    if (!editable(s) || (term && !matches(s))) return;
    const anchor = rangeStart.current;
    const start = anchor ? matched.indexOf(anchor.id) : -1;
    const end = matched.indexOf(s.id);
    const extend = range && start >= 0 && end >= 0;
    const next = new Set(extend ? anchor!.before.filter((id) => selected.has(id)) : chosen);
    if (extend) {
      for (const id of matched.slice(Math.min(start, end), Math.max(start, end) + 1)) next.add(id);
    } else {
      if (!next.delete(s.id)) next.add(s.id);
      rangeStart.current = { id: s.id, before: [...next] };
    }
    multiple(true);
    select([...next]);
  };
  return (
    <div
      ref={panel}
      className="pr-pop pr-layers"
      role="region"
      aria-label={frames ? 'Board frames' : 'Board layers'}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || renaming) return;
        if (e.altKey && e.shiftKey && e.code === 'KeyX' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          e.stopPropagation();
          if (targets.length && !e.repeat) renameLayers(targets);
          return;
        }
        if (
          (e.ctrlKey || e.metaKey) &&
          !e.altKey &&
          !e.shiftKey &&
          e.code === 'KeyA' &&
          (e.target as HTMLElement).dataset.layerKey
        ) {
          e.preventDefault();
          e.stopPropagation();
          rangeStart.current = undefined;
          multiple(true);
          select([...new Set([...chosen, ...matched])]);
          return;
        }
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const target = e.target as HTMLElement;
        const fromSearch = target.matches('[aria-label="Search layers"]');
        const id = target.dataset.layerKey;
        if (!fromSearch && !id) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          close();
          return;
        }
        const current = id && names.get(id);
        if (!current && !['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) return;
        if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End', 'Enter'].includes(e.key))
          return;
        e.preventDefault();
        e.stopPropagation();
        const list = selecting || e.shiftKey ? available : rows.filter(navigable);
        if (!current) {
          const matchesOnly = term ? list.filter(matches) : list;
          const match = e.key === 'ArrowUp' ? matchesOnly.at(-1) : matchesOnly[0];
          if (match) {
            if (e.key === 'Enter') {
              if (selecting) toggle(match, false);
              else focus(match, true);
            } else jump(match);
          }
          return;
        }
        if (e.key === 'Enter') {
          if (selecting || e.shiftKey) toggle(current, e.shiftKey);
          else focus(current, true);
          return;
        }
        const i = list.indexOf(current);
        if (e.key === 'ArrowUp' && !i) {
          panel.current?.querySelector('input')?.focus();
          return;
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          const expand = e.key === 'ArrowRight';
          if (!term && children.has(current.id) && expand === collapsed.has(current.id)) {
            const next = new Set(collapsed);
            if (expand) next.delete(current.id);
            else next.add(current.id);
            fold(next);
          } else if (expand && list[i + 1]?.parent === id) jump(list[i + 1]);
          else if (!expand && current.parent) jump(names.get(current.parent)!);
          return;
        }
        const next =
          list[
            e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : i + (e.key === 'ArrowDown' ? 1 : -1)
          ];
        if (next) {
          if (e.shiftKey) {
            rangeStart.current ??= { id: current.id, before: chosen };
            toggle(next, true);
          }
          jump(next);
        }
      }}
    >
      <header>
        <b>{frames ? 'Frames' : 'Layers'}</b>
        <Btn
          label="Select layers"
          active={selecting}
          run={() => {
            multiple(!selecting);
            rangeStart.current = undefined;
          }}
        >
          <ListChecks trigger="auto" />
        </Btn>
        <Btn label="Close panel" run={close}>
          <X trigger="auto" />
        </Btn>
      </header>
      <label className="pr-layer-search">
        <Search trigger="auto" />
        <input
          autoFocus
          placeholder="Search layers"
          aria-label="Search layers"
          value={query}
          onChange={(e) => {
            rangeStart.current = undefined;
            options(undefined);
            search(e.target.value);
            begin(0);
            more(100);
          }}
        />
      </label>
      {(selecting || term || chosen.length > 0) && (
        <div className="pr-layer-actions">
          {selecting && (
            <button
              type="button"
              disabled={!matched.length}
              onClick={() => {
                const all = matched.every((id) => selected.has(id));
                const results = new Set(chosen);
                for (const id of matched) all ? results.delete(id) : results.add(id);
                select([...results]);
                rangeStart.current = undefined;
              }}
            >
              {matched.length && matched.every((id) => selected.has(id)) ? 'Deselect all' : 'Select all'}
            </button>
          )}
          <button
            type="button"
            disabled={!targets.length}
            data-rename-layers=""
            title="Rename layers · Alt Shift X"
            onClick={() => renameLayers(targets)}
          >
            {searchOnly ? 'Rename matches' : 'Rename selected'} ({targets.length})
          </button>
        </div>
      )}
      {conflict && <p role="alert">{conflict}</p>}
      {!rows.length && <p>No matches</p>}
      {first > 0 && (
        <button
          onClick={() => {
            begin(Math.max(0, first - 100));
            more(100);
          }}
        >
          Show previous layers
        </button>
      )}
      {rows.slice(first, first + limit).map((s) => {
        const title = (frames && s.flowName ? s.flowName + ' · ' : '') + (s.name || s.text || s.kind);
        const parentLocked = ancestors(s, names).some((v) => v.locked);
        const hidden = s.hidden || ancestors(s, names).some((v) => v.hidden);
        const disabled = parentLocked || s.locked;
        return (
          <div
            key={s.id}
            className={'pr-layer' + (s.parent ? ' pr-child' : '')}
            data-hidden={hidden || undefined}
            style={{ paddingLeft: Math.min(85, ancestors(s, names).length * 16) }}
          >
            {children.has(s.id) && !term && (
              <Btn
                label={(collapsed.has(s.id) ? 'Expand ' : 'Collapse ') + title}
                run={() => {
                  const next = new Set(collapsed);
                  if (!next.delete(s.id)) next.add(s.id);
                  fold(next);
                }}
              >
                {collapsed.has(s.id) ? <ChevronRight trigger="parent" /> : <ChevronDown trigger="parent" />}
              </Btn>
            )}
            {renaming === s.id ? (
              <input
                aria-label="Layer name"
                defaultValue={s.name || s.text || s.kind}
                autoFocus
                maxLength={160}
                onFocus={(e) => e.target.select()}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === 'Escape') {
                    e.stopPropagation();
                    e.currentTarget.dataset.cancel = 'yes';
                    e.currentTarget.blur();
                  }
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
                onBlur={(e) => {
                  if (!e.target.dataset.cancel && !disabled) {
                    const latest = board.get().shapes.find((item) => item.id === s.id);
                    if (!latest || latest.name !== original.current)
                      warn('The layer changed. Check the current name before renaming.');
                    else board.update(s.id, { name: e.target.value.trim() || undefined });
                  }
                  rename(undefined);
                }}
              />
            ) : (
              <button
                title={title}
                data-layer-key={s.id}
                aria-current={selected.has(s.id) ? 'true' : undefined}
                aria-expanded={children.has(s.id) && !term ? !collapsed.has(s.id) : undefined}
                aria-description={[
                  s.kind,
                  disabled ? 'Locked' : '',
                  s.parent ? names.get(s.parent)?.text : '',
                ]
                  .filter(Boolean)
                  .join(', ')}
                className="pr-layer-name"
                disabled={hidden || (selecting && (!editable(s) || (!!term && !matches(s))))}
                aria-pressed={selecting ? selected.has(s.id) : undefined}
                onClick={(e) =>
                  selecting || e.shiftKey || e.ctrlKey || e.metaKey ? toggle(s, e.shiftKey) : focus(s)
                }
              >
                {selecting && selected.has(s.id) && <Check trigger="parent" aria-hidden="true" />}
                {title}
              </button>
            )}
            {!selecting && (
              <>
                <button
                  type="button"
                  className="pr-layer-more"
                  aria-expanded={expanded === s.id}
                  title={'Layer actions · ' + title}
                  aria-label={'Layer actions for ' + title}
                  onClick={() => options(expanded === s.id ? undefined : s.id)}
                >
                  <Ellipsis trigger="auto" />
                </button>
                <div className="pr-layer-controls" data-open={expanded === s.id || undefined}>
                  <Btn
                    label={'Rename layer ' + title}
                    disabled={disabled}
                    run={() => {
                      original.current = s.name;
                      warn('');
                      rename(s.id);
                    }}
                  >
                    <Pencil trigger="auto" />
                  </Btn>
                  {!frames && (
                    <>
                      <Btn
                        label={'Raise ' + title}
                        disabled={disabled || !neighbors.get(s.id)?.up || !!neighbors.get(s.id)?.up?.locked}
                        run={() => move(s, true)}
                      >
                        <ArrowUp trigger="auto" />
                      </Btn>
                      <Btn
                        label={'Lower ' + title}
                        disabled={
                          disabled || !neighbors.get(s.id)?.down || !!neighbors.get(s.id)?.down?.locked
                        }
                        run={() => move(s, false)}
                      >
                        <ArrowDown trigger="auto" />
                      </Btn>
                    </>
                  )}
                  <Btn
                    label={(disabled ? 'Unlock ' : 'Lock ') + title}
                    disabled={parentLocked}
                    run={() => {
                      board.update(s.id, { locked: !s.locked });
                      clear();
                    }}
                  >
                    {disabled ? <Lock trigger="auto" /> : <LockOpen trigger="auto" />}
                  </Btn>
                  <Btn
                    label={(s.hidden ? 'Show ' : 'Hide ') + title}
                    run={() => {
                      board.update(s.id, { hidden: !s.hidden });
                      clear();
                    }}
                  >
                    {s.hidden ? <EyeOff trigger="auto" /> : <Eye trigger="auto" />}
                  </Btn>
                </div>
              </>
            )}
          </div>
        );
      })}
      {first + limit < rows.length && <button onClick={() => more(limit + 100)}>Show more layers</button>}
    </div>
  );
}
