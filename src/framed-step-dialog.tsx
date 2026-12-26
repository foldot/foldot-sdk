import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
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
}: {
  plan: FramedPlan;
  rule?: ConnectionRule;
  close: (added?: boolean) => void;
  retry: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const submit = useRef<HTMLButtonElement>(null);
  const stale = !plan.current();
  const [page, setPage] = useState(!plan.canGrow);
  const [error, report] = useState('');
  const [accepted, accept] = useState(false);
  const overlap = !page && !!plan.overlaps.length;
  const required = overlap && !accepted;
  const preview = useMemo(() => {
    if (stale || plan.pageSize > 1000) return;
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
    (submit.current?.disabled ? el.querySelector('input') : submit.current)?.focus({ preventScroll: true });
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
            <X />
          </button>
        </header>
        <div className="pr-step-body">
          <div className="pr-step-picture">
            {preview ? (
              <img src={preview} alt={page ? 'New step on the page' : 'New step inside the expanded frame'} />
            ) : (
              <p>{stale ? 'Preview paused' : 'Preview unavailable for this board.'}</p>
            )}
          </div>
          <div className="pr-growth-details">
            <p>
              The next step extends beyond <strong>{plan.frame}</strong>.
            </p>
            <div role="group" aria-label="Step placement" className="pr-growth-choice">
              <button
                type="button"
                disabled={stale || !plan.canGrow}
                aria-pressed={!page}
                onClick={() => choose(false)}
              >
                Expand frame
              </button>
              <button type="button" disabled={stale} aria-pressed={page} onClick={() => choose(true)}>
                Place on page
              </button>
            </div>
            {!plan.canGrow && <small data-warning="">{plan.reason}</small>}
            {page ? (
              <p role="status">This step will stay outside the frame and its presentation.</p>
            ) : (
              <div className="pr-growth-list" role="status">
                {plan.frames.map((f) => (
                  <div key={f.id}>
                    <span title={f.name}>{f.name}</span>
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
            {stale ? 'Review again' : page ? 'Add to page' : 'Expand and add'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
