import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Board, Shape } from './model';
import type { DocumentData } from './contract';
import type { ResizeOrigin } from './match-size';
import { OriginPicker, pointLabel } from './selection-size';
import { measureSelectionPosition, planSelectionMove, positionDraftCurrent } from './selection-position';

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
  const [relative, offset] = useState(false);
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
    const box = el.getBoundingClientRect(),
      area = inspector.getBoundingClientRect();
    const header = inspector.querySelector('header')!;
    const top = area.top + (getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0) + 8;
    const bottom = area.bottom - 4;
    if (box.bottom > bottom) inspector.scrollTop += box.bottom - bottom;
    else if (box.top < top) inspector.scrollTop += box.top - top;
  }
  useLayoutEffect(() => {
    const el = group.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (el.contains(document.activeElement)) reveal();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  if (!current.ok) return null;
  const mode = relative ? 'offset' : 'absolute';
  const x = coordinate(draft?.x),
    y = coordinate(draft?.y);
  const invalid = (axis: Axis) => draft?.[axis] !== undefined && !Number.isFinite(axis === 'x' ? x : y);
  const error = stale
    ? 'Selection moved or changed. Refresh before applying.'
    : invalid('x') || invalid('y')
      ? 'Enter a number for each edited coordinate.'
      : failure;
  const reference = (current.parent ? 'Frame' : 'Page') + ' · ' + pointLabel(origin);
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
    const plan = planSelectionMove(board, ids, { x, y, origin, mode });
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
  const summary = relative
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
      <div className="pr-position-modes">
        {(['Move to', 'Move by'] as const).map((name, i) => (
          <button
            type="button"
            key={name}
            aria-pressed={relative === !!i}
            disabled={!!draft && relative !== !!i}
            onClick={() => {
              offset(!!i);
              first.current?.focus();
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {(['x', 'y'] as const).map((axis) => {
        const name = axis.toUpperCase();
        const value = draft?.[axis] ?? (relative ? '0' : display(current[axis]));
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
      {!relative && <OriginPicker position value={origin} choose={(point) => choose(point ?? 'top-left')} />}
      <small id={hint} role={error ? 'alert' : 'status'}>
        {error ||
          (draft ? summary : overflow === revision ? 'Selection extends outside the frame.' : reference)}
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
          <button type="button" disabled={!stale && (invalid('x') || invalid('y'))} onClick={commit}>
            {stale ? 'Refresh' : 'Move'}
          </button>
        </div>
      )}
    </div>
  );
}
