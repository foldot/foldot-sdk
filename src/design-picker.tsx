import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Plus, PanelsTopLeft, X } from 'kubai-icons-react/line';
import { firstSheet, type Board, type Shape, type DocumentData } from './model';
import { screenDesign, type ScreenDesign } from './screen-design';
import { prototypeNote, canPrototype, prototypeFromNotes } from './storyboard';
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

function ScreenPreview({ items }: { items: Shape[] }) {
  const [step, choose] = useState(0);
  const frames = items.filter((s) => s.kind === 'frame' && !s.parent);
  const index = Math.min(step, frames.length - 1);
  const current = frames[index];
  const url = useMemo(() => {
    if (!current) return;
    const layers = frameScene(projectScene(items), current).map((s) =>
      s.kind === 'wire' ? s : { ...s, to: undefined, interaction: undefined, condition: undefined },
    );
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(vector(layers, current).svg);
  }, [items, current]);
  if (!current) return null;
  return (
    <div className="pr-design-preview">
      <img alt={'Preview of ' + current.text} src={url} />
      {frames.length > 1 && (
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
  );
}

export function DesignPicker({
  data,
  options,
  design,
  choose,
  preview,
  optional = false,
}: {
  data: DocumentData;
  options: Shape[];
  design?: ScreenDesign;
  choose: (value: ScreenDesign | undefined) => void;
  preview?: Shape[];
  optional?: boolean;
}) {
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
    ['accent', 'Note color', 'rect'],
  ] as const;
  return (
    <>
      <div className="pr-design-grid">
        <div>
          <label>
            {optional ? 'Design for new screens' : 'Source frame'}
            <select
              aria-label={optional ? 'Design for new screens' : 'Source frame'}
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
        {design && !!preview?.length && <ScreenPreview items={preview} />}
      </div>
      {design && (
        <p className="pr-design-hint">
          {design.followLayout
            ? 'Screen size and layer placement follow the design. Move or resize a layer to override just those fields. Screen positions, content and note colors stay local.'
            : design.linked
              ? 'Colors, typography and corners follow the original layers. Text, positions, images and note colors stay local. Existing instances are copied.'
              : 'Make independent copies of visible artwork and text. Check the preview for content to remove.'}{' '}
          Only the chosen button is reused. Links come from the notes.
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
}: {
  candidates: Shape[];
  selected: string[];
  select: (next: string[]) => void;
  existing?: number;
}) {
  const [open, toggle] = useState(!existing && selected.length < 2);
  return (
    <details open={open} onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>
        <Plus trigger="auto" size={16} />
        {existing ? 'Include more notes' : 'Choose notes'}
        {selected.length ? ' (' + selected.length + ')' : ''}
      </summary>
      {open &&
        candidates.map((s) => (
          <label key={s.id}>
            <input
              type="checkbox"
              checked={selected.includes(s.id)}
              disabled={!selected.includes(s.id) && selected.length + existing >= 12}
              onChange={(e) =>
                select(e.target.checked ? [...selected, s.id] : selected.filter((id) => id !== s.id))
              }
            />
            <i style={{ background: s.fill }} />
            <span>{s.text.trim() || 'Untitled note'}</span>
          </label>
        ))}
    </details>
  );
}

export function DesignDialog({
  board,
  noteIds: initialNotes,
  close,
  applied,
}: {
  board: Board;
  noteIds: string[];
  close: () => void;
  applied: (screens: string[]) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [revision, read] = useState(() => board.get());
  const [noteIds, select] = useState(initialNotes);
  const [page] = useState(() => revision.shapes.find((s) => s.id === initialNotes[0])?.page ?? firstSheet.id);
  const availableNotes = (data: DocumentData) =>
    data.shapes.filter((s) => prototypeNote(s) && (s.page ?? firstSheet.id) === page);
  const candidates = useMemo(() => availableNotes(revision), [revision, page]);
  const options = useMemo(() => designFrames(revision), [revision]);
  const [design, choose] = useState(() =>
    options.length ? screenDesign(revision.shapes, options[0].id) : undefined,
  );
  const [error, warn] = useState('');
  const stale = revision !== board.get();
  const preview = useMemo(() => {
    if (!design) return {};
    const ids = new Set(noteIds);
    const notes = candidates.filter((s) => ids.has(s.id));
    if (notes.length !== noteIds.length || !canPrototype(notes)) return {};
    try {
      return { items: prototypeFromNotes(notes, revision.shapes, design) };
    } catch (e) {
      return { message: e instanceof Error ? e.message : 'Could not prepare this design.' };
    }
  }, [revision, noteIds, design, candidates]);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const create = () => {
    if (!preview.items || board.get() !== revision) return;
    try {
      board.edit(preview.items);
      applied(preview.items.filter((s) => s.kind === 'frame' && !s.parent).map((s) => s.id));
    } catch {
      warn('Could not create these screens. Check board limits and available space.');
    }
  };
  return (
    <dialog
      ref={ref}
      className="pr-story-review pr-design-dialog"
      aria-label="Use frame design"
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
        <span className="pr-story-icon">
          <PanelsTopLeft trigger="auto" size={19} />
        </span>
        <div>
          <h2>Use frame design</h2>
          <p>
            {noteIds.length < 2
              ? 'Choose 2–12 notes on this page'
              : noteIds.length + ' notes · ' + noteIds.length + ' new screens'}
          </p>
        </div>
        <button aria-label="Close design" onClick={close}>
          <X trigger="auto" size={18} />
        </button>
      </header>
      <div className="pr-story-body" tabIndex={0} role="region" aria-label="Screen design">
        {stale ? (
          <p role="status">The board changed. Refresh to see the latest design.</p>
        ) : (
          <>
            <NoteChooser
              candidates={candidates}
              selected={noteIds}
              select={(next) => {
                select(next);
                warn('');
              }}
            />
            <DesignPicker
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
              const selected = available.find((s) => s.id === design?.frame) ?? available[0];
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
