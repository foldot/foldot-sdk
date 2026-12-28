import { Check, ChevronDown, ListPlus, Expand, X } from 'kubai-icons-react/line';
import { useId, useMemo, useLayoutEffect, useRef, useState } from 'react';
import type { Board, Shape } from './model';
import type { ConnectionRule } from './connections';
import type { StepKind } from './insert-step';
import { connectedLayout, planBulkCreate, type BulkLayout, type BulkCreateOptions } from './bulk-create';
import { workspaceTone, underlay } from './theme';
import { noteColors } from './paper';
import { RouteIcon, routes } from './route-controls';
import { shortcutLabel } from './controls';

const formats = [
  ['lines', 'One per line'],
  ['paragraphs', 'Blank lines'],
  ['cells', 'Spreadsheet cells'],
] as const;
const layouts = [
  ['grid', 'Grid'],
  ['row', 'Row'],
  ['column', 'Column'],
  ['chain', 'Sequence'],
  ['branch', 'Branch from first'],
  ['split-join', 'Branch and rejoin'],
  ['merge', 'Merge into last'],
] as const;
const colors = [0, 2, 4, 8, 10, 16].map((i) => noteColors[i]);
const sample = 'Pickup method?\nPickup | Choose a store\nDelivery | Enter address\nConfirm order';
export function BulkDialog({
  board,
  theme,
  point,
  page,
  initialFill,
  kinds,
  rule,
  close,
  created,
}: {
  board: Board;
  theme: 'dark' | 'light';
  point: { x: number; y: number };
  page: string;
  initialFill: string;
  kinds: readonly (readonly [StepKind, string, ...unknown[]])[];
  rule?: ConnectionRule;
  close: () => void;
  created: (cards: Shape[], prototype?: 'selection' | 'flow') => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const hint = useId();
  const [revision, refresh] = useState(board.get);
  const [draft, setDraft] = useState('');
  const [kind, chooseKind] = useState<StepKind>('note');
  const [layout, arrange] = useState<BulkLayout>('grid');
  const [split, separate] = useState<NonNullable<BulkCreateOptions['split']>>('lines');
  const [strip, clean] = useState(false);
  const [columns, across] = useState('');
  const [fill, paint] = useState(initialFill);
  const [decision, makeDecision] = useState(true);
  const [label, setLabels] = useState(false);
  const [routing, route] = useState<NonNullable<Shape['routing']>>('curve');
  const [prototype, showPrototype] = useState(false);
  const [expanded, expand] = useState(false);
  const [actual, zoom] = useState(false);
  const pictureArea = useRef<HTMLDivElement>(null);
  const returnFocus = useRef(false);
  const previewButton = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const [issue, warn] = useState('');
  const stale = board.get() !== revision;
  const connected = connectedLayout(layout);
  const fork = layout === 'branch' || layout === 'split-join';
  const branched = fork || layout === 'merge';
  const countable = layout === 'grid' || layout === 'chain';
  const invalidColumns =
    countable && columns !== '' && (!Number.isInteger(+columns) || +columns < 1 || +columns > 500);
  const palette = colors.includes(initialFill as (typeof noteColors)[number])
    ? colors
    : [...colors.slice(0, 5), initialFill];
  const plan = useMemo(
    () =>
      stale || !draft.trim()
        ? undefined
        : planBulkCreate(board, draft, {
            center: point,
            page,
            kind,
            layout,
            split,
            fill,
            decision,
            removeMarkers: strip,
            labelBranches: label,
            routing,
            rule,
            columns: countable && columns !== '' ? Number(columns) : undefined,
          }),
    [
      revision,
      board,
      point,
      page,
      kind,
      layout,
      split,
      fill,
      decision,
      strip,
      label,
      routing,
      rule,
      columns,
      stale,
      draft,
      countable,
    ],
  );
  const picture = useMemo(() => {
    if (!plan?.ok || plan.cards.length > 250) return;
    try {
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(plan.previewSVG());
    } catch {
      return;
    }
  }, [plan]);
  const message = stale
    ? 'The board changed. Refresh to check the placement.'
    : issue || (plan && !plan.ok ? plan.reason : '');
  const summary = plan?.ok
    ? plan.cards.length +
      (plan.cards.length === 1 ? ' card' : ' cards') +
      (plan.wires.length
        ? ' · ' + plan.wires.length + (plan.wires.length === 1 ? ' connector' : ' connectors')
        : '')
    : 'Preview';
  const surface = workspaceTone(plan?.ok ? plan.cards : [], theme, 'auto', revision.paper);
  useLayoutEffect(() => {
    const el = modal.current!;
    el.showModal();
    text.current?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    if (expanded && !picture) {
      expand(false);
      return;
    }
    if (expanded) back.current?.focus();
    else if (returnFocus.current) {
      returnFocus.current = false;
      (previewButton.current ?? text.current)?.focus();
    }
  }, [expanded, picture]);
  useLayoutEffect(() => {
    const box = pictureArea.current;
    if (expanded && actual && box) {
      box.scrollLeft = 0;
      box.scrollTop = (box.scrollHeight - box.clientHeight) / 2;
    }
  }, [actual, expanded]);
  function collapse() {
    returnFocus.current = true;
    expand(false);
  }
  function submit() {
    if (stale) {
      refresh(board.get());
      warn('');
      return;
    }
    if (!plan?.ok) return;
    const result = plan.apply();
    if (result.ok) {
      // A merge has multiple entry points. Following just the first would omit the others.
      const preview = connected && prototype ? (layout === 'merge' ? 'selection' : 'flow') : undefined;
      created(plan.cards, preview);
    } else warn(result.reason);
  }
  function tryExample() {
    setDraft(sample);
    arrange('split-join');
    separate('lines');
    makeDecision(true);
    setLabels(true);
    clean(false);
    chooseKind('note');
    route('curve');
    across('');
    warn('');
    text.current?.focus();
  }
  const marker = /^\s*(?:[-*+•]|\d+[.)])\s+/mu.test(draft);
  return (
    <dialog
      className="pr-insert-step pr-bulk"
      aria-label="Bulk create"
      data-expanded={expanded && picture ? true : undefined}
      ref={modal}
      onCancel={(e) => {
        e.preventDefault();
        if (expanded) collapse();
        else close();
      }}
      onCopy={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
      onPaste={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter' && e.nativeEvent.isComposing) {
          e.preventDefault();
          return;
        }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          if (!e.repeat) submit();
        }
      }}
    >
      <form
        noValidate
        onChange={() => warn('')}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <header>
          <h2>Bulk create</h2>
          <button type="button" title="Close · Esc" aria-label="Close bulk create" onClick={close}>
            <X trigger="auto" />
          </button>
        </header>
        <div className="pr-step-body">
          <div className="pr-bulk-entry">
            <div className="pr-bulk-title">
              <label htmlFor={hint + '-input'}>Card text</label>
              {!draft && (
                <button className="pr-bulk-example" type="button" onClick={tryExample}>
                  Try a decision
                </button>
              )}
            </div>
            <textarea
              id={hint + '-input'}
              autoCapitalize="sentences"
              ref={text}
              value={draft}
              aria-label="Card text"
              aria-describedby={message ? hint + '-error' : hint}
              aria-invalid={!!(plan && !plan.ok && !invalidColumns)}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                split === 'cells'
                  ? 'Paste cells from a spreadsheet…'
                  : split === 'paragraphs'
                    ? 'Leave a blank line between cards…'
                    : 'Type or paste a list…\nOne idea per line'
              }
            />
          </div>
          <div className="pr-bulk-result">
            <div className="pr-bulk-layout">
              <label>
                Layout
                <span className="pr-existing-choice">
                  <select
                    aria-label="Layout"
                    value={layout}
                    onChange={(e) => arrange(e.target.value as BulkLayout)}
                  >
                    {layouts.map(([key, title]) => (
                      <option key={key} value={key}>
                        {title}
                      </option>
                    ))}
                  </select>
                  <ChevronDown trigger="parent" aria-hidden="true" />
                </span>
              </label>
              {countable && (
                <label>
                  Columns
                  <input
                    aria-label="Columns"
                    aria-invalid={invalidColumns}
                    aria-describedby={invalidColumns ? hint + '-error' : undefined}
                    type="number"
                    min="1"
                    max="500"
                    step="1"
                    inputMode="numeric"
                    value={columns}
                    placeholder="Auto"
                    onChange={(e) => across(e.target.value)}
                  />
                </label>
              )}
            </div>
            <div className="pr-bulk-title">
              <strong role="status">{summary}</strong>
              {expanded && (
                <div className="pr-bulk-zoom">
                  <button type="button" aria-pressed={actual} onClick={() => zoom(!actual)}>
                    100%
                  </button>
                  <button type="button" ref={back} onClick={collapse}>
                    Back
                  </button>
                </div>
              )}
              {!expanded && connected && (
                <div role="group" aria-label="Connector path" className="pr-bulk-routes">
                  {routes.map((r) => (
                    <button
                      type="button"
                      title={r === 'curve' ? 'Bézier curve' : r === 'elbow' ? 'Elbow' : 'Straight'}
                      key={r}
                      aria-label={r === 'curve' ? 'Bézier curve' : r === 'elbow' ? 'Elbow' : 'Straight'}
                      aria-pressed={routing === r}
                      onClick={() => {
                        route(r);
                        warn('');
                      }}
                    >
                      <RouteIcon route={r} />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div
              className="pr-step-picture"
              ref={pictureArea}
              role={expanded ? 'region' : undefined}
              aria-label={expanded ? 'Card preview' : undefined}
              tabIndex={expanded ? 0 : undefined}
              data-actual={(expanded && actual) || undefined}
              data-workspace={surface}
              style={picture ? { backgroundColor: revision.paper ?? 'var(--fd-ui-stage)' } : undefined}
            >
              {picture ? (
                <>
                  <img alt="Proposed cards" src={picture} />
                  {!expanded && (
                    <button
                      type="button"
                      ref={previewButton}
                      className="pr-bulk-expand"
                      aria-label="Expand preview"
                      title="Expand preview"
                      onClick={() => {
                        zoom(false);
                        expand(true);
                      }}
                    >
                      <Expand trigger="auto" />
                    </button>
                  )}
                </>
              ) : (
                <p>
                  <ListPlus trigger="auto" aria-hidden="true" />
                  {stale
                    ? 'Preview paused'
                    : plan?.ok
                      ? 'Image preview available for up to 250 cards.'
                      : message
                        ? 'Check the settings.'
                        : 'Your cards will appear here.'}
                </p>
              )}
            </div>
            {plan?.ok && plan.moved && <p>Placed to the right to avoid existing objects.</p>}
          </div>
          <div className="pr-bulk-appearance">
            <div className="pr-bulk-settings">
              <label>
                Split by
                <span className="pr-existing-choice">
                  <select
                    aria-label="Split by"
                    value={split}
                    onChange={(e) => separate(e.target.value as typeof split)}
                  >
                    {formats.map(([key, title]) => (
                      <option value={key} key={key}>
                        {title}
                      </option>
                    ))}
                  </select>
                  <ChevronDown trigger="parent" aria-hidden="true" />
                </span>
              </label>
              <label>
                Card type
                <span className="pr-existing-choice">
                  <select
                    aria-label="Card type"
                    value={kind}
                    onChange={(e) => chooseKind(e.target.value as StepKind)}
                  >
                    {kinds.map(([k, title]) => (
                      <option value={k} key={k}>
                        {title}
                      </option>
                    ))}
                  </select>
                  <ChevronDown trigger="parent" aria-hidden="true" />
                </span>
              </label>
            </div>
            {(marker || strip) && (
              <label className="pr-bulk-check">
                <input type="checkbox" checked={strip} onChange={(e) => clean(e.target.checked)} />
                Remove bullets and numbering
              </label>
            )}
            <div className="pr-bulk-colors" role="group" aria-label="Card color">
              {palette.map((c) => (
                <button
                  type="button"
                  key={c}
                  title={c}
                  aria-label={'Use ' + c}
                  aria-pressed={fill === c}
                  onClick={() => {
                    paint(c);
                    warn('');
                  }}
                >
                  <span style={{ backgroundColor: c, color: underlay(c) === 'dark' ? '#fff' : '#102339' }}>
                    {fill === c && <Check trigger="parent" />}
                  </span>
                </button>
              ))}
            </div>
            <p id={hint}>Up to 500 items. Blank entries are skipped.</p>
          </div>
          <div className="pr-bulk-flow">
            {branched && (
              <div className="pr-bulk-options">
                {fork && (
                  <label className="pr-bulk-check">
                    <input
                      type="checkbox"
                      checked={decision}
                      onChange={(e) => makeDecision(e.target.checked)}
                    />
                    First card as diamond
                  </label>
                )}
                <label className="pr-bulk-check">
                  <input type="checkbox" checked={label} onChange={(e) => setLabels(e.target.checked)} />
                  Use label | title
                </label>
                {label && <p>On each branch, use “Yes | Next step”.</p>}
              </div>
            )}
            {connected && (
              <label className="pr-bulk-check">
                <input
                  type="checkbox"
                  checked={prototype}
                  onChange={(e) => showPrototype(e.target.checked)}
                />
                {layout === 'merge' ? 'Preview all entries next' : 'Preview prototype next'}
              </label>
            )}
          </div>
        </div>
        <footer>
          {message ? (
            <p id={hint + '-error'} role="alert">
              {message}
            </p>
          ) : (
            <span className="pr-bulk-tip">{shortcutLabel('Ctrl Enter')} to create</span>
          )}
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button type="submit" disabled={!stale && !plan?.ok}>
            {stale ? 'Refresh preview' : connected ? 'Create flow' : 'Create cards'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
