import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { X } from 'kubai-icons-react/line';
import { RoutePointChoice } from './route-point-choice';
import type { RoutePointMode } from './step-route';
import type { Board } from './model';
import type { Shape } from './contract';
import type { ConnectionRule } from './connections';
import { planStepRemoval } from './remove-step';

const title = (s: Shape) => s.text.trim() || s.name || s.kind;

export function RemoveStepDialog({
  board,
  stepId,
  rule,
  close,
}: {
  board: Board;
  stepId: string;
  rule?: ConnectionRule;
  close: (targetId?: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [routePoints, setRoutePoints] = useState<RoutePointMode>('keep');
  const [revision, refresh] = useState(() => board.get());
  const [warning, warn] = useState('');
  const stale = revision !== board.get();
  const plan = useMemo(
    () => (stale ? undefined : planStepRemoval(board, stepId, { rule, routePoints })),
    [board, revision, stepId, rule, stale, routePoints],
  );
  const image = useMemo(
    () =>
      plan?.ok ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(plan.previewSVG()) : undefined,
    [plan],
  );
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.querySelector<HTMLButtonElement>('footer button')?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  const issue = stale
    ? 'The board changed. Check the latest connection before removing a step.'
    : warning || (plan && !plan.ok ? plan.reason : '');
  return (
    <dialog
      data-points={plan?.points ? '' : undefined}
      ref={dialog}
      className="pr-insert-step pr-remove-step"
      aria-label="Remove and reconnect"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.repeat)) e.preventDefault();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (stale) {
            warn('');
            refresh(board.get());
            setRoutePoints('keep');
            dialog.current?.querySelector<HTMLButtonElement>('footer button')?.focus({ preventScroll: true });
            return;
          }
          if (!plan?.ok) return;
          const result = plan.apply();
          if (!result.ok) warn(result.reason);
          else close(plan.target.id);
        }}
      >
        <header>
          <h2>Remove and reconnect</h2>
          <button type="button" aria-label="Close preview" title="Close · Esc" onClick={() => close()}>
            <X trigger="auto" aria-hidden="true" />
          </button>
        </header>
        <div className="pr-step-body">
          {plan?.ok && (
            <>
              <div className="pr-removal-label">
                Remove <strong>{title(plan.step)}</strong> and connect <strong>{title(plan.source)}</strong>{' '}
                to <strong>{title(plan.target)}</strong>?
              </div>
              <div className="pr-step-picture">
                <img src={image} alt="Preview of the reconnected path" />
              </div>
              <p>
                {plan.detachedScreen
                  ? 'The prototype button will skip this screen. Its artwork stays on the canvas.'
                  : 'Keep the first line’s style and the last line’s arrowhead.'}{' '}
                Undo restores the step and both lines.
              </p>
            </>
          )}
          {plan?.points && (
            <RoutePointChoice
              points={plan.points}
              change={(mode) => {
                setRoutePoints(mode);
                warn('');
              }}
            />
          )}
          {issue && <p role="alert">{issue}</p>}
        </div>
        <footer>
          <button type="button" onClick={() => close()}>
            Cancel
          </button>
          <button type="submit" disabled={!stale && !plan?.ok}>
            {stale ? 'Refresh preview' : 'Remove step'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
