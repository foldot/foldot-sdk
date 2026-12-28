import { flushSync } from 'react-dom';
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash as Trash2, X } from 'kubai-icons-react/line';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Board } from './model';
import { planFlowChoices, type FlowChoice, type ChoiceRename } from './flow-choices';
import { workspaceTone } from './theme';
import { validBranchLabel } from './sequence';
import type { ConnectionRule } from './connections';

export function ChoicesDialog({
  board,
  sourceId,
  rule,
  linked,
  theme,
  close,
  saved,
}: {
  board: Board;
  sourceId: string;
  rule?: ConnectionRule;
  linked: boolean;
  theme: 'light' | 'dark';
  close: () => void;
  saved: (review: boolean, renames: ChoiceRename[]) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [revision, refresh] = useState(board.get);
  const [draft, write] = useState<FlowChoice[]>();
  const [index, choose] = useState(0);
  const [review, check] = useState(linked);
  const [issue, warn] = useState('');
  const stale = revision !== board.get();
  const current = useMemo(() => planFlowChoices(board, sourceId), [board, sourceId, revision]);
  const items = useMemo(() => new Map(revision.shapes.map((s) => [s.id, s])), [revision]);
  const rows = draft ?? (current.ok ? current.choices : []);
  const targets = current.ok ? current.targets : [];
  const row = rows[index];
  const plan = useMemo(
    () => (stale ? undefined : draft ? planFlowChoices(board, sourceId, { choices: rows, rule }) : current),
    [stale, current, draft, board, rows, sourceId, rule],
  );
  const picture = useMemo(() => {
    if (!plan?.ok || rows.length > 300) return;
    try {
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(plan.previewSVG());
    } catch {
      return;
    }
  }, [plan]);
  const name = (id: string) => {
    const item = items.get(id);
    return item?.text.trim() || item?.name || item?.kind || 'Unavailable';
  };
  const tone = workspaceTone(
    [sourceId, ...rows.map((r) => r.target)].flatMap((id) => items.get(id) ?? []),
    theme,
    'auto',
    revision.paper,
  );
  const message = stale
    ? 'The board changed. Reload choices to discard this draft and see the latest version.'
    : issue || (plan && !plan.ok ? plan.reason : '');
  const canSave = !!plan?.ok && plan.changed > 0;
  const focus = (i: number) =>
    ref.current?.querySelectorAll<HTMLButtonElement>('.pr-choice-list button')[i]?.focus();
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    (
      el.querySelector<HTMLInputElement>('[aria-label="Choice label"]') ??
      el.querySelector<HTMLButtonElement>('[aria-label="Add choice"]')
    )?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  function change(next: FlowChoice[], at = index) {
    if (stale) return;
    write(next);
    choose(at);
    warn('');
  }
  function patch(value: Partial<FlowChoice>) {
    change(rows.map((r, i) => (i === index ? { ...r, ...value } : r)));
  }
  function move(i: number, by: number) {
    const j = i + by;
    if (stale || j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    flushSync(() => change(next, j));
    focus(j);
  }
  function add() {
    const used = new Set(rows.map((r) => r.target));
    const target = targets.find((id) => !used.has(id)) ?? targets[0];
    if (!target) return;
    flushSync(() => change([...rows, { target, label: '' }], rows.length));
    ref.current?.querySelector<HTMLInputElement>('[aria-label="Choice label"]')?.focus();
  }
  function submit() {
    if (stale || !plan?.ok || !canSave) return;
    const result = plan.apply({ allowRemoval: true });
    if (result.ok) saved(review, result.renames);
    else warn(result.reason);
  }
  return (
    <dialog
      ref={ref}
      className="pr-insert-step pr-arrange pr-choices"
      aria-label="Edit choices"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onPaste={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
      onCopy={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (!e.nativeEvent.isComposing && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          if (!e.repeat) submit();
        }
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (stale) {
            refresh(board.get());
            write(undefined);
            choose(0);
            warn('');
            return;
          }
          submit();
        }}
      >
        <header>
          <h2>Edit choices</h2>
          <button type="button" aria-label="Close choices" title="Close · Esc" onClick={close}>
            <X trigger="auto" />
          </button>
        </header>
        <div className="pr-step-body">
          <div className="pr-arrange-diagram">
            <div className="pr-choice-source">
              <strong title={name(sourceId)}>{name(sourceId)}</strong>
              <span>
                {rows.length} {rows.length === 1 ? 'choice' : 'choices'}
              </span>
            </div>
            <div
              className="pr-step-picture"
              data-workspace={tone}
              style={{
                backgroundColor: picture ? (revision.paper ?? 'var(--fd-ui-stage)') : undefined,
              }}
            >
              {picture ? (
                <img src={picture} alt="Proposed choices" />
              ) : (
                <p>{stale ? 'Preview paused' : plan?.ok ? 'Review the list.' : 'Check your choices.'}</p>
              )}
            </div>
            {current.ok && current.protectedCount > 0 && (
              <p>Direct links and protected connectors stay unchanged.</p>
            )}
          </div>
          <div className="pr-arrange-settings">
            <div className="pr-choice-head">
              <strong>Outgoing links</strong>
              <button
                type="button"
                aria-label="Add choice"
                title="Add choice"
                onClick={add}
                disabled={stale || !targets.length}
              >
                <Plus trigger="auto" />
                Add
              </button>
            </div>
            <ol className="pr-choice-list" aria-label="Outgoing choices">
              {rows.map((r, i) => (
                <li key={i}>
                  <button
                    type="button"
                    title={(r.label.trim() || name(r.target)) + ' · Shift ↑ / ↓'}
                    aria-pressed={i === index}
                    onClick={() => choose(i)}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
                      e.preventDefault();
                      const by = e.key === 'ArrowUp' ? -1 : 1;
                      if (e.shiftKey) move(i, by);
                      else if (rows[i + by]) {
                        choose(i + by);
                        focus(i + by);
                      }
                    }}
                  >
                    <span>{i + 1}</span>
                    <b>{r.label.trim() || name(r.target)}</b>
                    {r.label.trim() && <small>→ {name(r.target)}</small>}
                  </button>
                </li>
              ))}
            </ol>
            {!row && (
              <p>
                {targets.length
                  ? 'Add a choice to another step.'
                  : 'Choose another unlocked note or shape on this page.'}
              </p>
            )}
            {row && (
              <>
                <label className="pr-step-name">
                  Destination
                  <span className="pr-existing-choice">
                    <select
                      value={row.target}
                      aria-label="Choice destination"
                      disabled={stale}
                      onChange={(e) => patch({ target: e.target.value })}
                    >
                      {targets.map((id) => (
                        <option key={id} value={id}>
                          {name(id)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown trigger="parent" aria-hidden="true" />
                  </span>
                </label>
                <label className="pr-step-name">
                  Choice label
                  <input
                    aria-label="Choice label"
                    type="text"
                    value={row.label}
                    placeholder={name(row.target)}
                    disabled={stale}
                    aria-invalid={!validBranchLabel(row.label) && !plan?.ok}
                    onKeyDown={(e) => {
                      if (!e.nativeEvent.isComposing && e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
                        e.preventDefault();
                        if (index + 1 < rows.length) {
                          flushSync(() => choose(index + 1));
                          e.currentTarget.select();
                        } else ref.current?.querySelector<HTMLButtonElement>('button[type=submit]')?.focus();
                      }
                    }}
                    onChange={(e) => patch({ label: e.target.value })}
                  />
                </label>
                <div className="pr-choice-actions">
                  <button
                    type="button"
                    aria-label="Move choice up"
                    title="Move up · Shift ↑"
                    disabled={stale || index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp trigger="auto" />
                  </button>
                  <button
                    type="button"
                    aria-label="Move choice down"
                    title="Move down · Shift ↓"
                    disabled={stale || index === rows.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown trigger="auto" />
                  </button>
                  <button
                    type="button"
                    aria-label="Remove choice"
                    title="Remove choice"
                    disabled={stale}
                    onClick={() => {
                      flushSync(() =>
                        change(
                          rows.filter((_, i) => i !== index),
                          Math.max(0, Math.min(index, rows.length - 2)),
                        ),
                      );
                      ref.current?.querySelector<HTMLButtonElement>('[aria-label="Add choice"]')?.focus();
                    }}
                  >
                    <Trash2 trigger="auto" />
                    Remove
                  </button>
                </div>
              </>
            )}
          </div>
          {message && (
            <p className="pr-sequence-message" role="alert">
              {message}
            </p>
          )}
        </div>
        <footer>
          {plan?.ok && plan.removed.length > 0 && (
            <p role="status" className="pr-choice-removal">
              Saving will remove {plan.removed.length}{' '}
              {plan.removed.length === 1 ? 'connector' : 'connectors'}. Cards stay on the board.
            </p>
          )}
          {linked && (
            <label>
              <input type="checkbox" checked={review} onChange={(e) => check(e.target.checked)} />
              Review screens next
            </label>
          )}
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button type="submit" disabled={!stale && !canSave} title="Save · Ctrl / ⌘ Enter">
            {stale ? 'Reload choices' : 'Save choices'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
