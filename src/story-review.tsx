import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Plus, RefreshCw, X } from 'lucide-react';
import { firstSheet, type Board } from './model';
import { prototypeSources, reviewPrototype } from './storyboard';

function Value({ value }: { value: string }) {
  return (
    <span className="pr-change-value">
      {/^#[0-9a-f]{6}$/i.test(value) && <i style={{ background: value }} />}
      {value}
    </span>
  );
}
export function StoryReview({
  board,
  frameId,
  close,
  applied,
}: {
  board: Board;
  frameId: string;
  close: () => void;
  applied: (frames: string[]) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [revision, read] = useState(() => board.get());
  const [extra, include] = useState<string[]>([]);
  const [error, warn] = useState('');
  const stale = revision !== board.get();
  const screens = prototypeSources(revision.shapes, frameId) ?? [];
  const page = screens[0]?.page ?? firstSheet.id;
  const ids = new Set(screens.map((f) => f.sourceNote));
  const candidates = revision.shapes.filter(
    (s) =>
      s.kind === 'note' &&
      !s.hidden &&
      !s.locked &&
      !s.parent &&
      !s.group &&
      !ids.has(s.id) &&
      (s.page ?? firstSheet.id) === page,
  );
  const preview = useMemo(() => {
    try {
      return { plan: reviewPrototype(board, frameId, extra) };
    } catch (e) {
      return { message: e instanceof Error ? e.message : 'Unable to review this prototype.' };
    }
  }, [revision, extra, board, frameId]);
  const plan = preview.plan;
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const refresh = () => {
    read(board.get());
    include([]);
    warn('');
  };
  function apply() {
    if (!plan?.count || stale) return;
    try {
      plan.apply();
      applied(plan.frames);
    } catch (e) {
      warn(e instanceof Error ? e.message : 'Could not apply these changes.');
    }
  }
  return (
    <dialog
      ref={ref}
      className="pr-story-review"
      onPaste={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
      onCopy={(e) => e.stopPropagation()}
      aria-label="Update from notes"
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <header>
        <span className="pr-story-icon">
          <RefreshCw size={19} />
        </span>
        <div>
          <h2>Update from notes</h2>
          <p>
            {screens[0]?.flowName || 'Prototype'} · {screens.length} linked screens
          </p>
        </div>
        <button aria-label="Close review" onClick={close}>
          <X size={18} />
        </button>
      </header>
      <div className="pr-story-body" role="region" aria-label="Prototype changes" tabIndex={0}>
        {stale ? (
          <p role="status">The board changed. Refresh to review the latest notes.</p>
        ) : preview.message ? (
          <p role="alert">{preview.message}</p>
        ) : (
          plan && (
            <>
              <p>Review the changes before updating. Your notes stay as they are.</p>
              {!!candidates.length && screens.length < 12 && (
                <details>
                  <summary>
                    <Plus size={16} />
                    Include more notes{extra.length ? ' (' + extra.length + ')' : ''}
                  </summary>
                  {candidates.map((s) => (
                    <label key={s.id}>
                      <input
                        type="checkbox"
                        checked={extra.includes(s.id)}
                        disabled={!extra.includes(s.id) && extra.length + screens.length >= 12}
                        onChange={(e) =>
                          include(e.target.checked ? [...extra, s.id] : extra.filter((id) => id !== s.id))
                        }
                      />
                      <i style={{ background: s.fill }} />
                      <span>{s.text.trim() || 'Untitled note'}</span>
                    </label>
                  ))}
                </details>
              )}
              <div className="pr-story-tally" role="status">
                <strong>
                  {plan.count === 0
                    ? 'No changes to apply'
                    : plan.count === 1
                      ? '1 change'
                      : plan.count + ' changes'}
                </strong>
                {plan.changes.length > plan.count && <span>{plan.changes.length - plan.count} kept</span>}
              </div>
              {plan.changes.length > 0 && (
                <ul>
                  {plan.changes.map(({ screen, field, before, after, kept }, i) => (
                    <li key={i}>
                      <div className="pr-story-row">
                        <span>
                          {screen} · {field}
                        </span>
                        <b data-kept={!!kept} data-removed={after === undefined && !kept}>
                          {kept
                            ? 'Keep'
                            : before === undefined
                              ? 'Add'
                              : after === undefined
                                ? 'Remove'
                                : 'Update'}
                        </b>
                      </div>
                      <div className="pr-story-diff">
                        {before !== undefined && <Value value={before} />}
                        {after !== undefined && before !== undefined && <ArrowRight size={15} />}
                        {after !== undefined && <Value value={after} />}
                        {kept && <span>{kept}</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <footer>
        <button onClick={close}>Cancel</button>
        {stale ? (
          <button className="pr-story-apply" onClick={refresh}>
            Refresh preview
          </button>
        ) : (
          <button className="pr-story-apply" onClick={apply} disabled={!plan?.count}>
            Apply changes
          </button>
        )}
      </footer>
    </dialog>
  );
}
