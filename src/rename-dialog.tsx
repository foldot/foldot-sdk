import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ArrowRight as MoveRight, X } from 'kubai-icons-react/line';
import { layerTitle, planLayerNames, type LayerNameOptions } from './layer-names';
import type { Board } from './model';

const tokens = [
  ['Name', '{name}'],
  ['Number', '{nn}'],
  ['Type', '{type}'],
  ['Text', '{text}'],
  ['Frame', '{parent}'],
] as const;

export function RenameDialog({
  board,
  seeds,
  close,
}: {
  board: Board;
  seeds: string[];
  close: (changed?: number) => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const notice = useId();
  const [base, refresh] = useState(board.get);
  const [reverse, flip] = useState(false);
  const [restart, restartInFrame] = useState(false);
  const [order, sort] = useState<NonNullable<LayerNameOptions['order']>>('rows');
  const [start, first] = useState('1');
  const [replace, switchMode] = useState(false);
  const [term, find] = useState('');
  const [replacement, substitute] = useState('');
  const [pattern, format] = useState(() => {
    const only = seeds.length === 1 && base.shapes.find((s) => s.id === seeds[0]);
    return only ? layerTitle(only) : 'Layer {nn}';
  });
  const [error, warn] = useState('');
  const [limit, more] = useState(100);
  const stale = base !== board.get();
  const ids = useMemo(() => new Map(base.shapes.map((s) => [s.id, s])), [base]);
  const multiFrame = new Set(seeds.map((id) => ids.get(id)?.parent)).size > 1;
  const plan = useMemo(() => {
    if (stale || (replace && !term)) return;
    const strategy = replace
      ? { find: term, replacement }
      : { pattern, start: start.trim() ? Number(start) : NaN, restartPerParent: restart && multiFrame };
    return planLayerNames(board, seeds, { ...strategy, order, reverse });
  }, [
    base,
    seeds,
    board,
    stale,
    replace,
    term,
    replacement,
    pattern,
    order,
    start,
    restart,
    multiFrame,
    reverse,
  ]);
  useLayoutEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useLayoutEffect(() => {
    input.current?.select();
  }, [replace]);
  const invalidStart = !start.trim() || !Number.isSafeInteger(Number(start)) || Number(start) < 0;
  const message = stale
    ? 'The board changed. Refresh to review the latest layer names.'
    : error || (plan && !plan.ok ? plan.reason : '');
  function insert(token: string) {
    const el = input.current!;
    const pos = el.selectionStart ?? pattern.length;
    const result = pattern.slice(0, pos) + token + pattern.slice(el.selectionEnd ?? pos);
    format(result);
    el.focus();
    requestAnimationFrame(() => el.setSelectionRange(pos + token.length, pos + token.length));
  }
  const changes = plan?.ok ? plan.changed : 0;
  const lost = plan?.ok ? plan.motion.reduce((n, pair) => n + pair.lost, 0) : 0;
  const warning = !!(plan?.ok && (lost || plan.duplicates));
  return (
    <dialog
      ref={modal}
      className="pr-insert-step pr-arrange pr-repeat pr-rename"
      aria-label="Rename layers"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing && e.key === 'Enter') e.preventDefault();
      }}
      onCopy={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
      onPaste={(e) => e.stopPropagation()}
    >
      <form
        noValidate
        onChange={() => warn('')}
        onSubmit={(e) => {
          e.preventDefault();
          if (stale) {
            refresh(board.get());
            warn('');
            return;
          }
          if (!plan?.ok || !plan.changed) return;
          const result = plan.apply();
          if (result.ok) close(plan.changed);
          else warn(result.reason);
        }}
      >
        <header>
          <h2>Rename layers</h2>
          <button type="button" aria-label="Close rename layers" title="Close · Esc" onClick={() => close()}>
            <X trigger="auto" />
          </button>
        </header>
        <div className="pr-step-body">
          <div className="pr-arrange-settings">
            <div role="group" aria-label="Naming method" className="pr-copy-modes">
              <button type="button" aria-pressed={!replace} onClick={() => switchMode(false)}>
                Pattern
              </button>
              <button type="button" aria-pressed={replace} onClick={() => switchMode(true)}>
                Replace
              </button>
            </div>
            {replace ? (
              <>
                <label>
                  Find
                  <input
                    type="text"
                    ref={input}
                    aria-label="Find in layer names"
                    placeholder="Exact text"
                    value={term}
                    onChange={(e) => find(e.currentTarget.value)}
                  />
                </label>
                <label>
                  Replace with
                  <input
                    type="text"
                    aria-label="Replace with"
                    value={replacement}
                    aria-invalid={!!(plan && !plan.ok)}
                    aria-describedby={message ? notice : undefined}
                    placeholder="Leave empty to remove"
                    onChange={(e) => substitute(e.currentTarget.value)}
                  />
                </label>
              </>
            ) : (
              <>
                <label>
                  Name pattern
                  <input
                    aria-label="Name pattern"
                    type="text"
                    ref={input}
                    value={pattern}
                    onChange={(e) => format(e.currentTarget.value)}
                    aria-invalid={!!(plan && !plan.ok && !invalidStart)}
                    aria-describedby={message ? notice : undefined}
                  />
                </label>
                <div role="group" aria-label="Insert field" className="pr-name-tokens">
                  {tokens.map(([label, token]) => (
                    <button
                      type="button"
                      key={token}
                      title={'Insert ' + token}
                      aria-label={'Insert ' + label.toLowerCase()}
                      onClick={() => insert(token)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
            <div className="pr-name-order">
              <label>
                Order
                <span className="pr-existing-choice">
                  <select
                    aria-label="Naming order"
                    value={order}
                    onChange={(e) => sort(e.currentTarget.value as typeof order)}
                  >
                    <option value="rows">By row</option>
                    <option value="columns">By column</option>
                    <option value="selection">Selection order</option>
                    <option value="layers">Front to back</option>
                  </select>
                  <ChevronDown trigger="parent" aria-hidden="true" />
                </span>
              </label>
              {!replace && (
                <label>
                  Start at
                  <input
                    type="number"
                    aria-label="Start at"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    value={start}
                    aria-invalid={invalidStart}
                    aria-describedby={invalidStart ? notice : undefined}
                    onChange={(e) => first(e.currentTarget.value)}
                  />
                </label>
              )}
            </div>
            <div className="pr-name-checks">
              <label>
                <input type="checkbox" checked={reverse} onChange={(e) => flip(e.currentTarget.checked)} />
                Reverse order
              </label>
              {!replace && multiFrame && (
                <label>
                  <input
                    type="checkbox"
                    checked={restart}
                    onChange={(e) => restartInFrame(e.currentTarget.checked)}
                  />
                  Restart per frame
                </label>
              )}
            </div>
            <p className="pr-rename-note">Visible text stays the same.</p>
          </div>
          <div className="pr-name-review">
            <strong role="status">
              {plan?.ok
                ? changes
                  ? changes + ' of ' + seeds.length + ' to rename'
                  : 'No changes'
                : 'Preview'}
            </strong>
            {plan?.ok ? (
              <div className="pr-name-summary" aria-label="Name preview" role="region" tabIndex={0}>
                {plan.rows.slice(0, limit).map((row) => (
                  <div key={row.id} className="pr-name-row" data-duplicate={row.duplicate || undefined}>
                    {row.parent && <small>{row.parent}</small>}
                    <span title={row.before}>{row.before}</span>
                    <MoveRight trigger="auto" aria-hidden="true" />
                    <b title={row.after}>{row.after}</b>
                    {row.duplicate && <small>Duplicate in this {row.parent ? 'frame' : 'page'}</small>}
                  </div>
                ))}
                {plan.rows.length > limit && (
                  <button type="button" onClick={() => more((n) => n + 100)}>
                    Show more names
                  </button>
                )}
              </div>
            ) : (
              <p>
                {stale
                  ? 'Preview paused'
                  : replace && !term
                    ? 'Enter text to find.'
                    : 'Check the names before applying.'}
              </p>
            )}
            {plan?.ok && plan.motion.length > 0 && (
              <div className="pr-name-motion" role="status">
                <b>Smart animate</b>
                {plan.motion.slice(0, 4).map((pair) => (
                  <div key={JSON.stringify([pair.from, pair.to])}>
                    <span>
                      {layerTitle(ids.get(pair.from)!)} ↔ {layerTitle(ids.get(pair.to)!)}
                    </span>
                    <strong>
                      {pair.before} → {pair.after} matches
                    </strong>
                  </div>
                ))}
                {plan.motion.length > 4 && <p>And {plan.motion.length - 4} other screen pairs</p>}
              </div>
            )}
          </div>
        </div>
        <footer>
          {message && (
            <p id={notice} role="alert">
              {message}
            </p>
          )}
          {warning && (
            <p className="pr-copy-warning" role="status">
              {plan?.ok && plan.duplicates > 0 ? 'Duplicate names can prevent matching. ' : ''}
              {lost
                ? 'You will lose ' + lost + ' existing animation ' + (lost === 1 ? 'match.' : 'matches.')
                : ''}
            </p>
          )}
          <button type="button" onClick={() => close()}>
            Cancel
          </button>
          <button type="submit" disabled={!stale && !changes}>
            {stale ? 'Refresh preview' : warning ? 'Rename anyway' : 'Apply names'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
