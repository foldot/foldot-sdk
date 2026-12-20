import { ancestors } from './contract';
import { useState } from 'react';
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
  Search,
  X,
} from 'lucide-react';
import { Btn } from './controls';
import type { Board, Shape } from './model';

export function Layers({
  frames,
  items,
  board,
  close,
  focus,
  clear,
}: {
  frames: boolean;
  items: Shape[];
  board: Board;
  close: () => void;
  focus: (s: Shape) => void;
  clear: () => void;
}) {
  const [query, search] = useState('');
  const [renaming, rename] = useState<string>();
  const [collapsed, fold] = useState<Set<string>>(new Set());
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
    [s.name, s.text, s.kind, ...(term && s.table ? Object.values(s.table.cells) : [])].some((v) =>
      v?.toLowerCase().includes(term),
    );
  function visit(s: Shape): Shape[] {
    const nested = term || !collapsed.has(s.id) ? (children.get(s.id) ?? []).flatMap(visit) : [];
    return matches(s) || nested.length ? [s, ...nested] : [];
  }
  const rows = ordered.filter((s) => !s.parent).flatMap(visit);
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
  return (
    <div className="pr-pop pr-layers">
      <header>
        <b>{frames ? 'Frames' : 'Layers'}</b>
        <Btn label="Close panel" run={close}>
          <X />
        </Btn>
      </header>
      <label>
        <Search />
        <input
          autoFocus
          placeholder="Search layers"
          aria-label="Search layers"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            more(100);
          }}
        />
      </label>
      {!rows.length && <p>No matches</p>}
      {rows.slice(0, limit).map((s) => {
        const title = s.name || s.text || s.kind;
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
                {collapsed.has(s.id) ? <ChevronRight /> : <ChevronDown />}
              </Btn>
            )}
            {renaming === s.id ? (
              <input
                aria-label="Layer name"
                defaultValue={title}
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
                  if (!e.target.dataset.cancel && !disabled)
                    board.update(s.id, { name: e.target.value.trim() || undefined });
                  rename(undefined);
                }}
              />
            ) : (
              <button title={title} className="pr-layer-name" disabled={hidden} onClick={() => focus(s)}>
                {title}
              </button>
            )}
            <Btn label={'Rename layer ' + title} disabled={disabled} run={() => rename(s.id)}>
              <Pencil />
            </Btn>
            {!frames && (
              <>
                <Btn
                  label={'Raise ' + title}
                  disabled={disabled || !neighbors.get(s.id)?.up || !!neighbors.get(s.id)?.up?.locked}
                  run={() => move(s, true)}
                >
                  <ArrowUp />
                </Btn>
                <Btn
                  label={'Lower ' + title}
                  disabled={disabled || !neighbors.get(s.id)?.down || !!neighbors.get(s.id)?.down?.locked}
                  run={() => move(s, false)}
                >
                  <ArrowDown />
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
              {disabled ? <Lock /> : <LockOpen />}
            </Btn>
            <Btn
              label={(s.hidden ? 'Show ' : 'Hide ') + title}
              run={() => {
                board.update(s.id, { hidden: !s.hidden });
                clear();
              }}
            >
              {s.hidden ? <EyeOff /> : <Eye />}
            </Btn>
          </div>
        );
      })}
      {limit < rows.length && <button onClick={() => more(limit + 100)}>Show more layers</button>}
    </div>
  );
}
