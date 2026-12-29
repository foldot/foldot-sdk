import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, X } from 'kubai-icons-react/line';
import type { ConnectionRule } from './connections';
import { RoutePointChoice } from './route-point-choice';
import type { RoutePointMode } from './step-route';
import type { Board } from './model';
import { planStepMove, stepDestinations } from './move-step';
import type { Shape } from './contract';

export function MoveStepDialog({
  board,
  stepId,
  edgeId,
  initialPercent,
  rule,
  close,
}: {
  board: Board;
  stepId: string;
  edgeId?: string;
  initialPercent?: number;
  rule?: ConnectionRule;
  close: (moved?: Shape) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [routePoints, setRoutePoints] = useState<RoutePointMode>('keep');
  const [revision, refresh] = useState(() => board.get());
  const destinations = useMemo(
    () => stepDestinations(revision.shapes, stepId, { routePoints: 'keep' }),
    [revision, stepId],
  );
  const [selected, choose] = useState(() => edgeId ?? destinations[0]?.edgeId ?? '');
  const [percent, position] = useState(initialPercent ?? 50);
  const [slot, setSlot] = useState<number>();
  const [issue, warn] = useState('');
  const stale = revision !== board.get();
  const line = destinations.find((d) => d.edgeId === selected);
  const plan = useMemo(
    () =>
      stale || !line
        ? undefined
        : planStepMove(board, stepId, selected, { percent, slot, rule, routePoints }),
    [board, revision, stale, line, stepId, selected, percent, slot, rule, routePoints],
  );
  const picture = useMemo(
    () =>
      plan?.ok ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(plan.previewSVG()) : undefined,
    [plan],
  );
  const step = revision.shapes.find((s) => s.id === stepId);
  const message = stale
    ? 'The board changed. Refresh to check the route again.'
    : issue ||
      (!line
        ? destinations.length
          ? 'Choose a different connection.'
          : 'No available connections. Check for locked steps or extra branches.'
        : plan && !plan.ok
          ? plan.reason
          : '');
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.querySelector('select')?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  const gaps = plan?.ok ? plan.layout : undefined;
  const route =
    plan?.ok && line
      ? [line.from, plan.card.text.trim() || plan.card.name || plan.card.kind, line.to].join(' → ')
      : '';
  const oldPath = plan?.ok
    ? [plan.edges[0].from, plan.edges[0].to]
        .map((id) => {
          const node = plan.preview.find((s) => s.id === id)!;
          return node.text.trim() || node.name || node.kind;
        })
        .join(' → ')
    : '';
  return (
    <dialog
      className="pr-insert-step pr-move-step"
      data-points={plan?.points ? '' : undefined}
      ref={dialog}
      aria-label="Move step"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key !== 'Enter') return;
        if (e.nativeEvent.isComposing || e.repeat) {
          e.preventDefault();
          return;
        }
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          dialog.current?.querySelector('form')?.requestSubmit();
        }
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (stale) {
            refresh(board.get());
            setRoutePoints('keep');
            setSlot(undefined);
            warn('');
            dialog.current?.querySelector<HTMLButtonElement>('footer button')?.focus();
            return;
          }
          if (!plan?.ok) return;
          const result = plan.apply();
          if (!result.ok) {
            warn(result.reason);
            return;
          }
          close(plan.preview.find((s) => s.id === stepId));
        }}
      >
        <header>
          <h2>Move step</h2>
          <button type="button" aria-label="Close move step" title="Close · Esc" onClick={() => close()}>
            <X trigger="auto" aria-hidden="true" />
          </button>
        </header>
        <div className="pr-step-body">
          <label className="pr-step-name">
            <span className="pr-move-name" title={step?.text}>
              Move <strong>{step?.text.trim() || step?.name || step?.kind}</strong> onto
            </span>
            <span className="pr-existing-choice">
              <select
                aria-label="Destination connection"
                disabled={stale || !destinations.length}
                value={line?.edgeId ?? ''}
                onChange={(e) => {
                  choose(e.currentTarget.value);
                  setRoutePoints('keep');
                  warn('');
                  position(50);
                  setSlot(undefined);
                }}
              >
                {!line && (
                  <option value="" disabled>
                    Choose a connection
                  </option>
                )}
                {destinations.map((d, i) => (
                  <option key={d.edgeId} value={d.edgeId}>
                    {i + 1}. {d.label && d.label + ' · '}
                    {d.from} → {d.to}
                  </option>
                ))}
              </select>
              <ChevronDown trigger="parent" aria-hidden="true" />
            </span>
          </label>
          {picture && (
            <div className="pr-step-picture">
              <img src={picture} alt="New path and reconnected steps" />
            </div>
          )}
          {plan?.ok && gaps?.slots !== 1 && (
            <label className="pr-step-track">
              <span>
                Position from start{' '}
                <output>{gaps ? gaps.slot + ' of ' + gaps.slots : Math.round(percent) + '%'}</output>
              </span>
              <input
                type="range"
                aria-label="Position from start"
                min={gaps ? 1 : 5}
                max={gaps?.slots ?? 95}
                step={1}
                value={gaps?.slot ?? Math.round(percent)}
                onChange={(e) => {
                  const value = e.currentTarget.valueAsNumber;
                  if (gaps) setSlot(value);
                  else position(value);
                  warn('');
                }}
              />
            </label>
          )}
          {slot !== undefined && !plan?.ok && !stale && (
            <button
              type="button"
              onClick={() => {
                setSlot(undefined);
                warn('');
              }}
            >
              Reset position
            </button>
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
          {message ? (
            <p role="alert">{message}</p>
          ) : (
            <p>
              <strong className="pr-step-summary" title={route}>
                {route}
              </strong>
              Reconnect {oldPath}.
              {plan?.ok && !!plan.redirects && ' Three prototype buttons will follow the new route.'}
            </p>
          )}
        </div>
        <footer>
          <button type="button" onClick={() => close()}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={!stale && !plan?.ok}
            aria-keyshortcuts="Control+Enter Meta+Enter"
            title="Confirm · Ctrl/⌘ Enter"
          >
            {stale ? 'Refresh preview' : 'Move step'}
            <ArrowRight trigger="auto" aria-hidden="true" />
          </button>
        </footer>
      </form>
    </dialog>
  );
}
