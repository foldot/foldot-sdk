import type { ChoiceRename } from './flow-choices';
import { NoteChooser, DesignPicker, designFrames } from './design-picker';
import { linkedScreenDesign, type ScreenDesign } from './screen-design';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, RefreshCw, X } from 'lucide-react';
import { firstSheet, type Board } from './model';
import { prototypeSource, prototypeSources, reviewPrototype } from './storyboard';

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
  renames: initialRenames,
  close,
  applied,
}: {
  board: Board;
  frameId: string;
  renames?: ChoiceRename[];
  close: () => void;
  applied: (frames: string[]) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [revision, read] = useState(() => board.get());
  const [renames, setRenames] = useState(initialRenames);
  const [linkChoices, link] = useState(false);
  const [extra, include] = useState<string[]>([]);
  const options = useMemo(
    () => designFrames(revision).filter((f) => !f.sourceNote && !f.storyRoot),
    [revision],
  );
  const [design, choose] = useState(() => linkedScreenDesign(revision.shapes, frameId));
  const [error, warn] = useState('');
  const stale = revision !== board.get();
  const screens = prototypeSources(revision.shapes, frameId) ?? [];
  const page = screens[0]?.page ?? firstSheet.id;
  const ids = new Set(screens.map((f) => f.sourceNote));
  const diagram = revision.shapes.some((s) => ids.has(s.id) && s.kind !== 'note');
  const label = diagram ? 'Update from flow' : 'Update from notes';
  const sources = useMemo(() => new Map(revision.shapes.map((s) => [s.id, s])), [revision]);
  const candidates = revision.shapes.filter(
    (s) => prototypeSource(s, sources) && !ids.has(s.id) && (s.page ?? firstSheet.id) === page,
  );
  const preview = useMemo(() => {
    try {
      return { plan: reviewPrototype(board, frameId, extra, design, renames) };
    } catch (e) {
      return { message: e instanceof Error ? e.message : 'Unable to review this prototype.' };
    }
  }, [revision, extra, board, frameId, design, renames]);
  const plan = preview.plan;
  const connected = plan?.connected ?? [];

  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const refresh = () => {
    read(board.get());
    link(false);
    setRenames(undefined);
    include([]);
    choose(linkedScreenDesign(board.get().shapes, frameId));
    warn('');
  };
  const ready = !!plan && (plan.count > 0 || (linkChoices && plan.linkable > 0));
  function apply() {
    if (!plan || !ready || stale) return;
    try {
      plan.apply({ linkChoices });
      applied(plan.frames);
    } catch (e) {
      warn(e instanceof Error ? e.message : 'Could not apply these changes.');
    }
  }
  return (
    <dialog
      ref={ref}
      className={'pr-story-review' + (extra.length && design ? ' pr-design-dialog' : '')}
      onPaste={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
      onCopy={(e) => e.stopPropagation()}
      aria-label={label}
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
          <h2>{label}</h2>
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
          <p role="status">The board changed. Refresh to review the latest sources.</p>
        ) : (
          <>
            <p>Review the changes before updating. Your source objects stay as they are.</p>
            {!!plan?.linkable && (
              <label className="pr-link-choices">
                <input type="checkbox" checked={linkChoices} onChange={(e) => link(e.target.checked)} />
                Link {plan.linkable} {plan.linkable === 1 ? 'button' : 'buttons'} to source connectors
              </label>
            )}
            {connected.length > 0 && (
              <div className="pr-connected-steps">
                <p>
                  {connected.length === 1
                    ? '1 connected step has no screen.'
                    : connected.length + ' connected steps have no screens.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    include([...extra, ...connected]);
                    warn('');
                  }}
                >
                  Include connected steps
                </button>
              </div>
            )}
            {!!candidates.length && (
              <NoteChooser
                candidates={candidates}
                selected={extra}
                select={include}
                existing={screens.length}
                sources={sources}
                diagram={diagram}
              />
            )}
            {!!extra.length && !!options.length && (
              <DesignPicker
                data={revision}
                options={options}
                design={design}
                choose={choose}
                preview={plan?.additions}
                optional
                diagram={diagram}
              />
            )}
            {preview.message ? (
              <p role="alert">{preview.message}</p>
            ) : (
              plan && (
                <>
                  <div className="pr-story-tally" role="status">
                    <strong>
                      {plan.count === 0
                        ? linkChoices && plan.linkable
                          ? 'Ready to link source connectors'
                          : 'No changes to apply'
                        : plan.count === 1
                          ? '1 change'
                          : plan.count + ' changes'}
                    </strong>
                    {plan.changes.length > plan.count && <span>{plan.changes.length - plan.count} kept</span>}
                  </div>
                  {plan.changes.length > 0 && (
                    <ul>
                      {plan.changes.map(({ screen, field, before, after, kept, destination }, i) => (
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
                          {destination ? (
                            <dl className="pr-story-route">
                              <dt>From</dt>
                              <dd>
                                <strong>{destination.oldLabel}</strong>
                                <span>{destination.oldTitle}</span>
                              </dd>
                              <dt>To</dt>
                              <dd>
                                <strong>{destination.newLabel}</strong>
                                <span>{destination.newTitle}</span>
                              </dd>
                            </dl>
                          ) : (
                            <div className="pr-story-diff">
                              {before !== undefined && <Value value={before} />}
                              {after !== undefined && before !== undefined && <ArrowRight size={15} />}
                              {after !== undefined && <Value value={after} />}
                              {kept && <span>{kept}</span>}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )
            )}
          </>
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
          <button className="pr-story-apply" onClick={apply} disabled={!ready}>
            Apply changes
          </button>
        )}
      </footer>
    </dialog>
  );
}
