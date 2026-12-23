import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Circle, Diamond, Square, StickyNote, X } from 'lucide-react';
import type { Board } from './model';
import type { ConnectionRule } from './connections';
import { planConnectorStep, type StepKind, type ConnectorStep } from './insert-step';
import { vector } from './scene';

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
  const stale = board.get() !== revision;
  // Typing changes only the new label. Reuse the route and placement plan.
  const plan = useMemo(
    () => (stale ? undefined : planConnectorStep(board, id, { kind, percent, rule })),
    [board, revision, stale, id, kind, percent, rule],
  );
  const picture = useMemo(() => {
    if (!plan?.ok) return;
    const { svg } = vector(plan.preview.map((s) => (s.id === plan.card.id ? { ...s, text } : s)));
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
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
            warn('');
            return;
          }
          if (!plan?.ok) return;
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
            <X />
          </button>
        </header>
        <div className="pr-step-body">
          <div className="pr-step-picture">
            {picture && <img src={picture} alt="Preview of two connectors and the inserted step" />}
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
                  warn('');
                }}
              >
                <Icon />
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
          {message ? (
            <p role="alert">{message}</p>
          ) : (
            <p>
              {plan?.ok && plan.shifted ? 'Moved to nearby space. ' : ''}
              {edge?.text
                ? 'The original label stays on the first connector.'
                : 'Both connectors keep the line style.'}
            </p>
          )}
        </div>
        <footer>
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button type="submit" disabled={!stale && !plan?.ok}>
            {stale ? 'Refresh preview' : 'Insert step'}
            <ArrowRight />
          </button>
        </footer>
      </form>
    </dialog>
  );
}
