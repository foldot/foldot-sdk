import { Link2, Unlink } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { measureMatchSize, planMatchSize } from './match-size';
import type { Board, Shape } from './model';

type Axis = 'width' | 'height';
function decimal(text: string) {
  const normalized = text.trim().replace(',', '.');
  return /^(?:[0-9]+[.]?[0-9]*|[.][0-9]+)$/.test(normalized) ? Number(normalized) : NaN;
}

export function SelectionSize({ board, selection }: { board: Board; selection: readonly Shape[] }) {
  const notice = useId();
  const revision = board.get();
  const ids = useMemo(() => selection.map((v) => v.id), [selection]);
  const sizes = useMemo(() => measureMatchSize(board, ids), [board, ids, revision]);
  const [proportional, link] = useState(false);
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
    const value = decimal(draft.text);
    const plan = planMatchSize(board, ids, { axis, reference: { [axis]: value }, proportional });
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

  return (
    <div className="pr-selection-size" role="group" aria-label="Size per object">
      {(['width', 'height'] as const).map((axis) => {
        const value = sizes[axis];
        const text =
          draft?.axis === axis ? draft.text : value === undefined ? '' : String(+value.toFixed(4) || value);
        const invalid = error?.axis === axis;
        return (
          <label key={axis}>
            {axis === 'width' ? 'Width' : 'Height'}
            <input
              type="text"
              inputMode="decimal"
              enterKeyHint="done"
              placeholder="Mixed"
              aria-keyshortcuts={axis === 'width' ? 'Alt+Q' : undefined}
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? notice : undefined}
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
                  const n = decimal(text);
                  if (!Number.isFinite(n)) return;
                  const delta = (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' ? 1 : -1);
                  if (n + delta > 0) edit(axis, String(+(n + delta).toFixed(4)));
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
      {error && (
        <small id={notice} role="alert">
          {error.reason}
        </small>
      )}
      {message?.base === revision && <small role="status">{message.text}</small>}
    </div>
  );
}
