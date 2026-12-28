import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Circle, Diamond, Square, StickyNote, X } from 'kubai-icons-react/line';
import type { Board } from './model';
import type { ConnectionRule } from './connections';
import { planConnectorStep, type StepKind, type ConnectorStep } from './insert-step';

const choices = [
  ['note', 'Sticky note', StickyNote],
  ['rect', 'Rectangle', Square],
  ['diamond', 'Diamond', Diamond],
  ['ellipse', 'Ellipse', Circle],
] as const;
export function StepDialog({
  board,
  id,
  rule,
  close,
  inserted,
}: {
  board: Board;
  id: string;
  rule?: ConnectionRule;
  close: () => void;
  inserted: (plan: ConnectorStep) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [revision, refresh] = useState(board.get);
  const edge = revision.shapes.find((s) => s.id === id);
  const source = revision.shapes.find((s) => s.id === edge?.from);
  const [kind, pick] = useState<StepKind>(source?.kind === 'note' ? 'note' : 'rect');
  const [text, rename] = useState('');
  const [percent, position] = useState(50);
  const [issue, warn] = useState('');
  const [slot, setSlot] = useState<number>();
  const [expand, setExpand] = useState(false);
  const stale = board.get() !== revision;
  // Typing changes only the new label. Reuse the route and placement plan.
  const plan = useMemo(
    () =>
      stale
        ? undefined
        : planConnectorStep(board, id, {
            kind,
            percent,
            rule,
            slot,
            expandFrame: true,
            expandAncestors: true,
          }),
    [board, revision, stale, id, kind, percent, rule, slot],
  );
  const layout = plan?.layout;
  const gap = layout ?? (plan && !plan.ok ? plan.gap : undefined);
  const changes = layout?.frameChanges ?? [];
  const fixed = changes.filter((c) => c.resize);
  const showFrames = changes.some((c) => c.frameId !== layout?.frameId);
  const needsConsent = fixed.length > 0 && !expand;
  const picture = useMemo(() => {
    if (!plan?.ok) return;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(plan.previewSVG(text));
  }, [plan, text]);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.querySelector('input')?.focus();
    return () => el.close();
  }, []);
  const message = stale
    ? 'The board changed. Refresh to see the latest connection.'
    : issue || (plan && !plan.ok ? plan.reason : '');
  return (
    <dialog
      ref={dialog}
      className="pr-insert-step"
      aria-label="Insert step"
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
            setSlot(undefined);
            setExpand(false);
            warn('');
            return;
          }
          if (!plan?.ok || needsConsent) return;
          const result = plan.apply(text);
          if (!result.ok) {
            warn(result.reason);
            return;
          }
          inserted({ ...plan, card: { ...plan.card, text } });
        }}
      >
        <header>
          <h2>Insert step</h2>
          <button aria-label="Close insert step" type="button" title="Close · Esc" onClick={close}>
            <X trigger="auto" />
          </button>
        </header>
        <div className="pr-step-body">
          <div className="pr-step-picture">
            {picture ? (
              <img src={picture} alt="Preview of two connectors and the inserted step" />
            ) : (
              <p>{stale ? 'Preview paused' : 'Preview unavailable'}</p>
            )}
          </div>
          <div className="pr-step-kinds" role="group" aria-label="Step shape">
            {choices.map(([value, title, Icon]) => (
              <button
                type="button"
                key={value}
                aria-pressed={kind === value}
                title={title}
                onClick={() => {
                  pick(value);
                  setExpand(false);
                  warn('');
                }}
              >
                <Icon trigger="auto" />
                {title}
              </button>
            ))}
          </div>
          <label>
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
                      setExpand(false);
                      warn('');
                    }}
                  />
                </label>
              )}
            </div>
          ) : !stale ? (
            <label>
              <span>
                Position along path <output>{percent}%</output>
              </span>
              <input
                aria-label="Position along path"
                type="range"
                min={5}
                max={95}
                step={1}
                value={percent}
                onChange={(e) => {
                  position(e.target.valueAsNumber);
                  warn('');
                }}
              />
            </label>
          ) : null}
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
          <button type="submit" disabled={!stale && (!plan?.ok || needsConsent)}>
            {stale ? 'Refresh preview' : 'Insert step'}
            <ArrowRight trigger="auto" />
          </button>
        </footer>
      </form>
    </dialog>
  );
}
