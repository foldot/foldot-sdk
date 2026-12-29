import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { StepOrder } from './step-layout';
import { PlacementPreview } from './placement-preview';
import { X } from 'kubai-icons-react/line';
import type { ConnectionRule } from './connections';
import type { planFramedStep } from './framed-step';

export type FramedPlan = Extract<ReturnType<typeof planFramedStep>, { ok: true }>;
const dimensions = ({ width, height }: { width: number; height: number }) =>
  [width, height].map((n) => +n.toFixed(2)).join(' × ');

export function FramedStepDialog({
  plan,
  rule,
  close,
  retry,
  reorder,
}: {
  plan: FramedPlan;
  rule?: ConnectionRule;
  close: (added?: boolean) => void;
  retry: () => void;
  reorder: (order: StepOrder) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const submit = useRef<HTMLButtonElement>(null);
  const stale = !plan.current();
  const { layout } = plan;
  const [page, setPage] = useState(!plan.canGrow && !layout);
  const [error, report] = useState('');
  const [accepted, accept] = useState(false);
  const overlap = !page && plan.canGrow && !!plan.overlaps.length;
  const required = !page && (!plan.canGrow || (overlap && !accepted));
  const expand = plan.frames.some((f) => !f.derived);
  const preview = useMemo(() => {
    if (stale || plan.pageSize > 1000 || (!page && !plan.canGrow)) return;
    try {
      const svg = plan.previewSVG(page);
      if (svg) return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    } catch {
      return;
    }
  }, [stale, page, plan]);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    (submit.current?.disabled ? el.querySelector<HTMLElement>('input,select') : submit.current)?.focus({
      preventScroll: true,
    });
    return () => el.close();
  }, []);
  function choose(value: boolean) {
    setPage(value);
    report('');
    accept(false);
  }
  function confirm() {
    if (stale) return retry();
    if (required) return;
    const result = plan.apply(page ? 'page' : 'frame', rule, accepted);
    if (result.ok) close(true);
    else report(result.reason);
  }
  return (
    <dialog
      ref={dialog}
      className="pr-insert-step pr-frame-step"
      aria-label="Continue the flow"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing || e.repeat) {
          if (e.key === 'Enter') e.preventDefault();
          return;
        }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          confirm();
        }
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          confirm();
        }}
      >
        <header>
          <h2>Continue the flow</h2>
          <button type="button" aria-label="Close placement" title="Close · Esc" onClick={() => close()}>
            <X trigger="auto" />
          </button>
        </header>
        <div className="pr-step-body">
          <div className="pr-step-picture">
            {preview ? (
              layout && !page && plan.placed ? (
                <PlacementPreview
                  image={preview}
                  alt="Proposed auto layout"
                  preview={plan.viewport}
                  bounds={plan.placed}
                  background={plan.background}
                />
              ) : (
                <img
                  src={preview}
                  alt={page ? 'New step on the page' : 'New step inside the expanded frame'}
                />
              )
            ) : (
              <p>
                {stale
                  ? 'Preview paused'
                  : !page && !plan.canGrow
                    ? 'Try another position.'
                    : 'Preview unavailable for this board.'}
              </p>
            )}
          </div>
          <div className="pr-growth-details">
            {layout ? (
              <p className="pr-growth-title" title={plan.frame}>
                {layout.mode === 'horizontal'
                  ? 'Horizontal'
                  : layout.mode === 'vertical'
                    ? 'Vertical'
                    : 'Grid'}{' '}
                · <strong>{plan.frame}</strong>
              </p>
            ) : (
              <p>
                The next step extends beyond <strong>{plan.frame}</strong>.
              </p>
            )}
            <div role="group" aria-label="Step placement" className="pr-growth-choice">
              <button
                type="button"
                disabled={stale || (!layout && !plan.canGrow)}
                aria-pressed={!page}
                onClick={() => choose(false)}
              >
                {layout ? 'Auto layout' : 'Expand frame'}
              </button>
              <button type="button" disabled={stale} aria-pressed={page} onClick={() => choose(true)}>
                Place on page
              </button>
            </div>
            {layout && !page && (
              <label className="pr-growth-order">
                Position
                <select
                  aria-label="Position"
                  disabled={stale}
                  value={layout.order}
                  onChange={(e) => {
                    accept(false);
                    report('');
                    reorder(e.target.value as StepOrder);
                  }}
                >
                  <option value="after">After selected step</option>
                  <option value="before">Before selected step</option>
                  <option value="end">At end</option>
                </select>
              </label>
            )}
            {!plan.canGrow && (!page || !layout) && (
              <small role="alert" data-warning="">
                {plan.reason}
              </small>
            )}
            {page ? (
              <p role="status">This page layer will stay out of the frame’s presentation.</p>
            ) : (
              <div className="pr-growth-list" role="status">
                {layout && plan.canGrow && (
                  <div className="pr-growth-slot">
                    <span>
                      Step {layout.slot} of {layout.slots}
                    </span>
                    <span>
                      {layout.reflow
                        ? layout.reflow + (layout.reflow === 1 ? ' layer affected' : ' layers affected')
                        : 'No other steps move'}
                    </span>
                  </div>
                )}
                {plan.canGrow &&
                  plan.frames.map((f) => (
                    <div key={f.id}>
                      <span title={f.name}>
                        {f.name}
                        {f.derived ? ' · Auto size' : ''}
                      </span>
                      <strong>
                        {dimensions(f.before)} → {dimensions(f.after)}
                      </strong>
                    </div>
                  ))}
              </div>
            )}
            {overlap && (
              <label className="pr-growth-overlap">
                <input
                  type="checkbox"
                  checked={accepted}
                  disabled={stale}
                  onChange={(e) => accept(e.target.checked)}
                />
                <span>
                  Allow overlap with {plan.overlaps[0].name}
                  {plan.overlaps.length > 1 ? ' and ' + (plan.overlaps.length - 1) + ' more' : ''}
                </span>
              </label>
            )}
            {(error || stale) && (
              <p role="alert">{stale ? 'The board changed. Check the starting step again.' : error}</p>
            )}
          </div>
        </div>
        <footer>
          <button type="button" onClick={() => close()}>
            Cancel
          </button>
          <button ref={submit} type="submit" disabled={!stale && required} title="Confirm · Ctrl/⌘ Enter">
            {stale
              ? 'Review again'
              : page
                ? 'Add to page'
                : layout && !expand
                  ? 'Add step'
                  : 'Expand and add'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
