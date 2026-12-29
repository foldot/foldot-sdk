import { X, ZoomIn, ZoomOut } from 'kubai-icons-react/line';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { planConnectorLabels } from './connector-labels';
import type { Board } from './model';
import { workspaceTone } from './theme';

const positions = [
  ['auto', 'Auto', 'Move only overlapping labels.'],
  ['start', 'Start', 'Aim for 25% of the path.'],
  ['center', 'Center', 'Aim for the middle of the path.'],
  ['end', 'End', 'Aim for 75% of the path.'],
] as const;

export function ConnectorLabelDialog({
  board,
  selected,
  page,
  theme,
  close,
}: {
  board: Board;
  selected: string[];
  page: string;
  theme: 'light' | 'dark';
  close: (changed?: number) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [revision, refresh] = useState(board.get);
  const [selectionOnly, scope] = useState(!!selected.length);
  const [index, pick] = useState(0);
  const [includePositioned, include] = useState(false);
  const [before, compare] = useState(false);
  const [zoom, enlarge] = useState(true);
  const [focusId, inspect] = useState<string>();
  const [error, warn] = useState('');
  const stale = revision !== board.get();
  const plan = useMemo(
    () =>
      stale
        ? undefined
        : planConnectorLabels(board, {
            ids: selectionOnly ? selected : undefined,
            page,
            position: positions[index][0],
            includePositioned,
          }),
    [board, selected, revision, page, selectionOnly, index, includePositioned, stale],
  );
  const picture = useMemo(() => {
    if (!plan?.ok || plan.pageSize > 1500) return;
    try {
      return (
        'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(plan.previewSVG({ before, zoom, focusId }))
      );
    } catch {
      return;
    }
  }, [plan, before, revision, zoom, focusId]);
  const message = stale
    ? 'The board changed. Refresh to see the latest routes.'
    : error || (plan && !plan.ok ? plan.reason : '');
  const tone = workspaceTone(revision.shapes, theme, 'auto', revision.paper);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLButtonElement>('.pr-label-positions [aria-pressed="true"]')?.focus({
      preventScroll: true,
    });
    return () => el.close();
  }, []);
  function update() {
    compare(false);
    inspect(undefined);
    warn('');
  }
  return (
    <dialog
      ref={ref}
      className="pr-insert-step pr-arrange pr-label-plan"
      aria-label="Arrange labels"
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (stale) {
            refresh(board.get());
            update();
            return;
          }
          if (!plan?.ok || !plan.moves.length) return;
          const result = plan.apply();
          if (result.ok) close(plan.moves.length);
          else warn(result.reason);
        }}
      >
        <header>
          <h2>Arrange labels</h2>
          <button
            type="button"
            aria-label="Close label arrangement"
            title="Close · Esc"
            onClick={() => close()}
          >
            <X trigger="auto" />
          </button>
        </header>
        <div className="pr-step-body">
          <div className="pr-arrange-diagram">
            <div
              className="pr-step-picture"
              data-workspace={tone}
              style={{ backgroundColor: picture ? (revision.paper ?? 'var(--fd-ui-stage)') : undefined }}
            >
              {picture ? (
                <img src={picture} alt={before ? 'Current connector labels' : 'Proposed connector labels'} />
              ) : (
                <p>{stale ? 'Preview paused' : !plan?.ok ? 'No preview' : 'Preview unavailable'}</p>
              )}
              {picture && (
                <button
                  className="pr-label-zoom"
                  type="button"
                  title={zoom ? 'Show full flow' : 'Zoom to labels'}
                  aria-label={zoom ? 'Show full flow' : 'Zoom to labels'}
                  onClick={() => {
                    inspect(undefined);
                    enlarge(!zoom);
                  }}
                >
                  {zoom ? <ZoomOut trigger="auto" /> : <ZoomIn trigger="auto" />}
                </button>
              )}
            </div>
            {plan?.ok && (
              <div className="pr-arrange-summary" role="status">
                <strong>
                  {plan.moves.length ? plan.moves.length + ' of ' + plan.count + ' to move' : 'No changes'}
                </strong>
                <div role="group" aria-label="Compare positions" className="pr-copy-modes">
                  <button
                    type="button"
                    aria-pressed={before}
                    disabled={!picture}
                    onClick={() => compare(true)}
                  >
                    Before
                  </button>
                  <button
                    type="button"
                    aria-pressed={!before}
                    disabled={!picture}
                    onClick={() => compare(false)}
                  >
                    After
                  </button>
                </div>
              </div>
            )}
          </div>
          <div className="pr-arrange-settings">
            {selected.length > 0 && (
              <div role="group" aria-label="Connectors" className="pr-copy-modes">
                <button
                  type="button"
                  aria-pressed={selectionOnly}
                  onClick={() => {
                    scope(true);
                    update();
                  }}
                >
                  Selection
                </button>
                <button
                  type="button"
                  aria-pressed={!selectionOnly}
                  onClick={() => {
                    scope(false);
                    update();
                  }}
                >
                  This page
                </button>
              </div>
            )}
            <div role="group" aria-label="Preferred position" className="pr-label-positions">
              {positions.map(([id, name, hint], i) => (
                <button
                  key={id}
                  type="button"
                  title={hint}
                  aria-pressed={i === index}
                  onClick={() => {
                    pick(i);
                    update();
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <p>{positions[index][2]}</p>
            <label>
              <input
                type="checkbox"
                checked={includePositioned}
                onChange={(e) => {
                  include(e.target.checked);
                  update();
                }}
              />
              Include positioned labels
            </label>
            {plan?.ok && plan.moves.length > 0 && (
              <div className="pr-label-moves" role="group" aria-label="Position changes">
                {plan.moves.slice(0, 60).map((row) => (
                  <button
                    type="button"
                    key={row.id}
                    disabled={!picture}
                    aria-pressed={focusId === row.id}
                    title={row.text}
                    onClick={() => {
                      enlarge(true);
                      inspect(focusId === row.id ? undefined : row.id);
                    }}
                  >
                    <span>{row.text}</span>
                    <b>
                      {row.from}% → {row.to}%
                    </b>
                  </button>
                ))}
                {plan.moves.length > 60 && <p>{plan.moves.length - 60} more labels will move.</p>}
              </div>
            )}
            {plan?.ok && (plan.locked.length > 0 || plan.positioned.length > 0) && (
              <p>
                {[
                  plan.locked.length ? plan.locked.length + ' locked' : '',
                  plan.positioned.length ? plan.positioned.length + ' already positioned' : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </div>
          {plan?.ok && !!plan.unresolved.length && (
            <div className="pr-arrange-conflicts" role="status">
              <p>
                {plan.unresolved.length} still overlap. Check{' '}
                {plan.unresolved
                  .slice(0, 3)
                  .map((row) => '“' + row.text + '”')
                  .join(', ')}
                {plan.unresolved.length > 3 ? ' and ' + (plan.unresolved.length - 3) + ' more' : ''}.
              </p>
            </div>
          )}
          {message && <p role="alert">{message}</p>}
        </div>
        <footer>
          <button type="button" onClick={() => close()}>
            Cancel
          </button>
          <button type="submit" disabled={!stale && (!plan?.ok || !plan.moves.length)}>
            {stale ? 'Refresh preview' : 'Apply positions'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
