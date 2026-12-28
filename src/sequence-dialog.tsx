import { ArrowDown, ArrowUp, ArrowUpDown, X } from 'kubai-icons-react/line';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { planSequence, validBranchLabel, type SequencePattern, type SequenceOrder } from './sequence';
import { workspaceTone } from './theme';
import { RouteIcon, routes } from './route-controls';
import { FlowLineControls, useFlowLine } from './flow-line-controls';
import type { Board } from './model';
import type { ConnectionRule } from './connections';

const orders: [SequenceOrder, string][] = [
  ['rows', 'Rows'],
  ['columns', 'Columns'],
  ['snake', 'Snake'],
  ['selection', 'Selection order'],
];
export function SequenceDialog({
  board,
  seeds,
  rule,
  theme,
  close,
  applied,
}: {
  board: Board;
  seeds: string[];
  rule?: ConnectionRule;
  theme: 'dark' | 'light';
  close: () => void;
  applied: (ids: string[], preview: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [revision, refresh] = useState(board.get);
  const [order, sort] = useState<SequenceOrder>('rows');
  const [manual, setManual] = useState<string[]>();
  const [pattern, setPattern] = useState<SequencePattern>('chain');
  const [labels, setLabels] = useState(() => new Map<string, string>());
  const [prototype, check] = useState(false);
  const [issue, warn] = useState('');
  const line = useFlowLine(warn);
  const stale = board.get() !== revision;
  const plan = useMemo(
    () =>
      stale
        ? undefined
        : planSequence(board, manual ?? seeds, {
            order: manual ? 'selection' : order,
            ...line.style,
            rule,
            pattern,
            // An invalid field must not reorder the list or lose keyboard focus.
            labels: new Map([...labels].filter(([, text]) => validBranchLabel(text))),
          }),
    [board, revision, seeds, manual, order, line.style, rule, pattern, labels, stale],
  );
  const svg = useMemo(() => {
    if (!plan?.ok || plan.ids.length > 300) return;
    try {
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(plan.previewSVG());
    } catch {
      return;
    }
  }, [plan]);
  const items = useMemo(() => new Map(revision.shapes.map((s) => [s.id, s])), [revision]);
  const ids = plan?.ok ? plan.ids : (manual ?? seeds);
  const surface = useMemo(
    () =>
      workspaceTone(
        ids.flatMap((id) => items.get(id) ?? []),
        theme,
        'auto',
        revision.paper,
      ),
    [items, ids, theme, revision.paper],
  );
  const labelIds = useMemo(() => new Set(plan?.ok ? plan.labelIds : []), [plan]);
  const invalid = Array.from(labelIds).some((id) => !validBranchLabel(labels.get(id) ?? ''));
  const branching = pattern === 'branch' || pattern === 'split-join';
  const merging = pattern === 'merge' || pattern === 'split-join';
  const message = stale
    ? 'The board changed. Refresh before connecting.'
    : issue || (plan && !plan.ok ? plan.reason : '');
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLSelectElement>('[aria-label="Step order"]')?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  function move(i: number, by: number) {
    const to = i + by;
    if (stale || !by || to < 0 || to >= ids.length) return;
    const updated = [...ids];
    updated.splice(to, 0, ...updated.splice(i, 1));
    setManual(updated);
    warn('');
    requestAnimationFrame(() =>
      ref.current?.querySelectorAll<HTMLButtonElement>('.pr-sequence-name')[to]?.focus(),
    );
  }
  function submit() {
    if (stale) {
      refresh(board.get());
      warn('');
      return;
    }
    if (invalid || !plan?.ok || (!plan.added.length && !prototype)) return;
    const result = plan.apply();
    if (!result.ok) warn(result.reason);
    else applied(plan.ids, prototype);
  }
  return (
    <dialog
      className="pr-insert-step pr-arrange pr-sequence"
      ref={ref}
      aria-label="Connect in order"
      data-pattern={pattern}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (!stale && line.keyDown(e)) return;
        if (!e.nativeEvent.isComposing && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          if (!e.repeat) submit();
        }
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <header>
          <h2>Connect in order</h2>
          <button type="button" aria-label="Close sequence" title="Close · Esc" onClick={close}>
            <X trigger="auto" />
          </button>
        </header>
        <div className="pr-step-body">
          <div className="pr-arrange-diagram">
            {seeds.length >= 3 && (
              <div className="pr-sequence-order pr-pattern">
                <select
                  aria-label="Connection pattern"
                  disabled={stale}
                  value={pattern}
                  onChange={(e) => {
                    setPattern(e.target.value as SequencePattern);
                    warn('');
                  }}
                >
                  <option value="chain">Sequence</option>
                  <option value="branch">Branch from first</option>
                  <option value="merge">Merge into last</option>
                  <option value="split-join" disabled={seeds.length < 4}>
                    Branch and rejoin
                  </option>
                </select>
              </div>
            )}
            <div
              className="pr-step-picture"
              data-workspace={surface}
              style={svg ? { backgroundColor: revision.paper ?? 'var(--fd-ui-stage)' } : undefined}
            >
              {svg ? (
                <img src={svg} alt="Proposed connections" />
              ) : (
                <p>
                  {stale
                    ? 'Preview paused'
                    : plan?.ok
                      ? 'Review the step list.'
                      : 'Check the selected steps.'}
                </p>
              )}
            </div>
            {plan?.ok && (
              <div role="status" className="pr-arrange-summary">
                <strong>
                  {ids.length} steps · {plan.added.length} new{' '}
                  {plan.added.length === 1 ? 'connector' : 'connectors'}
                </strong>
                {plan.reused > 0 && <span>{plan.reused} already linked</span>}
              </div>
            )}
            {plan?.ok && plan.other > 0 && (
              <p>Other outgoing links stay in place. The prototype may include branches or loops.</p>
            )}
            <div role="group" aria-label="New connector type" className="pr-sequence-route">
              {routes.map((r) => (
                <button
                  type="button"
                  key={r}
                  aria-pressed={line.routing === r}
                  aria-keyshortcuts={'Alt+' + (r === 'straight' ? 1 : r === 'curve' ? 2 : 3)}
                  onClick={() => line.change({ routing: r })}
                >
                  <RouteIcon route={r} />
                  {r[0].toUpperCase() + r.slice(1)}
                </button>
              ))}
            </div>
            <FlowLineControls line={line} disabled={stale || !!(plan?.ok && !plan.added.length)} />
          </div>
          <div className="pr-arrange-settings">
            <div className="pr-sequence-order">
              <select
                aria-label="Step order"
                disabled={stale}
                value={manual ? 'manual' : order}
                onChange={(e) => {
                  setManual(undefined);
                  sort(e.target.value as SequenceOrder);
                  warn('');
                }}
              >
                {manual && (
                  <option value="manual" disabled>
                    Custom order
                  </option>
                )}
                {orders.map(([key, title]) => (
                  <option key={key} value={key}>
                    {title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label="Reverse order"
                title="Reverse order"
                disabled={stale}
                onClick={() => {
                  setManual([...ids].reverse());
                  warn('');
                }}
              >
                <ArrowUpDown trigger="auto" />
              </button>
            </div>
            {pattern !== 'chain' && (
              <p>
                {pattern === 'merge'
                  ? 'Each step goes to the last card. Preview starts at the first step.'
                  : pattern === 'branch'
                    ? 'The first card links to every other step. Labels become button text.'
                    : 'The first card offers choices. Each path leads to the last card.'}
              </p>
            )}
            <ol aria-label="Step sequence">
              {ids.map((id, i) => {
                const item = items.get(id),
                  label = item?.text.trim() || item?.name || item?.kind || 'Unavailable';
                const role =
                  branching && i === 0 ? 'Start' : merging && i === ids.length - 1 ? 'End' : undefined;
                const showLabel = pattern !== 'chain' && !role;
                const reused = !!plan?.ok && !labelIds.has(id);
                const tooLong = !validBranchLabel(labels.get(id) ?? '');
                return (
                  <li key={id}>
                    <button
                      type="button"
                      className="pr-sequence-name"
                      title={'Start here · ' + label}
                      aria-label={
                        role
                          ? role + ' ' + label + ' · Start with step ' + (i + 1)
                          : 'Start with step ' + (i + 1) + ' · ' + label
                      }
                      aria-current={i === 0 ? 'step' : undefined}
                      onClick={() => {
                        if (i > 0) move(i, -i);
                      }}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
                        e.preventDefault();
                        const step = e.key === 'ArrowUp' ? -1 : 1;
                        if (e.shiftKey) move(i, step);
                        else
                          ref.current
                            ?.querySelectorAll<HTMLButtonElement>('.pr-sequence-name')
                            [i + step]?.focus();
                      }}
                    >
                      <span>{role ?? i + 1}</span>
                      <b>{label}</b>
                    </button>
                    <button
                      type="button"
                      aria-label={'Move step ' + (i + 1) + ' up'}
                      title="Move up · Shift ↑"
                      disabled={stale || !i}
                      onClick={() => move(i, -1)}
                    >
                      <ArrowUp trigger="auto" />
                    </button>
                    <button
                      type="button"
                      aria-label={'Move step ' + (i + 1) + ' down'}
                      title="Move down · Shift ↓"
                      disabled={stale || i === ids.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown trigger="auto" />
                    </button>
                    {showLabel && (
                      <div className="pr-branch-field">
                        {reused ? (
                          <small>Already linked</small>
                        ) : (
                          <>
                            <input
                              type="text"
                              aria-label={'Branch label for ' + label}
                              placeholder="Optional label"
                              value={labels.get(id) ?? ''}
                              disabled={stale}
                              aria-invalid={tooLong}
                              onKeyDown={(e) => {
                                if (
                                  !e.nativeEvent.isComposing &&
                                  e.key === 'Enter' &&
                                  !e.ctrlKey &&
                                  !e.metaKey
                                ) {
                                  e.preventDefault();
                                  const inputs = Array.from(
                                    ref.current!.querySelectorAll<HTMLInputElement>('.pr-branch-field input'),
                                  );
                                  (
                                    inputs[inputs.indexOf(e.currentTarget) + 1] ??
                                    ref.current?.querySelector<HTMLButtonElement>('button[type=submit]')
                                  )?.focus();
                                }
                              }}
                              onChange={(e) => {
                                const updated = new Map(labels);
                                updated.set(id, e.target.value);
                                setLabels(updated);
                                warn('');
                              }}
                            />
                            {tooLong && <p role="alert">Use 25 characters or fewer.</p>}
                          </>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
            <p>Choose a name to start there. Shift + ↑ / ↓ moves a step. Cards stay in place.</p>
          </div>
          {message && (
            <p className="pr-sequence-message" role="alert">
              {message}
            </p>
          )}
        </div>
        <footer>
          <label>
            <input type="checkbox" checked={prototype} onChange={(e) => check(e.target.checked)} />
            Preview prototype next
          </label>
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button
            title="Confirm · Ctrl / ⌘ Enter"
            type="submit"
            disabled={!stale && (invalid || !plan?.ok || (!plan.added.length && !prototype))}
          >
            {stale ? 'Refresh preview' : plan?.ok && !plan.added.length ? 'Preview' : 'Connect'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
