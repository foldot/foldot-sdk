import type { ChoiceRename } from './flow-choices';
import { NoteChooser, DesignPicker, designFrames } from './design-picker';
import { linkedScreenDesign, type ScreenDesign } from './screen-design';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Sync as RefreshCw, X } from 'kubai-icons-react/line';
import { firstSheet, type Board } from './model';
import { prototypeSource, prototypeSources, reviewPrototype, type PrototypeChange } from './storyboard';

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
  newStep,
  close,
  applied,
}: {
  board: Board;
  frameId: string;
  renames?: ChoiceRename[];
  newStep?: string;
  close: () => void;
  applied: (frames: string[]) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [revision, read] = useState(() => board.get());
  const [renames, setRenames] = useState(initialRenames);
  const [linkChoices, link] = useState(false);
  const [extra, include] = useState<string[]>(newStep ? [newStep] : []);
  const options = useMemo(
    () => designFrames(revision).filter((f) => !f.sourceNote && !f.storyRoot),
    [revision],
  );
  const [design, choose] = useState(() => linkedScreenDesign(revision.shapes, frameId));
  const [error, warn] = useState('');
  const [selection, chooseGroups] = useState<Set<string>>();
  const [query, search] = useState('');
  const [screenId, filterScreen] = useState('');
  const [field, filterField] = useState<PrototypeChange['field'] | ''>('');
  const searchBox = useRef<HTMLInputElement>(null);
  const filtered = !!(query.trim() || screenId || field);
  const clear = () => {
    search('');
    filterScreen('');
    filterField('');
    searchBox.current?.focus();
  };
  const stale = revision !== board.get();
  const screens = useMemo(() => prototypeSources(revision.shapes, frameId) ?? [], [revision, frameId]);
  const page = screens[0]?.page ?? firstSheet.id;
  const ids = useMemo(() => new Set(screens.map((f) => f.sourceNote)), [screens]);
  const diagram = useMemo(
    () => revision.shapes.some((s) => ids.has(s.id) && s.kind !== 'note'),
    [ids, revision],
  );
  const label = diagram ? 'Update from flow' : 'Update from notes';
  const sources = useMemo(() => new Map(revision.shapes.map((s) => [s.id, s])), [revision]);
  const candidates = useMemo(
    () =>
      revision.shapes.filter(
        (s) => prototypeSource(s, sources) && !ids.has(s.id) && (s.page ?? firstSheet.id) === page,
      ),
    [revision, sources, ids, page],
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
  const results = useMemo(
    () => plan?.findChanges({ query, frameId: screenId || undefined, field: field || undefined }),
    [plan, query, screenId, field],
  );
  const screenLabels = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of plan?.screens ?? []) counts.set(f.title, (counts.get(f.title) ?? 0) + 1);
    return (
      plan?.screens.map((f, i) => ({
        ...f,
        title: counts.get(f.title)! > 1 ? f.title + ' · ' + (i + 1) : f.title,
      })) ?? []
    );
  }, [plan]);
  const matches = new Set(results?.matches);
  const visible = new Set(results?.indices);
  const scope = new Set(results?.groups);
  const groups = (plan?.groups ?? []).filter((g) => scope.has(g.id));
  const byRow = new Map(groups.flatMap((g) => g.indices.map((index) => [index, g] as const)));
  const selected = groups.filter((g) => !selection || selection.has(g.id));
  const count = selected.reduce((total, group) => total + group.indices.length, 0);
  const available = byRow.size;
  const changeSelection = (ids: Iterable<string>, checked: boolean) => {
    const next = new Set(selection ?? plan?.groups.map((g) => g.id));
    for (const id of ids) {
      if (checked) next.add(id);
      else next.delete(id);
    }
    chooseGroups(next);
  };

  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const refresh = () => {
    read(board.get());
    // After a partial selection, newly proposed groups need an explicit choice.
    // Keep the user's selections by identity instead of by list position.
    link(false);
    setRenames(undefined);
    include([]);
    choose(linkedScreenDesign(board.get().shapes, frameId));
    warn('');
  };
  const canLink = linkChoices && !filtered;
  const ready = !!plan && (count > 0 || (canLink && plan.linkable > 0));
  function apply() {
    if (!plan || !ready || stale) return;
    try {
      const frames = plan.apply({ linkChoices: canLink, groups: selected.map((g) => g.id) });
      applied(frames);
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
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Escape' && filtered && !stale) {
          e.preventDefault();
          clear();
          return;
        }
        if (!e.ctrlKey && !e.metaKey) return;
        if (e.code === 'KeyF' && searchBox.current) {
          e.preventDefault();
          searchBox.current.focus();
          searchBox.current.select();
          return;
        }
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (!e.repeat) apply();
      }}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <header>
        <span className="pr-story-icon">
          <RefreshCw trigger="auto" size={19} />
        </span>
        <div>
          <h2>{label}</h2>
          <p>
            {screens[0]?.flowName || 'Prototype'} · {screens.length} linked screens
          </p>
        </div>
        <button aria-label="Close review" onClick={close}>
          <X trigger="auto" size={18} />
        </button>
      </header>
      <div className="pr-story-body" role="region" aria-label="Prototype changes" tabIndex={0}>
        {stale ? (
          <p role="status">The board changed. Refresh to review the latest sources.</p>
        ) : (
          <>
            <p>
              {filtered
                ? 'Only checked changes shown here will apply.'
                : 'Choose which changes to apply. Unchecked changes stay available for review.'}
            </p>
            {plan && (plan.changes.length > 1 || filtered) && (
              <div className="pr-story-filters" role="group" aria-label="Filter prototype changes">
                <input
                  type="search"
                  aria-label="Find prototype changes"
                  aria-keyshortcuts="Control+f Meta+f"
                  placeholder="Find a screen, label or value"
                  ref={searchBox}
                  value={query}
                  onChange={(e) => search(e.currentTarget.value)}
                  maxLength={256}
                />
                <select
                  aria-label="Filter by screen"
                  value={screenId}
                  onChange={(e) => filterScreen(e.currentTarget.value)}
                >
                  <option value="">All screens</option>
                  {screenId && !plan.screens.some((f) => f.id === screenId) && (
                    <option value={screenId}>Unavailable screen</option>
                  )}
                  {screenLabels.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.title}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by change type"
                  value={field}
                  onChange={(e) => filterField(e.currentTarget.value as typeof field)}
                >
                  <option value="">All changes</option>
                  {(['Title', 'Button', 'Navigation', 'Accent', 'Number', 'Screen'] as const).map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {!!plan?.linkable && !filtered && (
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
                  <div className="pr-story-tally">
                    {groups.length > 1 && (
                      <label className="pr-review-check">
                        <input
                          type="checkbox"
                          aria-label={filtered ? 'Select matching changes' : 'Select all changes'}
                          checked={selected.length === groups.length}
                          ref={(el) => {
                            if (el) el.indeterminate = selected.length > 0 && selected.length < groups.length;
                          }}
                          onChange={(e) => changeSelection(scope, e.target.checked)}
                        />
                      </label>
                    )}
                    <strong aria-live="polite">
                      {filtered && !visible.size
                        ? 'No matching changes'
                        : count !== available || filtered
                          ? count + ' of ' + available + ' selected'
                          : available === 0
                            ? canLink && plan.linkable
                              ? 'Ready to link source connectors'
                              : 'No changes to apply'
                            : plan.count === 1
                              ? '1 change'
                              : plan.count + ' changes'}
                    </strong>
                    {visible.size > available && <span>{visible.size - available} kept</span>}
                    {filtered && (
                      <button type="button" className="pr-clear-review" onClick={clear}>
                        Show all
                      </button>
                    )}
                  </div>
                  {filtered && visible.size > matches.size && (
                    <p className="pr-review-context">
                      Includes {visible.size - matches.size} linked{' '}
                      {visible.size - matches.size === 1 ? 'change' : 'changes'} outside the filter.
                    </p>
                  )}
                  {visible.size > 0 && (
                    <ul>
                      {plan.changes.map(({ screen, field, before, after, kept, destination }, i) => {
                        if (!visible.has(i)) return null;
                        const group = byRow.get(i);
                        const selectable =
                          group && (filtered || groups.length > 1 || !!selection || !!plan.linkable);
                        const later = !!group && !!selection && !selection.has(group.id);
                        const caption = destination?.oldLabel ?? after ?? before ?? '';
                        return (
                          <li
                            key={i}
                            className={selectable ? 'pr-pick-change' : undefined}
                            data-later={later || undefined}
                          >
                            {selectable && (
                              <label className="pr-review-check">
                                <input
                                  type="checkbox"
                                  checked={!later}
                                  aria-label={screen + ' · ' + field + ' · ' + caption}
                                  onChange={(e) => changeSelection([group.id], e.target.checked)}
                                />
                              </label>
                            )}
                            <div className="pr-story-row">
                              <span>
                                {screen} · {field}
                                {!matches.has(i) && ' · Linked'}
                              </span>
                              <b data-kept={!!kept} data-removed={after === undefined && !kept}>
                                {later
                                  ? 'Later'
                                  : kept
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
                                {after !== undefined && before !== undefined && <ArrowRight trigger="auto" size={15} />}
                                {after !== undefined && <Value value={after} />}
                                {kept && <span>{kept}</span>}
                              </div>
                            )}
                            {group && group.indices.length > 1 && (
                              <small className="pr-review-together">
                                {group.indices.length} changes apply together
                              </small>
                            )}
                          </li>
                        );
                      })}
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
          <button
            className="pr-story-apply"
            onClick={apply}
            disabled={!ready}
            aria-keyshortcuts="Control+Enter Meta+Enter"
            title="Apply selected changes · Ctrl/⌘ Enter"
          >
            {filtered ? 'Apply shown' : 'Apply changes'}
          </button>
        )}
      </footer>
    </dialog>
  );
}
