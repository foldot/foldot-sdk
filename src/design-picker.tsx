import { ScreenFinder, screenTitles } from './screen-finder';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Search, Plus, PanelsTopLeft, X, Route, ArrowRight, RotateCcw } from 'kubai-icons-react/line';
import { firstSheet, type Board, type Shape, type DocumentData } from './model';
import { screenDesign, type ScreenDesign } from './screen-design';
import {
  sourcePath,
  prototypeSource,
  canPrototype,
  prototypeFromNotes,
  planFlowPrototype,
  prototypeStarts,
} from './storyboard';
import { frameScene, projectScene, vector } from './scene';

function fieldsAvailable(shapes: Shape[], design: ScreenDesign) {
  const children = shapes.filter((s) => !s.hidden && s.parent === design.frame);
  const has = (id: string, kind: Shape['kind']) => children.some((s) => s.id === id && s.kind === kind);
  return (
    has(design.title, 'text') &&
    has(design.action, 'button') &&
    (!design.index || has(design.index, 'text')) &&
    (!design.accent || has(design.accent, 'rect'))
  );
}

export function designFrames(data: DocumentData) {
  const titles = new Set<string>(),
    buttons = new Set<string>();
  for (const layer of data.shapes) {
    if (layer.parent && !layer.hidden) {
      if (layer.kind === 'text') titles.add(layer.parent);
      if (layer.kind === 'button') buttons.add(layer.parent);
    }
  }
  return data.shapes.filter(
    (s) => s.kind === 'frame' && !s.parent && !s.hidden && titles.has(s.id) && buttons.has(s.id),
  );
}

function ScreenPreview({
  items,
  interactive,
  outline,
}: {
  items: Shape[];
  interactive?: boolean;
  outline?: boolean;
}) {
  const [step, choose] = useState(0);
  const [finding, find] = useState(false);
  const frames = useMemo(() => items.filter((s) => s.kind === 'frame' && !s.parent), [items]);
  const titles = useMemo(() => screenTitles(frames, items), [frames, items]);
  const positions = useMemo(() => new Map(frames.map((s, i) => [s.id, i])), [frames]);
  const scene = useMemo(() => projectScene(items), [items]);
  const index = Math.min(step, frames.length - 1);
  const current = frames[index];
  const url = useMemo(() => {
    if (!current) return;
    const layers = frameScene(scene, current).map((s) =>
      s.kind === 'wire' ? s : { ...s, to: undefined, interaction: undefined, condition: undefined },
    );
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(vector(layers, current).svg);
  }, [scene, current]);

  const actions = items.filter((s) => s.parent === current?.id && s.storySlot?.role === 'action' && s.to);
  const title = titles[index];
  const long = frames.length > 8;
  const offset = long ? Math.floor(index / 8) * 8 : 0;
  const block = frames.slice(offset, offset + 8);
  const jump = long && (
    <button type="button" className="pr-screen-search" aria-label="Go to screen" onClick={() => find(true)}>
      <Search trigger="auto" aria-hidden="true" /> Go to screen{' '}
      <b>
        {index + 1} / {frames.length}
      </b>
    </button>
  );
  const steps = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const nav = steps.current;
    const active = nav?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (!nav || !active) return;
    const r = active.getBoundingClientRect(),
      box = nav.getBoundingClientRect();
    if (r.left < box.left || r.right > box.right)
      nav.scrollLeft += r.left - box.left - (box.width - r.width) / 2;
    if (r.top < box.top || r.bottom > box.bottom)
      nav.scrollTop += r.top - box.top - (box.height - r.height) / 2;
  }, [index]);
  const links = useRef<HTMLDivElement>(null);
  const follow = useRef(false);
  useLayoutEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    const button = links.current?.querySelector('button');
    button?.focus({ preventScroll: true });
    // On a short screen the footer can hide the second row of choices.
    // Keep focus visible even when the entire group does not fit.
    links.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    button?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [index]);
  if (!current) return null;
  return (
    <>
      {finding && (
        <ScreenFinder frames={frames} scene={items} index={index} choose={choose} close={() => find(false)} />
      )}
      <div className="pr-design-preview" data-outline={outline || undefined}>
        {outline && (
          <div className="pr-screen-steps">
            {jump}
            <nav ref={steps} aria-label="Flow steps">
              {block.map((s, j) => {
                const i = j + offset;
                return (
                  <button
                    type="button"
                    key={s.id}
                    aria-label={'Preview ' + s.text + ' ' + titles[i]}
                    aria-pressed={i === index}
                    onClick={() => choose(i)}
                  >
                    <b>{String(i + 1).padStart(2, '0')}</b>{' '}
                    <span>{titles[i]}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}
        <div className="pr-preview-content">
          {interactive && (
            <strong role="status">
              {current.text} · {title}
            </strong>
          )}
          <img
            alt={'Preview of ' + current.text}
            src={url}
            onClick={
              interactive
                ? (event) => {
                    const rect = event.currentTarget.getBoundingClientRect();
                    const x = ((event.clientX - rect.left) * current.width) / rect.width;
                    const y = ((event.clientY - rect.top) * current.height) / rect.height;
                    const hit = actions.find(
                      (a) => x >= a.x && x <= a.x + a.width && y >= a.y && y <= a.y + a.height,
                    );
                    const dest = hit && positions.get(hit.to!);
                    if (dest !== undefined && dest >= 0) choose(dest);
                  }
                : undefined
            }
          />
          {interactive && (
            <div ref={links} className="pr-preview-links" role="group" aria-label="Try a branch">
              {actions.map((action) => {
                const dest = positions.get(action.to!);
                if (dest === undefined) return null;
                return (
                  <button
                    type="button"
                    key={action.id}
                    title={frames[dest].text}
                    onClick={() => {
                      follow.current = true;
                      choose(dest);
                    }}
                  >
                    <span>{action.text}</span>
                    {dest === 0 ? <RotateCcw trigger="auto" /> : <ArrowRight trigger="auto" />}
                  </button>
                );
              })}
            </div>
          )}
          {!outline && jump}
          {!outline && frames.length > 1 && !long && (
            <div role="group" aria-label="Preview screens">
              {frames.map((s, i) => (
                <button
                  type="button"
                  aria-pressed={i === index}
                  key={s.id}
                  onClick={() => choose(i)}
                  aria-label={'Preview ' + s.text}
                >
                  {s.text.replace(/^Screen /, '')}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export function DesignPicker({
  data,
  options,
  design,
  choose,
  preview,
  optional = false,
  diagram = false,
  interactive = false,
}: {
  data: DocumentData;
  options: Shape[];
  design?: ScreenDesign;
  choose: (value: ScreenDesign | undefined) => void;
  preview?: Shape[];
  optional?: boolean;
  diagram?: boolean;
  interactive?: boolean;
}) {
  if (!options.length && interactive)
    return preview?.length ? <ScreenPreview items={preview} interactive outline /> : null;
  if (!options.length)
    return (
      <p>Make a visible top-level frame with a text layer and a button directly inside it, then try again.</p>
    );
  const layers = data.shapes.filter((s) => s.parent === design?.frame && !s.hidden);
  const pages = new Map((data.pages ?? [firstSheet]).map((p) => [p.id, p.name]));
  const frameLabels = options.map(
    (f, i) =>
      (pages.size > 1 ? pages.get(f.page ?? firstSheet.id) + ' / ' : '') + (f.text || 'Frame ' + (i + 1)),
  );
  const totals = new Map<string, number>();
  for (const name of frameLabels) totals.set(name, (totals.get(name) ?? 0) + 1);
  const fields = [
    ['title', 'Title layer', 'text'],
    ['action', 'Button layer', 'button'],
    ['index', 'Step number', 'text'],
    ['accent', diagram ? 'Step color' : 'Note color', 'rect'],
  ] as const;
  const sourceLabel = interactive ? 'Screen design' : optional ? 'Design for new screens' : 'Source frame';
  return (
    <>
      <div className="pr-design-grid">
        <div>
          <label>
            {sourceLabel}
            <select
              aria-label={sourceLabel}
              value={design?.frame ?? ''}
              onChange={(e) => choose(screenDesign(data.shapes, e.target.value))}
            >
              {optional && <option value="">Default design</option>}
              {options.map((f, i) => (
                <option value={f.id} key={f.id}>
                  {frameLabels[i]}
                  {totals.get(frameLabels[i])! > 1 && ' · ' + (i + 1)}
                </option>
              ))}
            </select>
          </label>
          {design &&
            fields.map(([key, label, kind]) => {
              const items = layers.filter((s) => s.kind === kind);
              const required = key === 'title' || key === 'action';
              if (!required && (!items.length || (key === 'index' && items.length < 2))) return null;
              return (
                <label key={key}>
                  {label}
                  <select
                    aria-label={label}
                    value={design[key] ?? ''}
                    onChange={(e) => {
                      const id = e.target.value;
                      choose({
                        ...design,
                        [key]: id || undefined,
                        ...(key === 'title' && id === design.index && { index: undefined }),
                      });
                    }}
                  >
                    {!required && <option value="">Keep original</option>}
                    {items.map((s, i) => (
                      <option key={s.id} value={s.id} disabled={key === 'index' && s.id === design.title}>
                        {s.name?.trim() || s.text.trim().slice(0, 55) || kind + ' ' + (i + 1)}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
          {design && (
            <label className="pr-link-appearance">
              <input
                type="checkbox"
                checked={!!design.linked}
                onChange={(e) => choose({ ...design, linked: e.target.checked, followLayout: false })}
              />
              Link appearance
            </label>
          )}
          {design?.linked && (
            <label className="pr-link-appearance">
              <input
                type="checkbox"
                checked={!!design.followLayout}
                onChange={(e) => choose({ ...design, followLayout: e.target.checked })}
              />
              Follow layout
            </label>
          )}
        </div>
        {(interactive || design) && !!preview?.length && (
          <ScreenPreview items={preview} interactive={interactive} />
        )}
      </div>
      {design && (
        <p className="pr-design-hint">
          {design.followLayout
            ? 'Screen size and layer placement follow the design. Move or resize a layer to override just those fields. Screen positions, content and step colors stay local.'
            : design.linked
              ? 'Colors, typography and corners follow the original layers. Text, positions, images and step colors stay local. Existing instances are copied.'
              : 'Make independent copies of visible artwork and text. Check the preview for content to remove.'}{' '}
          Only the chosen button is reused. Links come from the selected steps.
        </p>
      )}
    </>
  );
}

export function NoteChooser({
  candidates,
  selected,
  select,
  existing = 0,
  sources,
  diagram = false,
}: {
  candidates: Shape[];
  selected: string[];
  select: (next: string[]) => void;
  existing?: number;
  sources: ReadonlyMap<string, Shape>;
  diagram?: boolean;
}) {
  const [open, toggle] = useState(!existing && selected.length < 2);
  const [filter, show] = useState('');
  const [query, search] = useState('');
  const [page, go] = useState(0);
  const pageSize = 12;
  const checked = useMemo(() => new Set(selected), [selected]);
  const paths = useMemo(() => {
    const names = new Map<string, string>();
    for (const s of candidates)
      if (s.parent && !names.has(s.parent)) names.set(s.parent, sourcePath(s, sources));
    return names;
  }, [candidates, sources]);
  const term = query.trim().toLowerCase();
  const matches = candidates.filter(
    (s) =>
      (!filter || !paths.has(filter) || s.parent === filter) &&
      (!term || s.text.toLowerCase().includes(term) || s.name?.toLowerCase().includes(term)),
  );
  const current = Math.max(0, Math.min(page, Math.ceil(matches.length / pageSize) - 1));
  const visible = matches.slice(current * pageSize, current * pageSize + pageSize);
  return (
    <details open={open} onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>
        <Plus trigger="auto" size={16} />
        {diagram || paths.size > 0
          ? existing
            ? 'Include more steps'
            : 'Choose steps'
          : existing
            ? 'Include more notes'
            : 'Choose notes'}
        {selected.length ? ' (' + selected.length + ')' : ''}
      </summary>
      {open && paths.size > 0 && (
        <label className="pr-source-filter">
          Filter by frame
          <select
            aria-label="Filter by frame"
            value={paths.has(filter) ? filter : ''}
            onChange={(event) => {
              show(event.target.value);
              go(0);
            }}
          >
            <option value="">All steps</option>
            {[...paths].map(([id, path]) => (
              <option key={id} value={id}>
                {path}
              </option>
            ))}
          </select>
        </label>
      )}
      {open && candidates.length > pageSize && (
        <>
          <label className="pr-source-filter">
            Find steps
            <input
              type="search"
              aria-label="Find steps"
              value={query}
              placeholder="Title or layer name"
              onChange={(event) => {
                search(event.target.value);
                go(0);
              }}
            />
          </label>
          <div className="pr-step-page">
            <small role="status">
              {matches.length
                ? current * pageSize +
                  1 +
                  '–' +
                  (current * pageSize + visible.length) +
                  ' of ' +
                  matches.length
                : 'No matching steps'}
            </small>
            <button type="button" disabled={!current} onClick={() => go(current - 1)}>
              Previous
            </button>
            <button
              type="button"
              disabled={(current + 1) * pageSize >= matches.length}
              onClick={() => go(current + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}
      {open &&
        visible.map((s) => (
          <label key={s.id}>
            <input
              type="checkbox"
              checked={checked.has(s.id)}
              onChange={(e) =>
                select(e.target.checked ? [...selected, s.id] : selected.filter((id) => id !== s.id))
              }
            />
            <i style={{ background: s.fill }} />
            <span className="pr-source-step">
              {s.text.trim() || s.name || (s.kind === 'note' ? 'Untitled note' : s.kind)}
              {s.parent && <small title={paths.get(s.parent)}>{paths.get(s.parent)}</small>}
            </span>
          </label>
        ))}
    </details>
  );
}

export function DesignDialog({
  board,
  noteIds: initialNotes,
  connected = false,
  close,
  applied,
}: {
  board: Board;
  noteIds: string[];
  connected?: boolean;
  close: () => void;
  applied: (screens: string[]) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [revision, read] = useState(() => board.get());
  const [noteIds, select] = useState(initialNotes);
  const selected = initialNotes[0];
  const routes = useMemo(
    () => (connected ? prototypeStarts(revision.shapes, selected) : undefined),
    [connected, revision, selected],
  );
  // Keep the chosen start across a refresh only while it still leads here.
  const entryIds = useMemo(() => new Set(routes?.entries), [routes]);
  const [chosen, setStart] = useState(routes?.suggested);
  const start = chosen && routes?.starts.includes(chosen) ? chosen : '';
  const pickingStart = !!routes?.starts.length && (routes.starts.length > 1 || start !== selected);
  const [page] = useState(() => revision.shapes.find((s) => s.id === initialNotes[0])?.page ?? firstSheet.id);
  const sources = useMemo(() => new Map(revision.shapes.map((s) => [s.id, s])), [revision]);
  const availableNotes = (data: DocumentData) => {
    const ids = data === revision ? sources : new Map(data.shapes.map((s) => [s.id, s]));
    return data.shapes.filter((s) => prototypeSource(s, ids) && (s.page ?? firstSheet.id) === page);
  };
  const candidates = useMemo(() => availableNotes(revision), [revision, page]);
  const options = useMemo(() => designFrames(revision), [revision]);
  const defaultDesign = !options.length;
  const [design, choose] = useState(() =>
    !connected && options.length ? screenDesign(revision.shapes, options[0].id) : undefined,
  );
  const [error, warn] = useState('');
  const stale = revision !== board.get();
  const preview = useMemo(() => {
    if (connected) {
      if (revision !== board.get()) return {};
      try {
        if (!start)
          return routes?.starts.length
            ? {}
            : { message: 'Connect this step to another visible, unlocked step on this page.' };
        const plan = planFlowPrototype(board, start, design);
        return { items: plan.preview, plan };
      } catch (e) {
        return { message: e instanceof Error ? e.message : 'Could not trace this flow.' };
      }
    }
    if (!design && !defaultDesign) return {};
    const ids = new Set(noteIds);
    const notes = candidates.filter((s) => ids.has(s.id));
    if (notes.length !== noteIds.length || !canPrototype(notes, sources)) return {};
    try {
      return { items: prototypeFromNotes(notes, revision.shapes, design) };
    } catch (e) {
      return { message: e instanceof Error ? e.message : 'Could not prepare this design.' };
    }
  }, [revision, noteIds, design, candidates, connected, board, start, routes]);
  const count = connected ? (preview.plan?.sources.length ?? 0) : noteIds.length;
  const diagram =
    connected || noteIds.some((id) => sources.get(id)?.kind !== 'note' || sources.get(id)?.parent);
  const title = connected ? 'Prototype from flow' : 'Use frame design';
  const unit = diagram ? 'steps' : 'notes';
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const create = () => {
    if (!preview.items || board.get() !== revision) return;
    try {
      if (preview.plan) applied(preview.plan.apply());
      else {
        board.edit(preview.items);
        applied(preview.items.filter((s) => s.kind === 'frame' && !s.parent).map((s) => s.id));
      }
    } catch {
      warn('Could not create these screens. Check board limits and available space.');
    }
  };
  return (
    <dialog
      ref={ref}
      className="pr-story-review pr-design-dialog"
      data-connected={connected || defaultDesign || undefined}
      data-long-flow={count > 8 || undefined}
      aria-label={title}
      onPaste={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
      onCopy={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <header>
        <span className="pr-story-icon">{connected ? <Route trigger="auto" size={20} /> : <PanelsTopLeft trigger="auto" size={20} />}</span>
        <div>
          <h2>{title}</h2>
          <p>
            {connected
              ? stale
                ? 'Preview paused'
                : count
                  ? count + ' connected steps · ' + count + ' new screens'
                  : pickingStart && !start
                    ? 'Choose a starting step'
                    : 'Check the starting step'
              : count < 2
                ? 'Choose at least 2 ' + unit + ' on this page'
                : count + ' ' + unit + ' · ' + count + ' new screens'}
          </p>
        </div>
        {!stale && pickingStart && (
          <label className="pr-source-filter pr-prototype-start">
            Start at
            <select
              aria-label="Start at"
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                warn('');
              }}
            >
              {!start && (
                <option value="" disabled>
                  Choose a step
                </option>
              )}
              {routes.starts.map((id, index) => {
                const s = sources.get(id)!;
                const name = s.text.trim().replace(/\s+/gu, ' ') || s.name || s.kind;
                const context = id === selected ? ' · Selected' : entryIds.has(id) ? ' · Entry' : '';
                return (
                  <option key={id} value={id}>
                    {index + 1}. {name}
                    {context}
                  </option>
                );
              })}
            </select>
          </label>
        )}
        <button aria-label="Close design" onClick={close}>
          <X trigger="auto" size={18} />
        </button>
      </header>
      <div className="pr-story-body" tabIndex={0} role="region" aria-label="Screen design">
        {stale ? (
          <p role="status">The board changed. Refresh to see the latest design.</p>
        ) : (
          <>
            {!start && pickingStart && (
              <p className="pr-flow-hint" role="status">
                Choose where to begin. The preview follows the arrows from that step.
              </p>
            )}
            {connected ? (
              preview.plan && (!pickingStart || preview.plan.containers.length || preview.plan.excluded) ? (
                <p className="pr-flow-hint">
                  {!pickingStart && 'Try a branch before creating screens.'}
                  {preview.plan.containers.length > 0 && (
                    <span className="pr-source-context">
                      Source {preview.plan.containers.length === 1 ? 'frame' : 'frames'} ·{' '}
                      {preview.plan.containers
                        .map((id) => sources.get(id)?.name || sources.get(id)?.text || 'Untitled frame')
                        .join(' · ')}
                    </span>
                  )}
                  {preview.plan.excluded > 0 && (
                    <span>
                      {' '}
                      {preview.plan.excluded} {preview.plan.excluded === 1 ? 'link skipped' : 'links skipped'}
                      . Hidden, locked and grouped steps or frames are skipped.
                    </span>
                  )}
                </p>
              ) : null
            ) : (
              <NoteChooser
                sources={sources}
                diagram={diagram}
                candidates={candidates}
                selected={noteIds}
                select={(next) => {
                  select(next);
                  warn('');
                }}
              />
            )}
            {!connected && defaultDesign && (
              <p className="pr-flow-hint">
                Using the default design. Choose at least two steps, or add a frame with a text layer and a
                button to use your own design.
              </p>
            )}
            <DesignPicker
              key={start}
              interactive={connected || defaultDesign}
              optional={connected}
              diagram={diagram}
              data={revision}
              options={options}
              design={design}
              choose={(d) => {
                choose(d);
                warn('');
              }}
              preview={preview.items}
            />
            {(preview.message || error) && <p role="alert">{preview.message || error}</p>}
          </>
        )}
      </div>
      <footer>
        <button onClick={close}>Cancel</button>
        {stale ? (
          <button
            className="pr-story-apply"
            onClick={() => {
              const next = board.get();
              read(next);
              const remaining = new Set(availableNotes(next).map((s) => s.id));
              select(noteIds.filter((id) => remaining.has(id)));
              const available = designFrames(next);
              const selected =
                available.find((s) => s.id === design?.frame) ?? (connected ? undefined : available[0]);
              const suggested = selected && screenDesign(next.shapes, selected.id);
              const valid = design && selected?.id === design.frame && fieldsAvailable(next.shapes, design);
              choose(valid ? design : suggested);
              warn('');
            }}
          >
            Refresh preview
          </button>
        ) : (
          <button className="pr-story-apply" disabled={!preview.items} onClick={create}>
            Create screens
          </button>
        )}
      </footer>
    </dialog>
  );
}
