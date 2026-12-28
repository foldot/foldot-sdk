import { ChevronDown, X } from 'kubai-icons-react/line';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { alignmentUnits } from './alignment';
import { planMatchSize, type MatchSizeOptions } from './match-size';
import type { Board } from './model';
import { workspaceTone } from './theme';

const modes = [
  ['both', 'Both'],
  ['width', 'Width'],
  ['height', 'Height'],
] as const;
const show = (n?: number) => (n === undefined ? '' : String(+n.toFixed(4)));
const numeric = (s: string) => (s.trim() ? Number(s) : NaN);

export function MatchSizeDialog({
  board,
  seeds,
  keyId,
  theme,
  close,
}: {
  board: Board;
  seeds: string[];
  keyId?: string;
  theme: 'light' | 'dark';
  close: (changed?: number) => void;
}) {
  const errorId = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const [revision, refresh] = useState(board.get);
  const stale = revision !== board.get();
  const [mode, pick] = useState<NonNullable<MatchSizeOptions['axis']>>('both');
  const [source, setSource] = useState(keyId ? 'key:' + keyId : 'largest');
  const [amounts, setAmounts] = useState({ add: '0', subtract: '0', scale: '100' });
  const operation = source === 'add' || source === 'subtract' || source === 'scale' ? source : undefined;
  const amount = operation ? numeric(amounts[operation]) : NaN;
  const invalidAmount = !Number.isFinite(amount) || amount < 0 || (operation === 'scale' && amount === 0);
  const [custom, change] = useState({ width: '', height: '' });
  const [before, compare] = useState(false);
  const [gaps, space] = useState<boolean>();
  const [ratio, scale] = useState(false);
  const [error, warn] = useState('');
  const scope = useMemo(() => alignmentUnits(revision.shapes, seeds), [revision, seeds]);
  const plan = useMemo(() => {
    if (stale) return;
    if (operation && invalidAmount)
      return {
        ok: false as const,
        reason: operation === 'scale' ? 'Enter a positive percentage.' : 'Enter a nonnegative amount.',
      };
    return planMatchSize(board, seeds, {
      axis: mode,
      reference:
        operation === 'scale'
          ? { scale: amount / 100 }
          : operation
            ? { delta: operation === 'add' ? amount : -amount }
            : source === 'largest' || source === 'smallest'
              ? source
              : source === 'custom'
                ? { width: numeric(custom.width), height: numeric(custom.height) }
                : { keyId: source.slice(4) },
      proportional: mode !== 'both' && ratio,
      keepGaps: gaps,
    });
  }, [revision, board, seeds, mode, source, custom, ratio, gaps, stale, operation, invalidAmount, amount]);
  const picture = useMemo(() => {
    if (!plan?.ok || plan.pageSize > 1500) return;
    try {
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(plan.previewSVG(before));
    } catch {
      return;
    }
  }, [plan, before]);
  const message = stale
    ? 'The board changed. Refresh and review the sizes again.'
    : error || (plan && !plan.ok ? plan.reason : '');
  const tone = workspaceTone(revision.shapes, theme, 'auto', revision.paper);
  const values =
    source === 'custom'
      ? custom
      : { width: plan?.ok ? show(plan.width) : '', height: plan?.ok ? show(plan.height) : '' };
  const update = () => {
    compare(false);
    warn('');
  };
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector('select')?.focus({ preventScroll: true });
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="pr-insert-step pr-arrange pr-repeat pr-match-size"
      aria-label="Match size"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing && e.key === 'Enter') e.preventDefault();
      }}
      onPaste={(e) => e.stopPropagation()}
      onCopy={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (stale) {
            refresh(board.get());
            space(undefined);
            update();
            return;
          }
          if (!plan?.ok || !plan.changed.length) return;
          const result = plan.apply();
          if (result.ok) close(plan.changed.length);
          else warn(result.reason);
        }}
      >
        <header>
          <h2>Match size</h2>
          <button type="button" aria-label="Close match size" title="Close · Esc" onClick={() => close()}>
            <X trigger="auto" />
          </button>
        </header>
        <div className="pr-step-body">
          <div className="pr-arrange-diagram">
            <div
              className="pr-step-picture"
              data-workspace={picture ? tone : undefined}
              style={{ backgroundColor: picture ? (revision.paper ?? 'var(--fd-ui-stage)') : undefined }}
            >
              {picture ? (
                <img src={picture} alt={before ? 'Current sizes' : 'Proposed sizes'} />
              ) : (
                <p>
                  {stale
                    ? 'Preview paused'
                    : !plan?.ok
                      ? 'Check the dimensions.'
                      : 'Large selection · preview unavailable'}
                </p>
              )}
            </div>
            <div className="pr-arrange-summary">
              <strong role="status">
                {plan?.ok
                  ? plan.changed.length
                    ? plan.changed.length === 1
                      ? '1 layer to change'
                      : plan.changed.length + ' layers to change'
                    : operation
                      ? 'No size change'
                      : 'Already matched'
                  : ''}
              </strong>
              <div role="group" aria-label="Compare sizes" className="pr-copy-modes">
                <button type="button" disabled={!picture} aria-pressed={before} onClick={() => compare(true)}>
                  Before
                </button>
                <button
                  type="button"
                  disabled={!picture}
                  aria-pressed={!before}
                  onClick={() => compare(false)}
                >
                  After
                </button>
              </div>
            </div>
            {plan?.ok && (
              <p className="pr-match-hint">
                {plan.keepGaps
                  ? source.startsWith('key:')
                    ? 'The key object stays in place.'
                    : 'The first edge stays in place.'
                  : 'Each object keeps its center.'}
              </p>
            )}
          </div>
          <div className="pr-arrange-settings">
            <label className="pr-match-source">
              Match to
              <span className="pr-existing-choice">
                <select
                  aria-label="Match to"
                  value={source}
                  onChange={(e) => {
                    const next = e.currentTarget.value;
                    if (next === 'custom' && !operation) change(values);
                    setSource(next);
                    update();
                  }}
                >
                  <option value="largest">Largest dimensions</option>
                  <option value="smallest">Smallest dimensions</option>
                  {scope.ok && (
                    <optgroup label="Key object">
                      {scope.units.map((unit, i) => {
                        const s = unit[0];
                        return (
                          <option key={s.id} value={'key:' + s.id}>
                            {i + 1}. {unit.length > 1 ? 'Group · ' : ''}
                            {(s.name || s.text.trim() || s.kind).replace(/\s+/g, ' ').slice(0, 72)}
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                  <option value="custom">Custom size</option>
                  <optgroup label="Relative to each object">
                    <option value="add">Add to each</option>
                    <option value="subtract">Subtract from each</option>
                    <option value="scale">Scale each</option>
                  </optgroup>
                </select>
                <ChevronDown trigger="parent" aria-hidden="true" />
              </span>
            </label>
            <div className="pr-copy-modes pr-match-modes" role="group" aria-label="Match dimensions">
              {modes.map(([axis, name]) => (
                <button
                  type="button"
                  key={axis}
                  aria-pressed={axis === mode}
                  onClick={() => {
                    pick(axis);
                    update();
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <div className="pr-arrange-gaps">
              {operation ? (
                <label className="pr-adjust-amount">
                  {operation === 'scale' ? 'Scale percentage' : 'Amount per object'}
                  <span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      aria-label={operation === 'scale' ? 'Scale percentage' : 'Amount per object'}
                      aria-invalid={invalidAmount || (!!plan && !plan.ok)}
                      aria-describedby={message ? errorId : undefined}
                      value={amounts[operation]}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => {
                        setAmounts({ ...amounts, [operation]: e.currentTarget.value });
                        update();
                      }}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
                        e.preventDefault();
                        const step = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1);
                        setAmounts({ ...amounts, [operation]: show(Math.max(0, (amount || 0) + step)) });
                        update();
                      }}
                    />
                    <small>{operation === 'scale' ? '%' : 'px'}</small>
                  </span>
                </label>
              ) : (
                (['width', 'height'] as const).map((axis) => {
                  const enabled = mode === 'both' || mode === axis;
                  const current = values[axis];
                  const number = numeric(current);
                  const invalid =
                    enabled &&
                    source === 'custom' &&
                    (!Number.isFinite(number) || number <= 0 || number >= 1e8);
                  const name = axis === 'width' ? 'Width' : 'Height';
                  const set = (v: string) => {
                    setSource('custom');
                    change({ ...values, [axis]: v });
                    update();
                  };
                  return (
                    <label key={axis}>
                      {name}
                      <span>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          inputMode="decimal"
                          disabled={!enabled}
                          placeholder={ratio ? 'Auto' : 'Keep'}
                          value={enabled ? current : ''}
                          aria-invalid={invalid}
                          aria-describedby={invalid && message ? errorId : undefined}
                          aria-label={name}
                          onChange={(e) => set(e.currentTarget.value)}
                          onKeyDown={(e) => {
                            if (e.nativeEvent.isComposing || !['ArrowUp', 'ArrowDown'].includes(e.key))
                              return;
                            e.preventDefault();
                            set(
                              show(
                                Math.max(
                                  1,
                                  (number || 0) + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1),
                                ),
                              ),
                            );
                          }}
                        />
                        {enabled && <small>px</small>}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
            <div className="pr-match-checks">
              {mode !== 'both' && (
                <label>
                  <input
                    type="checkbox"
                    checked={ratio}
                    onChange={(e) => {
                      scale(e.currentTarget.checked);
                      update();
                    }}
                  />
                  Keep proportions
                </label>
              )}
              {plan?.ok && plan.layout && (
                <label>
                  <input
                    type="checkbox"
                    checked={plan.keepGaps}
                    onChange={(e) => {
                      space(e.currentTarget.checked);
                      update();
                    }}
                  />
                  Keep gaps
                </label>
              )}
            </div>
          </div>
          {message && (
            <p role="alert" id={errorId}>
              {message}
            </p>
          )}
          {plan?.ok && plan.overlap && (
            <p className="pr-copy-warning" role="status">
              This size creates a new overlap.
            </p>
          )}
          {plan?.ok && plan.overflow && (
            <p className="pr-copy-warning">Some objects extend beyond the frame.</p>
          )}
        </div>
        <footer>
          <button type="button" onClick={() => close()}>
            Cancel
          </button>
          <button type="submit" disabled={!stale && (!plan?.ok || !plan.changed.length)}>
            {stale ? 'Refresh preview' : 'Apply sizes'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
