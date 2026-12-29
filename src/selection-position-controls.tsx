import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Board, Shape } from './model';
import type { DocumentData } from './contract';
import type { ResizeOrigin } from './match-size';
import { OriginPicker, pointLabel } from './selection-size';
import {
  measureSelectionPosition,
  planSelectionMove,
  positionDraftCurrent,
  type SelectionMoveOptions,
} from './selection-position';

type Axis = 'x' | 'y';
type Draft = { base: DocumentData; x?: string; y?: string };
const display = (n: number) => String(+n.toFixed(4) || 0);
function coordinate(text?: string) {
  if (text === undefined) return;
  const n = text.trim().replace('−', '-').replace(',', '.');
  return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(n) ? Number(n) : NaN;
}
export function SelectionPosition({ board, selection }: { board: Board; selection: readonly Shape[] }) {
  const ids = useMemo(() => selection.map((s) => s.id), [selection]);
  const [origin, choose] = useState<ResizeOrigin>('top-left');
  const [mode, setMode] = useState<NonNullable<SelectionMoveOptions['mode']>>('absolute');
  const relative = mode === 'offset';
  const perFrame = mode === 'each-frame';
  const [draft, write] = useState<Draft>();
  const [failure, warn] = useState('');
  const [overflow, report] = useState<DocumentData>();
  const hint = useId();
  const revision = board.get();
  const first = useRef<HTMLInputElement>(null);
  const current = useMemo(() => measureSelectionPosition(board, ids, origin), [board, revision, ids, origin]);
  const stale = useMemo(
    () => !!draft && !positionDraftCurrent(draft.base, revision, ids),
    [draft?.base, revision, ids],
  );
  // Keep both fields and the action row within the inspector on short screens.
  // Never pan a host page when an embedded board changes size.
  const group = useRef<HTMLDivElement>(null);
  function reveal() {
    const el = group.current,
      inspector = el?.closest('.pr-inspector');
    if (!el || !inspector || el.querySelector('.pr-origin')) return;
    if (el.querySelector('.pr-frame-positions')?.contains(document.activeElement)) return;
    const box = el.querySelector('.pr-position-fields')!.getBoundingClientRect(),
      area = inspector.getBoundingClientRect();
    const header = inspector.querySelector('header')!;
    const top = area.top + (getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0) + 8;
    const bottom = area.bottom - 4;
    // Show the reference rows with the fields if both fit, especially on touch.
    const rows = el.querySelector('.pr-frame-positions');
    const end = rows?.getBoundingClientRect().bottom ?? box.bottom;
    const last = end - box.top <= bottom - top ? end : box.bottom;
    if (last > bottom) inspector.scrollTop += last - bottom;
    else if (box.top < top) inspector.scrollTop += box.top - top;
  }
  useLayoutEffect(() => {
    const el = group.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (el.contains(document.activeElement)) reveal();
    });
    observer.observe(el.querySelector('.pr-position-fields')!);
    return () => observer.disconnect();
  }, []);
  const x = coordinate(draft?.x),
    y = coordinate(draft?.y);
  const proposal = useMemo(
    () => (draft && !stale ? planSelectionMove(board, ids, { x, y, origin, mode }) : undefined),
    [board, ids, revision, draft, stale, x, y, origin, mode],
  );
  const multiple = current.ok && current.frames.length > 1;
  const canMatch = multiple && current.frames.every((entry) => entry.parent);
  useLayoutEffect(() => {
    if (!canMatch && perFrame) {
      setMode('absolute');
      write(undefined);
      warn('');
    }
  }, [canMatch, perFrame]);
  if (!current.ok) return null;
  const common = (axis: Axis) => {
    if (!perFrame) return display(current[axis]);
    const start = current.frames[0][axis];
    return current.frames.every((f) => Math.abs(f[axis] - start) < 1e-6) ? display(start) : '';
  };
  const invalid = (axis: Axis) => draft?.[axis] !== undefined && !Number.isFinite(axis === 'x' ? x : y);
  const error = stale
    ? 'Selection moved or changed. Refresh before applying.'
    : invalid('x') || invalid('y')
      ? 'Enter a number for each edited coordinate.'
      : failure || (proposal && !proposal.ok ? proposal.reason : '');
  const reference = perFrame
    ? current.frames.length + ' frames · ' + pointLabel(origin)
    : (current.parent ? 'Frame' : 'Page') + ' · ' + pointLabel(origin);
  const outside = proposal?.ok ? proposal.moves.filter((m) => m.overflow).length : 0;
  function edit(axis: Axis, value: string) {
    warn('');
    write({ ...draft, base: draft?.base ?? revision, [axis]: value });
  }
  function clear() {
    write(undefined);
    warn('');
  }
  function commit() {
    if (!draft) return;
    if (stale) {
      write({ ...draft, base: revision });
      warn('');
      first.current?.focus();
      return;
    }
    if (!positionDraftCurrent(draft.base, board.get(), ids)) {
      warn('Selection changed. Check its position.');
      return;
    }
    const plan = proposal;
    if (!plan) return;
    if (!plan.ok) {
      warn(plan.reason);
      return;
    }
    const result = plan.apply();
    if (!result.ok) {
      warn(result.reason);
      return;
    }
    clear();
    report(plan.overflow ? board.get() : undefined);
    group.current?.focus({ preventScroll: true });
  }
  const dx = x === undefined ? 0 : relative ? x : x - current.x;
  const dy = y === undefined ? 0 : relative ? y : y - current.y;
  const summary =
    perFrame && proposal?.ok
      ? proposal.changed.length + (proposal.changed.length === 1 ? ' layer' : ' layers') + ' will move'
      : relative
        ? pointLabel(origin) + ' → ' + display(current.x + dx) + ', ' + display(current.y + dy)
        : 'Move by X ' + display(dx) + ' · Y ' + display(dy);
  return (
    <div
      ref={group}
      className="pr-position"
      data-editing={draft ? '' : undefined}
      onFocus={(e) => {
        // Scrolling during a button press can move its target before click.
        if (e.target instanceof HTMLInputElement || e.target.matches(':focus-visible')) reveal();
      }}
      role="group"
      tabIndex={-1}
      aria-label="Selection position"
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Escape' && draft) {
          e.preventDefault();
          e.stopPropagation();
          clear();
          first.current?.focus();
          first.current?.select();
        }
      }}
    >
      <div className="pr-position-fields" data-reference={!relative || undefined}>
        <div className="pr-position-modes">
          {(['absolute', 'offset', 'each-frame'] as const).map(
            (key) =>
              (key !== 'each-frame' || canMatch) && (
                <button
                  type="button"
                  key={key}
                  aria-pressed={mode === key}
                  disabled={!!draft && mode !== key}
                  onClick={() => {
                    setMode(key);
                    report(undefined);
                    if (key !== 'each-frame') first.current?.focus();
                    else requestAnimationFrame(reveal);
                  }}
                >
                  {key === 'each-frame' ? 'Per frame' : key === 'absolute' ? 'Move to' : 'Move by'}
                </button>
              ),
          )}
        </div>
        {(['x', 'y'] as const).map((axis) => {
          const name = axis.toUpperCase();
          const value = draft?.[axis] ?? (relative ? '0' : common(axis));
          return (
            <label key={axis}>
              {name}
              <input
                ref={axis === 'x' ? first : undefined}
                type="text"
                role="spinbutton"
                aria-label={name}
                aria-keyshortcuts={axis === 'x' ? 'Alt+X' : undefined}
                aria-valuenow={Number.isFinite(coordinate(value)) ? coordinate(value) : undefined}
                aria-describedby={hint}
                aria-invalid={invalid(axis) || undefined}
                value={value}
                placeholder={perFrame ? 'Mixed' : undefined}
                enterKeyHint="done"
                onChange={(e) => edit(axis, e.currentTarget.value)}
                onFocus={(e) => e.currentTarget.select()}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (!e.repeat) commit();
                  }
                  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                    e.preventDefault();
                    e.stopPropagation();
                    const n = coordinate(value);
                    if (n !== undefined && Number.isFinite(n))
                      edit(axis, display(n + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1)));
                  }
                }}
              />
            </label>
          );
        })}
        {!relative && (
          <OriginPicker position value={origin} choose={(point) => choose(point ?? 'top-left')} />
        )}
        <small id={hint} data-caution={outside || undefined} role={error ? 'alert' : 'status'}>
          {error ||
            (outside
              ? 'Outside ' + outside + (outside === 1 ? ' frame' : ' frames')
              : draft
                ? summary
                : overflow === revision
                  ? 'Selection extends outside the frame.'
                  : reference)}
        </small>
        {draft && (
          <div className="pr-position-actions">
            <button
              type="button"
              onClick={() => {
                clear();
                first.current?.focus();
              }}
            >
              Cancel
            </button>
            <button type="button" disabled={!stale && !proposal?.ok} onClick={commit}>
              {stale ? 'Refresh' : 'Move'}
            </button>
          </div>
        )}
      </div>
      {multiple && (
        <div
          className="pr-frame-positions"
          data-pair={(perFrame && current.frames.length === 2 && !draft) || undefined}
          role="group"
          aria-label="Frame positions"
        >
          <small>{perFrame ? 'Use a position from' : 'Local positions'}</small>
          {current.frames.map((f, i) => {
            const move = proposal?.ok ? proposal.moves[i] : undefined;
            const label = f.name;
            const value = display(f.x) + ', ' + display(f.y);
            const target =
              move && (move.dx || move.dy) ? display(move.after.x) + ', ' + display(move.after.y) : '';
            const row = (
              <>
                <span title={label}>{label}</span>
                <span>{value}</span>
                {target && <span data-caution={move?.overflow || undefined}>→ {target}</span>}
              </>
            );
            return perFrame ? (
              <button
                type="button"
                key={f.parent}
                aria-description="Use this frame’s current position"
                disabled={stale}
                onClick={() => {
                  write({ base: revision, x: String(f.x), y: String(f.y) });
                  warn('');
                  first.current?.focus();
                }}
              >
                {row}
              </button>
            ) : (
              <div key={f.parent ?? ''}>{row}</div>
            );
          })}
        </div>
      )}
    </div>
  );
}
