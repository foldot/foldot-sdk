import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, X, GitBranch } from 'kubai-icons-react/line';
import type { Board, Shape } from './model';
import { connectorFlowCandidates, planConnectorFlow, type FlowInsertion } from './insert-flow';
import type { ConnectionRule } from './connections';

function label(s: Shape) {
  const name = s.text.trim() || s.name || s.kind;
  return Array.from(name.replace(/\s+/gu, ' ')).slice(0, 68).join('');
}
function List({
  title,
  options,
  value,
  choose,
  disabled,
}: {
  title: string;
  options: { id: string; name: string }[];
  value: string;
  choose: (id: string) => void;
  disabled: boolean;
}) {
  return (
    <label className="pr-step-name">
      {title}
      <span className="pr-existing-choice">
        <select aria-label={title} value={value} onChange={(e) => choose(e.target.value)} disabled={disabled}>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        <ChevronDown trigger="parent" aria-hidden="true" />
      </span>
    </label>
  );
}

export function FlowDialog({
  board,
  id,
  initialEntry,
  initialPercent = 50,
  rule,
  close,
  inserted,
}: {
  board: Board;
  id: string;
  initialEntry?: string;
  initialPercent?: number;
  rule?: ConnectionRule;
  close: () => void;
  inserted: (p: FlowInsertion) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [revision, refresh] = useState(board.get);
  const ids = useMemo(() => new Map(revision.shapes.map((s) => [s.id, s])), [revision]);
  const edge = ids.get(id);
  const flows = useMemo(() => (edge ? connectorFlowCandidates(revision.shapes, edge) : []), [revision, edge]);
  const [entryId, entry] = useState(initialEntry ?? flows[0]?.entries[0] ?? '');
  const [exitId, exit] = useState('');
  const [percent, position] = useState(initialPercent);
  const [fixed, stay] = useState(false);
  const [issue, warn] = useState('');
  const stale = board.get() !== revision;
  const flow = flows.find((f) => f.entries.includes(entryId));
  const keepPosition = fixed || !flow?.canMove;
  const options = (keys: string[]) =>
    keys.map((key, i) => ({ id: key, name: i + 1 + ' · ' + label(ids.get(key)!) }));
  const plan = useMemo(
    () =>
      stale || !flow
        ? undefined
        : planConnectorFlow(board, id, {
            entryId,
            exitId: exitId || undefined,
            keepPosition,
            percent,
            rule,
          }),
    [board, id, entryId, exitId, keepPosition, percent, rule, stale, flow],
  );
  const picture = useMemo(
    () =>
      plan?.ok ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(plan.previewSVG()) : undefined,
    [plan],
  );
  const value = Math.round(percent * 10) / 10;
  function select(next: string) {
    entry(next);
    exit('');
    warn('');
    stay(false);
  }
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector('select')?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  const message = stale
    ? 'The board changed. Refresh and check the steps again.'
    : issue ||
      (!flow && flows.length
        ? 'That flow is no longer available. Choose another.'
        : plan && !plan.ok
          ? plan.reason
          : '');
  const from = edge?.from && ids.get(edge.from),
    to = edge?.to && ids.get(edge.to);
  return (
    <dialog
      ref={ref}
      className="pr-insert-step pr-insert-flow"
      aria-label="Insert flow"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (stale) {
            refresh(board.get());
            exit('');
            stay(false);
            warn('');
            return;
          }
          if (!plan?.ok) return;
          const result = plan.apply();
          if (result.ok) inserted(plan);
          else warn(result.reason);
        }}
      >
        <header>
          <h2>Insert flow</h2>
          <button type="button" aria-label="Close insert flow" title="Close · Esc" onClick={close}>
            <X trigger="auto" />
          </button>
        </header>
        <div className="pr-step-body">
          {flows.length > 0 && from && to ? (
            <>
              <div className="pr-flow-target">
                <GitBranch trigger="auto" aria-hidden="true" />
                <strong>{label(from)}</strong>
                <ArrowRight trigger="auto" aria-hidden="true" />
                <strong>{label(to)}</strong>
              </div>
              <div className="pr-step-picture">
                {picture ? (
                  <img alt="Preview of the joined flow" src={picture} />
                ) : (
                  <p>{stale ? 'Preview paused' : 'Check the connections below'}</p>
                )}
              </div>
              <div className="pr-flow-controls">
                <List
                  title="Connected flow"
                  options={[
                    ...(!flow ? [{ id: '', name: 'Choose a flow' }] : []),
                    ...flows.map((f, i) => ({
                      id: f.entries[0],
                      name: i + 1 + ' · ' + label(ids.get(f.entries[0])!) + ' · ' + f.ids.length + ' steps',
                    })),
                  ]}
                  value={flow?.entries[0] ?? ''}
                  choose={select}
                  disabled={stale}
                />
                {flow && (
                  <>
                    {flow.entries.length > 1 && (
                      <List
                        title="Start at"
                        options={options(flow.entries)}
                        value={entryId}
                        choose={select}
                        disabled={stale}
                      />
                    )}
                    <List
                      title="Continue from"
                      options={[
                        {
                          id: '',
                          name:
                            flow.exits.length === 0
                              ? 'Choose an exit'
                              : flow.exits.length === 1
                                ? label(ids.get(flow.exits[0])!)
                                : 'All ' + flow.exits.length + ' ends',
                        },
                        ...options(flow.exits.length ? flow.exits : flow.ids).filter(
                          (o) => flow.exits.length !== 1,
                        ),
                      ]}
                      value={exitId}
                      choose={(n) => {
                        exit(n);
                        warn('');
                      }}
                      disabled={stale || flow.exits.length === 1}
                    />
                    <label className="pr-flow-keep">
                      <input
                        type="checkbox"
                        checked={keepPosition}
                        disabled={!flow.canMove || stale}
                        onChange={(e) => {
                          stay(e.target.checked);
                          warn('');
                        }}
                      />
                      Keep positions
                    </label>
                    {!keepPosition && (
                      <label className="pr-step-track">
                        <span>
                          Position along path<output>{value}%</output>
                        </span>
                        <input
                          aria-label="Position along path"
                          type="range"
                          min={5}
                          max={95}
                          step={0.1}
                          value={value}
                          disabled={stale}
                          onChange={(e) => {
                            position(e.target.valueAsNumber);
                            warn('');
                          }}
                          onKeyDown={(e) => {
                            const delta = ['ArrowUp', 'ArrowRight'].includes(e.key)
                              ? 1
                              : ['ArrowDown', 'ArrowLeft'].includes(e.key)
                                ? -1
                                : 0;
                            if (delta) {
                              e.preventDefault();
                              position(Math.max(5, Math.min(95, value + delta * (e.shiftKey ? 0.1 : 1))));
                              warn('');
                            }
                          }}
                        />
                      </label>
                    )}
                  </>
                )}
              </div>
              {plan?.ok && flow && (
                <p role="status">
                  {flow.ids.length} steps · {flow.wires.length} internal{' '}
                  {flow.wires.length === 1 ? 'link' : 'links'} · {plan.outgoing.length}{' '}
                  {plan.outgoing.length === 1 ? 'return' : 'returns'} to {label(to)}.{' '}
                  {plan.shifted ? 'Moved to nearby space. ' : ''}
                  {!flow.canMove ? 'Frame layout stays in place. ' : ''}
                  {exitId && flow.exits.length > 1 ? 'Other ends keep their current behavior. ' : ''}One undo
                  restores the original.
                </p>
              )}
            </>
          ) : (
            <p className="pr-flow-empty">
              No separate flow available. Connect two or more unlocked notes or shapes on this page. One start
              must reach all steps.
            </p>
          )}
          {message && <p role="alert">{message}</p>}
        </div>
        <footer>
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button type="submit" disabled={!stale && !plan?.ok}>
            {stale ? 'Refresh preview' : 'Insert flow'}
            <ArrowRight trigger="auto" />
          </button>
        </footer>
      </form>
    </dialog>
  );
}
