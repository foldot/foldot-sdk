import { useId, useMemo, useRef, useLayoutEffect, useState } from 'react';
import { ChevronDown, Copy, Eye, EyeOff, Plus, Trash as Trash2, X } from 'kubai-icons-react/line';
import { descendants, maxFrameGrids, validLayoutGrid, type LayoutGrid, type Shape } from './contract';
import { measureLayoutGrid, planLayoutGrids, sameLayoutGrids, squareStep } from './layout-grids';
import { projectScene, renderVector } from './scene';
import type { Board } from './model';

const blue = '#2865DF';
function makeGrid(kind: LayoutGrid['kind'], length: number): LayoutGrid {
  if (kind === 'square') return { kind, size: 8, color: blue, opacity: 0.24 };
  const count = kind === 'columns' && length >= 960 ? 12 : 4;
  const unit = Math.max(0, Math.min(16, Math.floor(length / 16)));
  return { kind, alignment: 'stretch', count, gutter: unit, margin: unit * 1.5, color: blue, opacity: 0.12 };
}
const display = (n: number) => String(Math.round(n * 100) / 100);
function name(kind: LayoutGrid['kind']) {
  return kind === 'square' ? 'Square' : kind === 'columns' ? 'Columns' : 'Rows';
}

function GridPaint({ frame, grid, zoom }: { frame: Shape; grid: LayoutGrid; zoom: number }) {
  const id = useId().replaceAll(':', '');
  if (grid.hidden || grid.opacity === 0 || !validLayoutGrid(grid)) return null;
  const measured = measureLayoutGrid(frame, grid),
    color = grid.color ?? blue;
  if (measured.kind === 'square') {
    const step = squareStep(measured.step, zoom);
    return (
      <g opacity={grid.opacity ?? 0.24}>
        <defs>
          <pattern id={id} patternUnits="userSpaceOnUse" width={step} height={step}>
            <path d={'M0 ' + step + 'V0H' + step} stroke={color} fill="none" strokeWidth={2 / zoom} />
          </pattern>
        </defs>
        <rect width={frame.width} height={frame.height} fill={'url(#' + id + ')'} />
      </g>
    );
  }
  if (measured.size <= 0) return null;
  const across = grid.kind === 'columns';
  return (
    <g fill={color} opacity={grid.opacity ?? 0.12}>
      {Array.from({ length: measured.count }, (_, i) => {
        const pos = measured.start + measured.step * i;
        return (
          <rect
            key={i}
            x={across ? pos : 0}
            y={across ? 0 : pos}
            width={across ? measured.size : frame.width}
            height={across ? frame.height : measured.size}
          />
        );
      })}
    </g>
  );
}

export function FrameOverlay({ frame, zoom }: { frame: Shape; zoom: number }) {
  return (
    <svg
      className="pr-frame-grid"
      aria-hidden="true"
      data-grid-frame={frame.id}
      style={{
        position: 'absolute',
        left: frame.x,
        top: frame.y,
        width: frame.width,
        height: frame.height,
        overflow: 'hidden',
        pointerEvents: 'none',
        transform: 'rotate(' + frame.angle + 'rad)',
        borderRadius: frame.radius,
      }}
      viewBox={'0 0 ' + frame.width + ' ' + frame.height}
    >
      {frame.layoutGrids?.map((grid, i) => (
        <GridPaint key={i} frame={frame} grid={grid} zoom={zoom} />
      ))}
    </svg>
  );
}

function Numeric({
  title,
  value,
  set,
  min = 0,
  max = 1000000,
}: {
  title: string;
  value: number;
  set: (n: number) => void;
  min?: number;
  max?: number;
}) {
  const bad =
    !Number.isFinite(value) || value < min || value > max || (title === 'Count' && !Number.isInteger(value));
  return (
    <label>
      {title}
      <input
        aria-label={title}
        aria-invalid={bad}
        type="number"
        min={min}
        max={max}
        step={1}
        inputMode="decimal"
        value={Number.isFinite(value) ? value : ''}
        onChange={(e) => set(e.currentTarget.valueAsNumber)}
        onKeyDown={(e) => {
          if (!e.nativeEvent.isComposing && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
            e.preventDefault();
            const delta = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1);
            set(Math.min(max, Math.max(min, (Number.isFinite(value) ? value : 0) + delta)));
          }
        }}
      />
    </label>
  );
}
type Alignment = 'start' | 'end' | 'center' | 'stretch';
export function GridDialog({
  board,
  seeds,
  close,
  snap,
  toggleSnap,
}: {
  board: Board;
  seeds: string[];
  close: (applied?: boolean) => void;
  snap: boolean;
  toggleSnap: (next: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [base, reset] = useState(board.get);
  const [index, select] = useState(0);
  const [target, choose] = useState(seeds[0]);
  const [issue, warn] = useState('');
  const stale = base !== board.get();
  const frames = useMemo(() => {
    const items = projectScene(base.shapes);
    const byId = new Map(items.map((s) => [s.id, s]));
    return seeds.flatMap((id) => byId.get(id) ?? []).filter((s) => s.kind === 'frame');
  }, [base, seeds]);
  const frame = frames.find((s) => s.id === target) ?? frames[0];
  const [grids, setGrids] = useState<LayoutGrid[]>(
    () => frames[0]?.layoutGrids ?? [makeGrid('columns', frames[0]?.width ?? 400)],
  );
  const original = frames[0]?.layoutGrids ?? [];
  const mixed = frames.some((s) => !sameLayoutGrids(s.layoutGrids, original));
  const latest = board.get();
  const conflict = useMemo(() => {
    if (!stale) return false;
    const updated = new Map(latest.shapes.map((s) => [s.id, s]));
    return frames.some((s) => !sameLayoutGrids(s.layoutGrids, updated.get(s.id)?.layoutGrids));
  }, [stale, latest, frames]);
  const grid = grids[index] as LayoutGrid | undefined;
  const plan = useMemo(
    () => (!stale ? planLayoutGrids(board, seeds, grids) : undefined),
    [base, board, seeds, grids, stale],
  );
  const drawing = useMemo(() => {
    if (!frame) return;
    const members = descendants(base.shapes, [frame.id]);
    const scene = projectScene(base.shapes).filter(
      (s) => members.has(s.id) || (s.kind === 'wire' && members.has(s.from!) && members.has(s.to!)),
    );
    try {
      return (
        'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(renderVector(scene, undefined, frame).svg)
      );
    } catch {
      return;
    }
  }, [base, frame]);
  const measure = grid && validLayoutGrid(grid) && frame ? measureLayoutGrid(frame, grid) : undefined;
  const invalidCount =
    grid && grid.kind !== 'square' && (!Number.isInteger(grid.count) || grid.count < 1 || grid.count > 100);
  const rotated = !!frame?.angle
  const message = rotated && snap ? 'Rotated frames show grids, but grid snapping is disabled for now.' : conflict
    ? 'Grid settings changed. Reload to use the latest settings.'
    : stale
      ? 'The board changed. Refresh to review the latest frames.'
      : invalidCount
        ? 'Enter a whole number from 1 to 100 for Count.'
        : issue || (plan && !plan.ok ? plan.reason : '');
  function replace(next: LayoutGrid) {
    warn('');
    setGrids(grids.map((g, i) => (i === index ? next : g)));
  }
  function insert(next: LayoutGrid) {
    warn('');
    select(grids.length);
    setGrids([...grids, next]);
  }
  function align(alignment: Alignment) {
    if (!grid || grid.kind === 'square') return;
    const { size, ...rest } = grid;
    if (alignment === 'stretch') replace({ ...rest, alignment });
    else
      replace({
        ...rest,
        alignment,
        size: size ?? Math.max(1, Math.round(measure && measure.kind !== 'square' ? measure.size : 64)),
      });
  }
  function apply() {
    if (stale) {
      if (conflict) {
        const next = board.get().shapes.find((s) => s.id === seeds[0]);
        setGrids(next?.layoutGrids ?? []);
        select(0);
      }
      reset(board.get());
      warn('');
      return;
    }
    if (!plan?.ok || !plan.changed) return;
    const result = plan.apply();
    if (result.ok) close(true);
    else warn(result.reason);
  }
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLSelectElement>('[aria-label="Grid type"]')?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  return (
    <dialog
      className="pr-insert-step pr-layout-grids"
      aria-label="Layout grids"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter' && e.nativeEvent.isComposing) {
          e.preventDefault();
          return;
        }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          if (!e.repeat) apply();
        }
      }}
      onCopy={(e) => e.stopPropagation()}
      onPaste={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
      >
        <header>
          <h2>Layout grids</h2>
          <button type="button" title="Close · Esc" aria-label="Close layout grids" onClick={() => close()}>
            <X trigger="auto" />
          </button>
        </header>
        <div className="pr-step-body">
          <div className="pr-frame-example">
            {frame && (
              <div className="pr-frame-caption">
                {frames.length > 1 ? (
                  <span className="pr-existing-choice">
                    <select
                      aria-label="Preview frame"
                      value={frame.id}
                      onChange={(e) => choose(e.target.value)}
                    >
                      {frames.map((s) => (
                        <option value={s.id} key={s.id}>
                          {s.name || s.text || 'Frame'}
                        </option>
                      ))}
                    </select>
                    <ChevronDown trigger="parent" />
                  </span>
                ) : (
                  <strong>{frame.name || frame.text || 'Frame'}</strong>
                )}
                <span>
                  {display(frame.width)} × {display(frame.height)}
                </span>
              </div>
            )}
            <div className="pr-step-picture">
              {frame && drawing ? (
                <svg
                  role="img"
                  aria-label="Layout grid preview"
                  viewBox={'0 0 ' + frame.width + ' ' + frame.height}
                >
                  <svg width={frame.width} height={frame.height} overflow="hidden">
                    <image href={drawing} width={frame.width} height={frame.height} />
                    {grids.map((layer, i) => (
                      <GridPaint
                        key={i}
                        frame={frame}
                        grid={layer}
                        zoom={Math.min(1, 360 / Math.max(frame.width, frame.height))}
                      />
                    ))}
                  </svg>
                </svg>
              ) : (
                <p>Preview unavailable</p>
              )}
            </div>
            <p role="status">
              {grid?.hidden
                ? 'Hidden on this frame'
                : measure
                  ? measure.kind === 'square'
                    ? display(measure.step) + ' × ' + display(measure.step) + ' grid'
                    : measure.size > 0
                      ? display(measure.size) + ' px per ' + (measure.kind === 'columns' ? 'column' : 'row')
                      : 'Check the spacing.'
                  : !grid
                    ? 'No grids on this frame.'
                    : 'Check the settings.'}
            </p>
          </div>
          <div className="pr-layout-grid-settings">
            <div className="pr-grid-commands">
              <span className="pr-existing-choice">
                <select
                  aria-label="Grid layer"
                  value={grid ? index : ''}
                  disabled={!grid}
                  onChange={(e) => select(Number(e.target.value))}
                >
                  {!grid && <option value="">No grids</option>}
                  {grids.map((g, i) => (
                    <option key={i} value={i}>
                      {i + 1} · {name(g.kind)}
                      {g.hidden ? ' (hidden)' : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown trigger="parent" />
              </span>
              <button
                type="button"
                aria-label="Add grid"
                title="Add grid"
                disabled={grids.length >= maxFrameGrids}
                onClick={() =>
                  insert(
                    makeGrid(
                      !grids.length ? 'columns' : grids.some((g) => g.kind === 'rows') ? 'square' : 'rows',
                      grids.length ? (frame?.height ?? 400) : (frame?.width ?? 400),
                    ),
                  )
                }
              >
                <Plus trigger="auto" />
              </button>
              <button
                type="button"
                aria-label="Duplicate grid"
                title="Duplicate grid"
                disabled={!grid || grids.length >= maxFrameGrids}
                onClick={() => grid && insert({ ...grid })}
              >
                <Copy trigger="auto" />
              </button>
              <button
                type="button"
                aria-label={grid?.hidden ? 'Show grid' : 'Hide grid'}
                title={grid?.hidden ? 'Show grid' : 'Hide grid'}
                disabled={!grid}
                onClick={() => {
                  if (grid) {
                    const next = { ...grid };
                    if (next.hidden) delete next.hidden;
                    else next.hidden = true;
                    replace(next);
                  }
                }}
              >
                {grid?.hidden ? <EyeOff trigger="auto" /> : <Eye trigger="auto" />}
              </button>
              <button
                type="button"
                aria-label="Remove grid"
                title="Remove grid"
                disabled={!grid}
                onClick={() => {
                  warn('');
                  setGrids(grids.filter((_, i) => i !== index));
                  select(Math.max(0, index - 1));
                }}
              >
                <Trash2 trigger="auto" />
              </button>
            </div>
            {grid && (
              <>
                <div className="pr-grid-fields">
                  <label>
                    Type
                    <span className="pr-existing-choice">
                      <select
                        aria-label="Grid type"
                        value={grid.kind}
                        onChange={(e) => {
                          const kind = e.target.value as LayoutGrid['kind'];
                          const next =
                            kind !== 'square' && grid.kind !== 'square'
                              ? { ...grid, kind }
                              : makeGrid(kind, (kind === 'columns' ? frame?.width : frame?.height) ?? 400);
                          replace(grid.hidden ? { ...next, hidden: true } : next);
                        }}
                      >
                        <option value="columns">Columns</option>
                        <option value="rows">Rows</option>
                        <option value="square">Square</option>
                      </select>
                      <ChevronDown trigger="parent" />
                    </span>
                  </label>
                  {grid.kind === 'square' ? (
                    <Numeric
                      title="Size"
                      value={grid.size}
                      min={1}
                      set={(size) => replace({ ...grid, size })}
                    />
                  ) : (
                    <>
                      <Numeric
                        title="Count"
                        min={1}
                        max={100}
                        value={grid.count}
                        set={(count) => replace({ ...grid, count })}
                      />
                      <label>
                        Alignment
                        <span className="pr-existing-choice">
                          <select
                            aria-label="Grid alignment"
                            value={grid.alignment}
                            onChange={(e) => align(e.target.value as Alignment)}
                          >
                            <option value="stretch">Stretch</option>
                            <option value="start">{grid.kind === 'columns' ? 'Left' : 'Top'}</option>
                            <option value="center">Center</option>
                            <option value="end">{grid.kind === 'columns' ? 'Right' : 'Bottom'}</option>
                          </select>
                          <ChevronDown trigger="parent" />
                        </span>
                      </label>
                      <Numeric
                        title="Gutter"
                        value={grid.gutter}
                        set={(gutter) => replace({ ...grid, gutter })}
                      />
                      {grid.alignment !== 'center' && (
                        <Numeric
                          title={grid.alignment === 'stretch' ? 'Margin' : 'Offset'}
                          value={grid.margin}
                          set={(margin) => replace({ ...grid, margin })}
                        />
                      )}
                      {grid.alignment !== 'stretch' && (
                        <Numeric
                          title={grid.kind === 'columns' ? 'Width' : 'Height'}
                          min={1}
                          value={grid.size}
                          set={(size) => replace({ ...grid, size })}
                        />
                      )}
                    </>
                  )}
                </div>
                <div className="pr-grid-fields">
                  <label>
                    Color
                    <input
                      type="color"
                      aria-label="Grid color"
                      value={grid.color ?? blue}
                      onChange={(e) => replace({ ...grid, color: e.target.value })}
                    />
                  </label>
                  <Numeric
                    title="Opacity (%)"
                    min={0}
                    max={100}
                    value={Number(
                      ((grid.opacity ?? (grid.kind === 'square' ? 0.24 : 0.12)) * 100).toFixed(3),
                    )}
                    set={(value) => replace({ ...grid, opacity: value / 100 })}
                  />
                </div>
              </>
            )}
            <label className="pr-grid-snap">
              <input type="checkbox" checked={snap && !rotated} disabled={rotated} onChange={(e) => toggleSnap(e.target.checked)} />
              Snap to layout grids{rotated && <small>Rotated frame</small>}
            </label>
            <p>Grid settings leave your layers in place.</p>
          </div>
        </div>
        <footer>
          {message ? (
            <p role="alert">{message}</p>
          ) : mixed || (plan?.ok && plan.clipped) ? (
            <p className="pr-layout-warning" role="status">
              {mixed ? 'This replaces different grids on ' + frames.length + ' frames. ' : ''}
              {plan?.ok && plan.clipped ? 'Fixed tracks extend past the frame.' : ''}
            </p>
          ) : null}
          <button type="button" onClick={() => close()}>
            Cancel
          </button>
          <button type="submit" disabled={!stale && (!plan?.ok || !plan.changed)}>
            {stale
              ? conflict
                ? 'Reload grids'
                : 'Refresh preview'
              : mixed
                ? 'Replace grids'
                : grids.length
                  ? 'Apply grids'
                  : 'Clear grids'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
