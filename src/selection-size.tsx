import { Link2, Unlink } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { measureMatchSize, planMatchSize } from './match-size';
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

export function SelectionSize({ board, selection }: { board: Board; selection: readonly Shape[] }) {
  const notice = useId();
  const hint = useId();
  const revision = board.get();
  const ids = useMemo(() => selection.map((v) => v.id), [selection]);
  const sizes = useMemo(() => measureMatchSize(board, ids), [board, ids, revision]);
  const single = selection.length === 1;
  const [proportional, link] = useState(single && selection[0].kind === 'image');
  const [draft, write] = useState<{ axis: Axis; text: string; base: typeof revision }>();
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
    if (draft.base !== board.get()) {
      warn({ axis, reason: 'The board changed. Check the sizes and enter a new value.' });
      return;
    }
    const reference = adjustment(draft.text, axis);
    if (!reference) {
      warn({ axis, reason: 'Enter a size or an adjustment like +16, −8 or 125%.' });
      return;
    }
    const plan = planMatchSize(board, ids, { axis, reference, proportional });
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

  const pending = single && draft && draft.base === revision ? draft : undefined;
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
        {proportional ? <Link2 /> : <Unlink />}
      </button>
      <small className="pr-size-tip" id={hint}>
        {estimate?.label ?? (single ? 'Try +16, −8 or 125%.' : 'Try +16, −8 or 125% per object.')}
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
