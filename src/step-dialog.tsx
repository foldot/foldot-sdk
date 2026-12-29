import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, X, ChevronDown, type KubaiIconComponent } from 'kubai-icons-react/line';
import type { StepClearance } from './step-clearance';
import { connectorFlowCandidates } from './insert-flow';
import type { Board } from './model';
import type { ConnectionRule } from './connections';
import {
  connectorStepCandidates,
  planConnectorStep,
  stepConnections,
  type StepKind,
  type ConnectorStep,
} from './insert-step';

type Position = 'keep' | 'move';

function FramePosition({
  review,
  name,
  selected,
  choose,
}: {
  review: StepClearance;
  name: string;
  selected?: Position;
  choose: (value: Position) => void;
}) {
  const { bounds, overlaps, offset, moved } = review;
  const frame = moved && offset ? { ...bounds, x: bounds.x + offset.x, y: bounds.y + offset.y } : bounds;
  const pad = Math.max(bounds.width, bounds.height) * 0.18;
  const left = bounds.x + (offset?.x ?? 0) - pad;
  const top = bounds.y + (offset?.y ?? 0) - pad;
  const movement =
    offset &&
    [offset.x && 'left ' + Math.ceil(-offset.x) + ' px', offset.y && 'up ' + Math.ceil(-offset.y) + ' px']
      .filter(Boolean)
      .join(', ');
  return (
    <section className="pr-frame-position" data-clear={moved} aria-label="Outer frame position">
      <svg
        aria-hidden="true"
        viewBox={[left, top, bounds.x + bounds.width + pad - left, bounds.y + bounds.height + pad - top].join(
          ' ',
        )}
      >
        <rect
          {...frame}
          fill="var(--fd-ui-tint)"
          stroke="var(--fd-ui-active)"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
        {overlaps.slice(0, 12).map(({ id, bounds: box }) => (
          <rect
            key={id}
            {...box}
            fill="currentColor"
            fillOpacity=".24"
            stroke="currentColor"
            strokeDasharray="3 2"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <div role="status">
        <strong>{moved ? 'Overlap avoided' : selected === 'keep' ? 'Keeping overlap' : 'New overlap'}</strong>
        <span title={name}>
          {overlaps.length > 1 && overlaps.length + ' objects · '}
          {name}
        </span>
        {!offset && <p>No clear move. Make space first or keep the overlap.</p>}
      </div>
      <div role="group" aria-label="Choose placement">
        {offset && (
          <button type="button" aria-pressed={selected === 'move'} onClick={() => choose('move')}>
            Move frame {movement}
          </button>
        )}
        <button type="button" aria-pressed={selected === 'keep'} onClick={() => choose('keep')}>
          Keep overlap
        </button>
      </div>
    </section>
  );
}

export function StepDialog({
  board,
  id: initialId,
  stepId,
  choices,
  initialPercent = 50,
  initialCard,
  useFlow,
  rule,
  close,
  inserted,
}: {
  board: Board;
  id: string;
  stepId?: string;
  choices: readonly [StepKind, string, KubaiIconComponent, string][];
  initialPercent?: number;
  initialCard?: string;
  useFlow: (percent: number, id: string) => void;
  rule?: ConnectionRule;
  close: () => void;
  inserted: (plan: ConnectorStep, reviewFrame?: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [revision, refresh] = useState(board.get);
  const [selectedId, selectEdge] = useState(initialId);
  const links = useMemo(() => (stepId ? stepConnections(revision.shapes, stepId) : []), [revision, stepId]);
  // If the chosen connection disappears, never switch the draft to a different branch.
  const selected = links.find((link) => link.edgeId === selectedId);
  const id = stepId && !selected ? '' : selectedId;
  const edge = revision.shapes.find((s) => s.id === id);
  const source = revision.shapes.find((s) => s.id === edge?.from);
  const [kind, pick] = useState<StepKind>(source?.kind === 'note' ? 'note' : 'rect');
  const [text, rename] = useState('');
  const [existingId, chooseCard] = useState(initialCard);
  const [query, filter] = useState('');
  const reuse = existingId !== undefined;
  const [reviewNext, setReviewNext] = useState(false);
  // Only offer a direct review for one unambiguous, editable linked prototype.
  const linkedFrame = useMemo(() => {
    if (!stepId || !edge || reuse) return;
    const frames = new Map(revision.shapes.filter((s) => s.kind === 'frame').map((s) => [s.id, s]));
    const roots = new Set<string>();
    for (const button of revision.shapes) {
      if (button.sourceWire !== edge.id || !button.parent || button.hidden || button.locked) continue;
      const screen = frames.get(button.parent);
      if (!screen || screen.sourceNote !== edge.from || screen.hidden || screen.locked) continue;
      roots.add(screen.storyRoot ?? screen.id);
    }
    if (roots.size !== 1) return;
    const [id] = roots;
    if (
      [...frames.values()].some(
        (f) => (f.id === id || f.storyRoot === id) && (f.hidden || f.locked || f.parent),
      )
    )
      return;
    return frames.get(id)?.sourceNote ? id : undefined;
  }, [stepId, revision, edge, reuse]);
  const hasFlow = useMemo(
    () => !!edge && connectorFlowCandidates(revision.shapes, edge).length > 0,
    [revision, edge],
  );
  const candidates = useMemo(() => {
    if (!edge) return [];
    const ids = new Map(revision.shapes.map((s) => [s.id, s]));
    const options = connectorStepCandidates(revision.shapes, edge).map((s) => {
      const frame = s.parent ? ids.get(s.parent) : undefined;
      const name = (s.text.trim() || s.name || 'Untitled').replace(/\s+/gu, ' ');
      const kind = choices.find(([k]) => k === s.kind)?.[1];
      const location = frame?.name || frame?.text || (frame ? 'Frame' : '');
      const label = [name, kind, location].filter(Boolean).join(' · ');
      return { id: s.id, label, x: Math.round(s.x), y: Math.round(s.y) };
    });
    const seen = new Set<string>(),
      duplicates = new Set<string>();
    for (const option of options) {
      if (seen.has(option.label)) duplicates.add(option.label);
      seen.add(option.label);
    }
    return options.map((s, i) =>
      duplicates.has(s.label) ? { ...s, label: i + 1 + ' · ' + s.label + ' (' + s.x + ', ' + s.y + ')' } : s,
    );
  }, [revision, edge, choices]);
  const search = candidates.length > 8 ? query.trim().toLowerCase() : '';
  const matches = useMemo(
    () => (search ? candidates.filter((s) => s.label.toLowerCase().includes(search)) : candidates),
    [candidates, search],
  );
  const valid = !!existingId && matches.some((s) => s.id === existingId);
  const stepText = reuse ? undefined : text;

  const [percent, position] = useState(initialPercent);
  const displayedPercent = Math.round(percent * 10) / 10;
  const [issue, warn] = useState('');
  const [slot, setSlot] = useState<number>();
  const [expand, setExpand] = useState(false);
  const [placement, choose] = useState<Position>();
  function resetApproval() {
    setExpand(false);
    choose(undefined);
    warn('');
  }
  const stale = board.get() !== revision;
  // Typing changes only the new label. Reuse the route and placement plan.
  const avoidOverlap = placement === 'move';
  const plan = useMemo(
    () =>
      stale || !id || (reuse && !valid)
        ? undefined
        : planConnectorStep(board, id, {
            ...(reuse ? { existingId } : { kind }),
            percent,
            rule,
            slot,
            expandFrame: true,
            expandAncestors: true,
            avoidOverlap,
          }),
    [board, revision, stale, id, kind, percent, rule, slot, avoidOverlap, reuse, valid, existingId],
  );
  const layout = plan?.layout;
  const gap = layout ?? (plan && !plan.ok ? plan.gap : undefined);
  const changes = layout?.frameChanges ?? [];
  const fixed = changes.filter((c) => c.resize);
  const showFrames = changes.some((c) => c.frameId !== layout?.frameId);
  const review = layout?.clearance;
  const affected = useMemo(() => {
    if (!review) return [];
    const ids = new Set(review.overlaps.map((s) => s.id));
    return revision.shapes.filter((s) => ids.has(s.id)).map((s) => s.name || s.text || s.kind);
  }, [review, revision]);
  const nameRequired = !!linkedFrame && reviewNext && !text.trim();
  const needsConsent = nameRequired || (fixed.length > 0 && !expand) || (!!review && !placement);
  const picture = useMemo(() => {
    if (!plan?.ok) return;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(plan.previewSVG(stepText));
  }, [plan, stepText]);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const target =
      stepId && links.length > 1
        ? '.pr-step-connection select'
        : '.pr-step-name input, .pr-step-name select, .pr-step-shape input';
    el.querySelector<HTMLElement>(target)?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  const message = stale
    ? 'The board changed. Refresh to see the latest connection.'
    : !id
      ? links.length
        ? 'That connection changed. Choose another.'
        : 'No editable connections remain.'
      : issue ||
        (nameRequired && 'Name the new step before reviewing screens.') ||
        (reuse && existingId && !valid
          ? 'That step is no longer available. Choose another.'
          : plan && !plan.ok
            ? plan.reason
            : '');
  return (
    <dialog
      ref={dialog}
      className="pr-insert-step"
      data-free={(!gap && !stale) || undefined}
      data-between={stepId ? '' : undefined}
      data-linked={linkedFrame && !stale ? '' : undefined}
      aria-label="Insert step"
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
        if (stepId && (e.ctrlKey || e.metaKey)) {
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
            if (stepId) {
              setReviewNext(false);
              chooseCard(undefined);
              filter('');
            }
            setSlot(undefined);
            resetApproval();
            return;
          }
          if (!plan?.ok || needsConsent) return;
          const result = plan.apply(stepText);
          if (!result.ok) {
            warn(result.reason);
            return;
          }
          inserted(
            reuse ? plan : { ...plan, card: { ...plan.card, text } },
            reviewNext && text.trim() ? linkedFrame : undefined,
          );
        }}
      >
        <header>
          <h2>Insert step</h2>
          {(reuse || hasFlow || candidates.length > 0) && (
            <button
              type="button"
              className="pr-reuse-toggle"
              disabled={stale}
              onClick={() => {
                if (!reuse && hasFlow && !candidates.length) {
                  useFlow(percent, id);
                  return;
                }
                setReviewNext(false);
                chooseCard(reuse ? undefined : '');
                filter('');
                resetApproval();
              }}
            >
              {reuse ? 'New shape' : !candidates.length && hasFlow ? 'Insert flow' : 'Use existing'}
            </button>
          )}
          <button aria-label="Close insert step" type="button" title="Close · Esc" onClick={close}>
            <X trigger="auto" />
          </button>
        </header>
        <div className="pr-step-body">
          {stepId && (
            <label className="pr-step-connection">
              <span className="pr-existing-choice">
                <select
                  aria-label="Connection"
                  title={selected && [selected.label, selected.peer].filter(Boolean).join(' · ')}
                  value={id}
                  disabled={stale || !links.length}
                  onChange={(e) => {
                    selectEdge(e.currentTarget.value);
                    setReviewNext(false);
                    position(50);
                    setSlot(undefined);
                    chooseCard(undefined);
                    filter('');
                    resetApproval();
                  }}
                >
                  {!id && (
                    <option value="" disabled>
                      Choose a connection
                    </option>
                  )}
                  {links.map((item, i) => (
                    <option key={item.edgeId} value={item.edgeId}>
                      {i + 1}. {item.label && item.label + ' · '}
                      {item.direction === 'after' ? 'To' : 'From'} {item.peer}
                    </option>
                  ))}
                </select>
                <ChevronDown trigger="parent" aria-hidden="true" />
              </span>
            </label>
          )}
          <div className="pr-step-picture">
            {picture ? (
              <img src={picture} alt="Preview of two connectors and the inserted step" />
            ) : (
              <p>
                {stale
                  ? 'Preview paused'
                  : reuse && !valid
                    ? candidates.length
                      ? 'Choose a step to preview'
                      : 'No available steps'
                    : 'Preview unavailable'}
              </p>
            )}
          </div>
          {reuse ? (
            <>
              <div className="pr-step-shape">
                {hasFlow && (
                  <button
                    type="button"
                    className="pr-choose-flow"
                    disabled={stale}
                    onClick={() => useFlow(percent, id)}
                  >
                    Insert a connected flow
                    <ArrowRight trigger="auto" aria-hidden="true" />
                  </button>
                )}
                {candidates.length > 8 && (
                  <label>
                    Find a step
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => {
                        filter(e.target.value);
                        chooseCard('');
                        resetApproval();
                      }}
                      autoComplete="off"
                      disabled={stale}
                    />
                  </label>
                )}
                {!candidates.length ? (
                  <p role="status">Use an unlocked, unconnected note or shape on this page.</p>
                ) : !matches.length ? (
                  <p role="status">No matching steps.</p>
                ) : (
                  <p>Move the original with its text, style and comments.</p>
                )}
              </div>
              <label className="pr-step-name">
                Existing step
                <span className="pr-existing-choice">
                  <select
                    aria-label="Existing step"
                    disabled={stale || !matches.length}
                    value={valid ? existingId : ''}
                    onChange={(e) => {
                      chooseCard(e.target.value);
                      resetApproval();
                    }}
                  >
                    <option value="" disabled>
                      Choose a note or shape
                    </option>
                    {matches.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown trigger="parent" aria-hidden="true" />
                </span>
              </label>
            </>
          ) : (
            <>
              <div className="pr-step-shape">
                <span>
                  Shape <strong>{choices.find(([value]) => value === kind)?.[1]}</strong>
                </span>
                <div
                  className="pr-step-kinds"
                  role="group"
                  aria-label="Step shape"
                  onKeyDown={(e) => {
                    const buttons = Array.from(e.currentTarget.querySelectorAll('button'));
                    const index = buttons.indexOf(e.target as HTMLButtonElement);
                    if (index < 0) return;
                    const offset = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                    if (!offset && e.key !== 'Home' && e.key !== 'End') return;
                    e.preventDefault();
                    const i =
                      e.key === 'Home'
                        ? 0
                        : e.key === 'End'
                          ? choices.length - 1
                          : (index + offset + choices.length) % choices.length;
                    const button = buttons[i];
                    button.focus();
                    button.click();
                  }}
                >
                  {choices.map(([value, title, Icon]) => (
                    <button
                      type="button"
                      key={value}
                      aria-label={title}
                      aria-pressed={kind === value}
                      title={title}
                      onClick={(e) => {
                        e.currentTarget.focus({ preventScroll: true });
                        pick(value);
                        resetApproval();
                      }}
                    >
                      <Icon trigger="auto" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
              <label className="pr-step-name">
                Step name
                <input
                  type="text"
                  autoComplete="off"
                  maxLength={240}
                  placeholder="Type a name or add it on the canvas"
                  value={text}
                  onChange={(e) => {
                    rename(e.target.value);
                    warn('');
                  }}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing && e.key === 'Enter') e.preventDefault();
                  }}
                />
              </label>
            </>
          )}
          {gap ? (
            <div className="pr-layout-step">
              {layout && (
                <div className="pr-layout-info">
                  <strong>
                    {{ horizontal: 'Horizontal', vertical: 'Vertical', grid: 'Grid' }[layout.mode]} layout
                  </strong>
                  {showFrames ? (
                    <span>
                      {changes.length} {changes.length === 1 ? 'frame' : 'frames'} · px
                    </span>
                  ) : (
                    <span>
                      {layout.before.width !== layout.after.width ||
                      layout.before.height !== layout.after.height
                        ? `${Math.ceil(layout.before.width)} × ${Math.ceil(layout.before.height)} → `
                        : ''}
                      {Math.ceil(layout.after.width)} × {Math.ceil(layout.after.height)} px
                    </span>
                  )}
                </div>
              )}
              {review && (
                <FramePosition
                  review={review}
                  name={affected.join(' · ')}
                  selected={placement}
                  choose={(value) => {
                    choose(value);
                    warn('');
                  }}
                />
              )}
              {showFrames && (
                <ul className="pr-frame-growth" aria-label="Frame size changes">
                  {changes.map((change) => {
                    const f = revision.shapes.find((s) => s.id === change.frameId);
                    const name = f?.name || f?.text || 'Untitled frame';
                    return (
                      <li key={change.frameId}>
                        <span title={name}>{name}</span>
                        <small>{change.resize ? 'Resize' : 'Auto'}</small>
                        <strong>
                          {Math.ceil(change.before.width)} × {Math.ceil(change.before.height)} →{' '}
                          {Math.ceil(change.after.width)} × {Math.ceil(change.after.height)}
                        </strong>
                      </li>
                    );
                  })}
                </ul>
              )}
              {gap.slots > 1 && (
                <label>
                  <span>
                    Position from start{' '}
                    <output>
                      {gap.slot} of {gap.slots}
                    </output>
                  </span>
                  <input
                    aria-label="Position from start"
                    type="range"
                    min={1}
                    max={gap.slots}
                    value={gap.slot}
                    aria-valuetext={`Gap ${gap.slot} of ${gap.slots} from the start`}
                    onChange={(e) => {
                      setSlot(e.target.valueAsNumber);
                      resetApproval();
                    }}
                  />
                </label>
              )}
            </div>
          ) : !stale ? (
            <label className="pr-step-track">
              <span>
                Position along path <output>{displayedPercent}%</output>
              </span>
              <input
                aria-label="Position along path"
                aria-valuetext={displayedPercent + '%'}
                type="range"
                min={5}
                max={95}
                step={0.1}
                value={displayedPercent}
                onKeyDown={(e) => {
                  const delta = ['ArrowUp', 'ArrowRight'].includes(e.key)
                    ? 1
                    : ['ArrowDown', 'ArrowLeft'].includes(e.key)
                      ? -1
                      : 0;
                  if (!delta) return;
                  e.preventDefault();
                  position(Math.min(95, Math.max(5, displayedPercent + delta * (e.shiftKey ? 0.1 : 1))));
                  warn('');
                }}
                onChange={(e) => {
                  position(e.target.valueAsNumber);
                  warn('');
                }}
              />
            </label>
          ) : null}
          {linkedFrame && !stale && (
            <label className="pr-step-review">
              <input
                type="checkbox"
                checked={reviewNext}
                onChange={(e) => setReviewNext(e.currentTarget.checked)}
              />
              Review screens next
            </label>
          )}
          {message ? (
            <p role="alert">{message}</p>
          ) : (
            <p>
              {layout
                ? 'Items reflow in frame order. '
                : plan?.ok && plan.shifted
                  ? 'Moved to nearby space. '
                  : ''}
              {edge?.text
                ? 'The original label stays on the first connector.'
                : 'Both connectors keep the line style.'}
            </p>
          )}
        </div>
        <footer>
          {layout && fixed.length > 0 && (
            <label className="pr-expand-frame">
              <input
                type="checkbox"
                checked={expand}
                onChange={(e) => {
                  setExpand(e.target.checked);
                  warn('');
                }}
              />
              <span>
                {showFrames
                  ? `Expand ${fixed.length} fixed ${fixed.length === 1 ? 'frame' : 'frames'}`
                  : `Expand frame to ${Math.ceil(layout.after.width)} × ${Math.ceil(layout.after.height)} px`}
              </span>
            </label>
          )}

          <button type="button" onClick={close}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={!stale && (!plan?.ok || needsConsent)}
            title={stepId ? 'Confirm · Ctrl/⌘ Enter' : undefined}
            aria-keyshortcuts={stepId ? 'Control+Enter Meta+Enter' : undefined}
          >
            {stale ? 'Refresh preview' : 'Insert step'}
            <ArrowRight trigger="auto" />
          </button>
        </footer>
      </form>
    </dialog>
  );
}
