import { Link2, Unlink } from 'kubai-icons-react/line';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  measureMatchSize,
  planMatchSize,
  resizeOrigins,
  sizeDraftCurrent,
  type ResizeOrigin,
} from './match-size';
import type { Board, Shape } from './model';

type Axis = 'width' | 'height';
// One operation on each object's original size. No expression evaluation.
function adjustment(
  text: string,
  axis: Axis,
): { delta: number } | { scale: number } | Partial<Record<Axis, number>> | undefined {
  const match = /^([+*/−×÷-]?)\s*(\d+\.?\d*|\.\d+)(%?)$/u.exec(text.trim().replace(',', '.'));
  if (!match) return;
  const [, op, raw, percent] = match;
  const n = Number(raw);
  if (!Number.isFinite(n)) return;
  if (percent) {
    if (op && !['+', '-', '−'].includes(op)) return;
    return { scale: (op ? 100 + (op === '+' ? n : -n) : n) / 100 };
  }
  if (op === '*' || op === '×') return { scale: n };
  if (op === '/' || op === '÷') return { scale: 1 / n };
  if (op) return { delta: op === '+' ? n : -n };
  return { [axis]: n };
}

const show = (n: number) => String(+n.toFixed(4) || n);

// Resolve only the field estimate here. The board plan validates layout and
// commits the geometry after Enter or blur, never on individual keystrokes.
function estimateSize(axis: Axis, text: string, width: number, height: number, proportional: boolean) {
  const change = adjustment(text, axis);
  if (!change) return;
  const base = axis === 'width' ? width : height;
  const n = 'scale' in change ? base * change.scale : 'delta' in change ? base + change.delta : change[axis];
  if (n === undefined || !Number.isFinite(n) || n <= 0 || n >= 1e8) return;
  if (proportional) {
    const other = (axis === 'width' ? height : width) * (n / base);
    if (!Number.isFinite(other) || other <= 0 || other >= 1e8) return;
    const pair = axis === 'width' ? [n, other] : [other, n];
    return { n, label: pair.map(show).join(' × ') + ' px' };
  }
  const label =
    'delta' in change || 'scale' in change
      ? (axis === 'width' ? 'Width' : 'Height') + ' → ' + show(n) + ' px'
      : undefined;
  return { n, label };
}

export function pointLabel(point?: ResizeOrigin) {
  return point ? point[0].toUpperCase() + point.slice(1).replace('-', ' ') : 'Keep X and Y';
}

export function OriginPicker({
  value,
  choose,
  position = false,
}: {
  value?: ResizeOrigin;
  choose: (next?: ResizeOrigin) => void;
  position?: boolean;
}) {
  const title = position ? 'Position reference' : 'Resize origin';
  const panel = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [open, toggle] = useState(false);
  const [cursor, move] = useState(0);
  const label = pointLabel(value);
  useLayoutEffect(() => {
    const inspector = trigger.current?.closest('.pr-inspector');
    if (!open || !grid.current || !inspector) return;
    const bottom = grid.current.getBoundingClientRect().bottom;
    const room = inspector.getBoundingClientRect().bottom;
    // Scroll only this inspector, never a host page containing the editor.
    if (position) {
      const top = inspector.getBoundingClientRect().top;
      const box = grid.current.getBoundingClientRect();
      inspector.scrollTop += Math.min(0, box.top - top - 8) + Math.max(0, box.bottom - room + 8);
    } else if (bottom > room - 4) {
      const fields = trigger.current?.closest('.pr-selection-size');
      const top = fields?.getBoundingClientRect().top ?? bottom;
      const offset = top - inspector.getBoundingClientRect().top;
      inspector.scrollTop += Math.max(offset - 8, bottom - room + 4);
    }
    grid.current.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus({ preventScroll: true });
  }, [open, cursor, position]);

  function close() {
    toggle(false);
    trigger.current?.focus({ preventScroll: true });
    if (!position) trigger.current?.closest('.pr-inspector')?.scrollTo({ top: 0 });
  }
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="pr-origin-trigger"
        aria-label={title}
        title={title + ' · ' + label}
        aria-expanded={open}
        aria-controls={open ? panel : undefined}
        data-fixed={value ? '' : undefined}
        onMouseDown={(event) => {
          if (open) event.preventDefault();
        }}
        onClick={() => {
          if (open) return close();
          move(value ? resizeOrigins.indexOf(value) : 0);
          toggle(true);
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.75">
          {resizeOrigins.map((point, i) => (
            <circle
              key={point}
              cx={4 + (i % 3) * 8}
              cy={4 + Math.floor(i / 3) * 8}
              r={point === value ? 3.2 : 1.5}
              fill={point === value ? 'currentColor' : 'none'}
            />
          ))}
        </svg>
      </button>
      {open && (
        <div
          id={panel}
          className="pr-origin"
          ref={grid}
          // WebKit may focus the editor root on mouse down and remove the
          // reset button before it receives its click.
          onMouseDown={(e) => e.preventDefault()}
          onBlur={(e) => {
            if (
              e.relatedTarget &&
              e.relatedTarget !== trigger.current &&
              !e.currentTarget.contains(e.relatedTarget)
            )
              toggle(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              close();
            }
          }}
        >
          <div
            role="group"
            aria-label={position ? 'Reference point' : 'Fixed point'}
            onKeyDown={(e) => {
              const keys: Record<string, number> = {
                ArrowLeft: cursor % 3 ? cursor - 1 : cursor + 2,
                ArrowRight: cursor % 3 === 2 ? cursor - 2 : cursor + 1,
                ArrowUp: (cursor + 6) % 9,
                ArrowDown: (cursor + 3) % 9,
                Home: 0,
                End: 8,
              };
              if (!Object.hasOwn(keys, e.key)) return;
              e.preventDefault();
              e.stopPropagation();
              move(keys[e.key]);
            }}
          >
            {resizeOrigins.map((point, i) => (
              <button
                key={point}
                type="button"
                aria-label={pointLabel(point)}
                title={pointLabel(point)}
                tabIndex={i === cursor ? 0 : -1}
                aria-pressed={point === value}
                onClick={() => {
                  choose(point);
                  close();
                }}
              >
                <span aria-hidden="true" />
              </button>
            ))}
          </div>
          <div>
            <b>{title}</b>
            <span>{position ? 'Choose where X and Y are measured.' : 'Fix a point as you resize.'}</span>
            {!position && (
              <button
                type="button"
                aria-pressed={!value}
                onClick={() => {
                  choose();
                  close();
                }}
              >
                Keep X and Y
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function SelectionSize({
  board,
  selection,
  inLayout,
}: {
  board: Board;
  selection: readonly Shape[];
  inLayout: boolean;
}) {
  const notice = useId();
  const hint = useId();
  const revision = board.get();
  const ids = useMemo(() => selection.map((v) => v.id), [selection]);
  const sizes = useMemo(() => measureMatchSize(board, ids), [board, ids, revision]);
  const single = selection.length === 1;
  const [origin, setOrigin] = useState<ResizeOrigin>();
  const canAnchor = single && !inLayout;
  const [proportional, link] = useState(single && selection[0].kind === 'image');
  const [draft, write] = useState<{ axis: Axis; text: string; base: typeof revision }>();
  const validDraft = useMemo(
    () => !!draft && sizeDraftCurrent(draft.base, revision, ids),
    [draft?.base, revision, ids],
  );
  const [error, warn] = useState<{ axis: Axis; reason: string }>();
  const [message, report] = useState<{ text: string; base: typeof revision }>();
  if (!sizes.ok) return null;

  function edit(axis: Axis, text: string) {
    warn(undefined);
    report(undefined);
    write({ axis, text, base: draft?.base ?? revision });
  }

  function commit(axis: Axis) {
    if (draft?.axis !== axis) return;
    write(undefined);
    if (!sizeDraftCurrent(draft.base, board.get(), ids)) {
      warn({ axis, reason: 'The board changed. Check the sizes and enter a new value.' });
      return;
    }
    const reference = adjustment(draft.text, axis);
    if (!reference) {
      warn({ axis, reason: 'Enter a size or an adjustment like +16, −8 or 125%.' });
      return;
    }
    const plan = planMatchSize(board, ids, {
      axis,
      reference,
      proportional,
      origin: canAnchor ? origin : undefined,
    });
    if (!plan.ok) {
      warn({ axis, reason: plan.reason });
      return;
    }
    const result = plan.apply();
    if (!result.ok) warn({ axis, reason: result.reason });
    else if (plan.changed.length) {
      if (plan.overflow) report({ text: 'Selection extends outside the frame.', base: board.get() });
      else if (plan.overlap) report({ text: 'Resized objects overlap other layers.', base: board.get() });
    }
  }

  const pending = single && validDraft ? draft : undefined;
  const estimate =
    pending && sizes.width !== undefined && sizes.height !== undefined
      ? estimateSize(pending.axis, pending.text, sizes.width, sizes.height, proportional)
      : undefined;

  return (
    <div className="pr-selection-size" role="group" aria-label="Size per object">
      {(['width', 'height'] as const).map((axis) => {
        const value = sizes[axis];
        const text = draft?.axis === axis ? draft.text : value === undefined ? '' : show(value);
        const invalid = error?.axis === axis;
        const numeric = pending?.axis === axis ? (estimate?.n ?? value) : value;
        return (
          <label key={axis}>
            {axis === 'width' ? 'Width' : 'Height'}
            <input
              type="text"
              role={single ? 'spinbutton' : undefined}
              aria-valuenow={single ? numeric : undefined}
              aria-valuetext={pending?.axis === axis ? estimate?.label : undefined}
              inputMode="text"
              enterKeyHint="done"
              placeholder="Mixed"
              aria-keyshortcuts={axis === 'width' ? 'Alt+Q' : undefined}
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? notice : hint}
              value={text}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => edit(axis, e.currentTarget.value)}
              onBlur={() => commit(axis)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === 'Escape') {
                  if (!draft && !error) return;
                  e.preventDefault();
                  e.stopPropagation();
                  write(undefined);
                  warn(undefined);
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                  e.preventDefault();
                  const step = (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' ? 1 : -1);
                  const current = text.trim() ? adjustment(text, axis) : { delta: 0 };
                  if (!current) return;
                  if ('delta' in current) {
                    const delta = +(current.delta + step).toFixed(4);
                    edit(axis, (delta >= 0 ? '+' : '') + delta);
                  } else if ('scale' in current) {
                    const percent = +(current.scale * 100 + step).toFixed(4);
                    if (Number.isFinite(percent) && percent > 0) edit(axis, percent + '%');
                  } else {
                    const n = current[axis];
                    if (n !== undefined && n + step > 0) edit(axis, String(+(n + step).toFixed(4)));
                  }
                }
              }}
            />
          </label>
        );
      })}
      <button
        type="button"
        aria-pressed={proportional}
        aria-label="Keep proportions"
        title="Keep each object's proportions"
        onClick={() => link(!proportional)}
      >
        {proportional ? <Link2 trigger="auto" /> : <Unlink trigger="auto" />}
      </button>
      {canAnchor && <OriginPicker value={origin} choose={setOrigin} />}
      <small className="pr-size-tip" id={hint}>
        {estimate?.label ??
          (canAnchor && origin
            ? 'Fixed point · ' + pointLabel(origin)
            : single
              ? 'Try +16, −8 or 125%.'
              : 'Try +16, −8 or 125% per object.')}
      </small>
      {error && (
        <small id={notice} role="alert">
          {error.reason}
        </small>
      )}
      {message?.base === revision && <small role="status">{message.text}</small>}
    </div>
  );
}
