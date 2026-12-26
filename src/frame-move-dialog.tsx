import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, X, Search, Frame, Layers } from 'lucide-react';
import { reviewFrameMove, type FramePlacement } from './move-to-frame';
import { underlay } from './theme';
import type { Board } from './model';

const show = (n: number) => String(+n.toFixed(3) || 0);
function coordinate(text: string) {
  const value = text.trim().replace(',', '.').replace('−', '-');
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) ? Number(value) : NaN;
}
export function FrameMoveDialog({
  board,
  seeds,
  close,
}: {
  board: Board;
  seeds: string[];
  close: (ids?: string[]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const notice = useId();
  const [revision, refresh] = useState(board.get);
  const stale = revision !== board.get();
  const review = useMemo(
    () => (stale ? undefined : reviewFrameMove(board, seeds)),
    [board, seeds, revision, stale],
  );
  const [query, filter] = useState('');
  const [target, choose] = useState<string | null>();
  const [placement, place] = useState<Exclude<FramePlacement, object> | 'custom'>('center');
  const [x, setX] = useState('0'),
    [y, setY] = useState('0');
  const [failure, warn] = useState('');
  const options = useMemo(() => {
    if (!review?.ok) return [];
    const rows: { id: string | null; name: string; detail: string }[] = review.targets.map((t) => ({
      id: t.id,
      name: t.name,
      detail: show(t.width) + ' × ' + show(t.height),
    }));
    if (review.pageAvailable) rows.push({ id: null, name: 'Page', detail: 'No frame' });
    const term = query.trim().toLowerCase();
    return rows.filter((t) => t.name.toLowerCase().includes(term));
  }, [review, query]);
  const selected = target === undefined ? options[0] : options.find((row) => row.id === target);
  const previousTarget = useRef<string | null | undefined>(undefined);
  useLayoutEffect(() => {
    if (!stale) previousTarget.current = selected?.id;
  }, [stale, selected]);
  const strategy = selected?.id === null ? 'canvas' : placement;
  const plan = useMemo(() => {
    if (!review?.ok || !selected) return;
    return review.plan(
      selected.id,
      strategy === 'custom' ? { x: coordinate(x), y: coordinate(y) } : strategy,
    );
  }, [review, selected, strategy, x, y]);
  const image = useMemo(() => {
    if (!review?.ok || review.pageSize > 1000 || !selected) return;
    try {
      const svg = plan?.ok
        ? plan.previewSVG()
        : selected.id !== null
          ? review.destinationSVG(selected.id)
          : undefined;
      if (svg) return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    } catch {
      return;
    }
  }, [review, selected, plan]);
  const preview = plan?.ok ? plan.viewport : undefined;
  const error = stale
    ? 'The board changed. Refresh and check the destination.'
    : failure || (review && !review.ok ? review.reason : plan && !plan.ok ? plan.reason : '');
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    search.current?.focus();
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    const node = list.current?.querySelector<HTMLElement>('[aria-pressed=true]');
    const box = list.current;
    if (!node || !box) return;
    const item = node.getBoundingClientRect();
    const area = box.getBoundingClientRect();
    if (item.top < area.top) box.scrollTop += item.top - area.top;
    else if (item.bottom > area.bottom) box.scrollTop += item.bottom - area.bottom;
  }, [selected]);
  function pick(id: string | null) {
    choose(id);
    warn('');
  }
  function submit() {
    if (stale) {
      choose(previousTarget.current);
      refresh(board.get());
      warn('');
      return;
    }
    if (!plan?.ok) return;
    const result = plan.apply();
    if (result.ok) close(result.ids);
    else warn(result.reason);
  }
  return (
    <dialog
      className="pr-insert-step pr-arrange pr-frame-move"
      ref={dialog}
      aria-label="Move to frame"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onCopy={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
      onPaste={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing) {
          if (e.key === 'Enter') e.preventDefault();
          return;
        }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || e.target instanceof HTMLInputElement)) {
          e.preventDefault();
          if (!e.repeat) submit();
        }
      }}
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        onChange={() => warn('')}
      >
        <header>
          <h2>Move to frame</h2>
          <button type="button" aria-label="Close move to frame" title="Close · Esc" onClick={() => close()}>
            <X />
          </button>
        </header>
        <div className="pr-step-body">
          <div className="pr-arrange-settings">
            <label className="pr-move-search">
              <Search aria-hidden="true" />
              <input
                type="text"
                ref={search}
                aria-label="Find a frame"
                placeholder="Find a frame"
                autoComplete="off"
                value={query}
                onChange={(e) => {
                  filter(e.currentTarget.value);
                  choose(undefined);
                }}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing || !options.length) return;
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    const i = selected ? options.indexOf(selected) : e.key === 'ArrowDown' ? -1 : 0;
                    pick(
                      options[(i + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length].id,
                    );
                  }
                }}
              />
            </label>
            <div className="pr-move-targets" ref={list} role="group" aria-label="Destinations">
              {options.map((row) => (
                <button
                  type="button"
                  key={row.id === null ? 'page' : 'frame-' + row.id}
                  title={row.name}
                  aria-pressed={selected === row}
                  onClick={() => pick(row.id)}
                >
                  {row.id === null ? <Layers /> : <Frame />}
                  <span>{row.name}</span>
                  <small>{row.detail}</small>
                </button>
              ))}
              {!options.length && (
                <p>
                  {stale
                    ? 'Preview paused'
                    : query.trim()
                      ? 'No matching frames.'
                      : 'No available destination.'}
                </p>
              )}
            </div>
          </div>
          <div className="pr-arrange-diagram">
            <div className="pr-step-picture">
              {image ? (
                plan?.ok && preview ? (
                  <div
                    className="pr-move-preview"
                    data-underlay={underlay(plan.background ?? '#ffffff')}
                    style={{
                      aspectRatio: String(preview.width / preview.height),
                      width: 'min(100%, ' + (100 * preview.width) / preview.height + 'cqh)',
                    }}
                  >
                    <img src={image} alt="Proposed placement" />
                    <svg
                      aria-hidden="true"
                      className="pr-selection-ring"
                      style={{
                        left: 'calc(' + (100 * (plan.bounds.x - preview.x)) / preview.width + '% - 4px)',
                        top: 'calc(' + (100 * (plan.bounds.y - preview.y)) / preview.height + '% - 4px)',
                        width: 'calc(' + (100 * plan.bounds.width) / preview.width + '% + 8px)',
                        height: 'calc(' + (100 * plan.bounds.height) / preview.height + '% + 8px)',
                      }}
                    >
                      <rect width="100%" height="100%" stroke="var(--fd-ui-halo)" strokeWidth="3.5" />
                      <rect width="100%" height="100%" strokeWidth="1.5" />
                    </svg>
                  </div>
                ) : (
                  <img src={image} alt="Current destination" />
                )
              ) : (
                <p>
                  {stale
                    ? 'Refresh to preview.'
                    : selected
                      ? 'Preview unavailable for this board.'
                      : 'Choose a destination.'}
                </p>
              )}
            </div>
            {selected?.id !== null && (
              <label>
                Placement
                <span className="pr-existing-choice">
                  <select
                    aria-label="Placement"
                    value={placement}
                    disabled={stale || !selected}
                    onChange={(e) => {
                      const val = e.currentTarget.value as typeof placement;
                      if (val === 'custom' && plan?.ok) {
                        setX(show(plan.position.x));
                        setY(show(plan.position.y));
                      }
                      place(val);
                    }}
                  >
                    <option value="center">Center in frame</option>
                    <option value="space">Find space</option>
                    <option value="canvas">Keep canvas position</option>
                    <option value="local" disabled={!review?.ok || !review.source}>
                      Keep frame coordinates
                    </option>
                    <option value="custom">Set X and Y</option>
                  </select>
                  <ChevronDown aria-hidden="true" />
                </span>
              </label>
            )}
            {strategy === 'custom' && (
              <div className="pr-move-coordinates">
                {(['X', 'Y'] as const).map((axis, i) => (
                  <label key={axis}>
                    {axis}
                    <input
                      aria-label={axis}
                      type="text"
                      value={i ? y : x}
                      disabled={stale || !selected}
                      onFocus={(e) => {
                        e.currentTarget.select();
                        e.currentTarget.closest('.pr-move-coordinates')?.scrollIntoView({ block: 'nearest' });
                      }}
                      aria-invalid={!Number.isFinite(coordinate(i ? y : x)) || undefined}
                      aria-describedby={notice}
                      onChange={(e) => (i ? setY : setX)(e.currentTarget.value)}
                    />
                  </label>
                ))}
              </div>
            )}
            {plan?.ok && (
              <div role="status" className="pr-arrange-summary">
                <strong>
                  {plan.changed.length} {plan.changed.length === 1 ? 'layer' : 'layers'}
                </strong>
                <span>
                  X {show(plan.position.x)} · Y {show(plan.position.y)}
                </span>
              </div>
            )}
            {plan?.ok && (plan.overflow || plan.overlap || plan.matchingInk) && (
              <small role="status" data-warning="">
                {plan.overflow ? 'Extends outside the frame. ' : ''}
                {plan.overlap ? 'Overlaps existing content. ' : ''}
                {plan.matchingInk ? 'Text color matches the frame fill.' : ''}
              </small>
            )}
            {selected?.id === null && (
              <small>Keep the canvas position and remove the frame assignment.</small>
            )}
          </div>
        </div>
        <footer>
          <small id={notice} role={error ? 'alert' : undefined}>
            {error || (target !== undefined && !selected ? 'Choose another destination.' : '')}
          </small>
          <button type="button" onClick={() => close()}>
            Cancel
          </button>
          <button type="submit" disabled={!stale && !plan?.ok}>
            {stale ? 'Refresh' : 'Move'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
