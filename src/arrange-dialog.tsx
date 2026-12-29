import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, X } from 'kubai-icons-react/line';
import type { Board } from './model';
import { planFlowLayout, type FlowLayoutPlan, type FlowLayoutOptions } from './flow-layout';

const directions = [
  ['right', 'Left to right', ArrowRight],
  ['down', 'Top to bottom', ArrowDown],
  ['left', 'Right to left', ArrowLeft],
  ['up', 'Bottom to top', ArrowUp],
] as const;
type Direction = NonNullable<FlowLayoutOptions['direction']>;
export function ArrangeDialog({
  board,
  seeds,
  close,
  applied,
}: {
  board: Board;
  seeds: string[];
  close: () => void;
  applied: (result: FlowLayoutPlan) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [revision, refresh] = useState(board.get);
  const [direction, orient] = useState<Direction>('right');
  const [gap, space] = useState('100');
  const [branchGap, branches] = useState('64');
  const [placement, place] = useState<'find' | 'keep'>();
  const [issue, warn] = useState('');
  const stale = board.get() !== revision;
  function resetApproval() {
    place(undefined);
    warn('');
  }
  const findSpace = placement === 'find';
  const plan = useMemo(
    () =>
      stale
        ? undefined
        : planFlowLayout(board, seeds, {
            direction,
            gap: gap === '' ? NaN : Number(gap),
            branchGap: branchGap === '' ? NaN : Number(branchGap),
            findSpace,
          }),
    [board, seeds, revision, stale, direction, gap, branchGap, findSpace],
  );
  const picture = useMemo(() => {
    if (!plan?.ok || seeds.length > 600) return;
    try {
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(plan.previewSVG());
    } catch {
      return;
    }
  }, [plan, seeds]);
  const conflict = !!plan?.ok && !!plan.overlaps.length;
  const disabled = !plan?.ok || !plan.changed || (conflict && placement !== 'keep');
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  const message = stale
    ? 'The board changed. Refresh and review the layout again.'
    : issue || (plan && !plan.ok ? plan.reason : '');
  const first = plan?.ok && conflict ? revision.shapes.find((s) => s.id === plan.overlaps[0]) : undefined;
  return (
    <dialog
      ref={ref}
      className="pr-insert-step pr-arrange"
      aria-label="Arrange flow"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (stale) {
            refresh(board.get());
            resetApproval();
            return;
          }
          if (!plan?.ok || disabled) return;
          const result = plan.apply({ allowOverlap: placement === 'keep' });
          if (result.ok) applied(plan);
          else warn(result.reason);
        }}
      >
        <header>
          <h2>Arrange flow</h2>
          <button
            type="button"
            className="pr-arrange-reset"
            title="Reset layout options"
            aria-label="Reset layout options"
            onClick={() => {
              orient('right');
              space('100');
              branches('64');
              resetApproval();
            }}
          >
            <RotateCcw trigger="auto" />
          </button>
          <button type="button" aria-label="Close layout" title="Close · Esc" onClick={close}>
            <X trigger="auto" />
          </button>
        </header>
        <div className="pr-step-body">
          <div className="pr-arrange-diagram">
            <div className="pr-step-picture">
              {picture ? (
                <img src={picture} alt="Proposed flow layout" />
              ) : (
                <p>
                  {stale
                    ? 'Preview paused'
                    : plan?.ok
                      ? 'Preview unavailable. Check the dimensions below.'
                      : 'Check the layout settings.'}
                </p>
              )}
            </div>
            {plan?.ok && (
              <div role="status" className="pr-arrange-summary">
                <strong>
                  {seeds.length} layers · {plan.levels}{' '}
                  {direction === 'down' || direction === 'up' ? 'rows' : 'columns'}
                </strong>
                <span>
                  {Math.ceil(plan.bounds.width)} × {Math.ceil(plan.bounds.height)} px
                </span>
              </div>
            )}
          </div>
          <div className="pr-arrange-settings">
            <div role="group" aria-label="Flow direction" className="pr-arrange-direction">
              {directions.map(([id, label, Icon]) => (
                <button
                  type="button"
                  key={id}
                  title={label}
                  aria-label={label}
                  aria-pressed={id === direction}
                  onClick={(e) => {
                    e.currentTarget.focus({ preventScroll: true });
                    orient(id);
                    resetApproval();
                  }}
                >
                  <Icon trigger="auto" aria-hidden="true" />
                </button>
              ))}
            </div>
            <div className="pr-arrange-gaps">
              {(
                [
                  ['Step gap', gap, space],
                  ['Branch gap', branchGap, branches],
                ] as const
              ).map(([label, value, set]) => (
                <label key={label}>
                  {label}
                  <span>
                    <input
                      aria-label={label}
                      inputMode="decimal"
                      type="number"
                      step="any"
                      min={0}
                      max={2000}
                      value={value}
                      aria-invalid={value === '' || Number(value) < 0 || Number(value) > 2000}
                      onChange={(e) => {
                        set(e.target.value);
                        resetApproval();
                      }}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return;
                        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                          e.preventDefault();
                          set(
                            String(
                              Math.min(
                                2000,
                                Math.max(
                                  0,
                                  Number(value) + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1),
                                ),
                              ),
                            ),
                          );
                          resetApproval();
                        }
                      }}
                    />
                    <small>px</small>
                  </span>
                </label>
              ))}
            </div>
            {plan?.ok && (
              <p>
                {plan.changed === 0
                  ? 'Already arranged.'
                  : plan.shifted
                    ? 'Shifted to fit available space.'
                    : 'Keeps the selection centered.'}{' '}
                {plan.returns > 0 ? 'Return links stay connected.' : ''}
              </p>
            )}
          </div>
          {(conflict || findSpace) && (
            <div className="pr-arrange-conflicts">
              {first && plan?.ok && (
                <p role="status">
                  Overlap with {first.text.trim() || first.name || first.kind}
                  {plan.overlaps.length > 1 ? ' and ' + (plan.overlaps.length - 1) + ' more' : ''}
                </p>
              )}
              <div role="group" aria-label="Resolve placement">
                <button
                  type="button"
                  aria-pressed={findSpace}
                  onClick={() => {
                    place(findSpace ? undefined : 'find');
                    warn('');
                  }}
                >
                  {findSpace ? 'Original position' : 'Find space'}
                </button>
                {conflict && (
                  <button
                    type="button"
                    aria-pressed={placement === 'keep'}
                    onClick={() => {
                      place(placement === 'keep' ? undefined : 'keep');
                      warn('');
                    }}
                  >
                    Keep overlap
                  </button>
                )}
              </div>
            </div>
          )}
          {message && <p role="alert">{message}</p>}
        </div>
        <footer>
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button type="submit" disabled={!stale && disabled}>
            {stale ? 'Refresh preview' : 'Apply layout'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
