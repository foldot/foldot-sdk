import { useLayoutEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from 'react';
import { Lock, LockOpen, Trash as Trash2, Ruler, X, Plus, Check, MoveHorizontal, MoveVertical } from 'kubai-icons-react/line';
import { editGuides, rulerTicks, type GuideEdit } from './guides';
import type { Board, RulerGuide, Shape, Sheet } from './model';
import { rotatedBounds } from './viewport';

type Bounds = { x: number; y: number; width: number; height: number };
type Axis = 'x' | 'y';
type Camera = { scrollX: number; scrollY: number; zoom: { value: number } };
const axisName = (axis: Axis) => (axis === 'x' ? 'Vertical' : 'Horizontal');
const label = (guide: RulerGuide) => axisName(guide.axis) + ' guide at ' + guide.position;
const round = (n: number) => Math.round(n * 100) / 100;
const axes = ['x', 'y'] as const;
type Common = { board: Board; sheet: Sheet; selection?: Bounds };
type Drag = {
  pointer: number;
  axis: Axis;
  start: number;
  cross?: number;
  initial: number;
  line?: RulerGuide;
  position: number;
  copy: boolean;
  remove: boolean;
  changed: boolean;
  base: ReturnType<Board['get']>;
};

export function Rulers({
  board,
  sheet,
  camera,
  size,
  touch,
  selection,
  scene,
  direct,
  open,
  notify,
}: Common & {
  camera: Camera;
  size: { width: number; height: number };
  touch: boolean;
  scene: Shape[];
  direct: boolean;
  open: (id?: string) => void;
  notify: (s: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [drag, preview] = useState<Drag>();
  const [focused, focus] = useState<string>();
  const z = camera.zoom.value;
  const offset = (axis: Axis) => (axis === 'x' ? camera.scrollX : camera.scrollY);
  const pixel = (axis: Axis, n: number) => (n + offset(axis)) * z;
  const thickness = touch ? 44 : 24;
  const lines = sheet.guides ?? [];
  const length = (axis: Axis) => (axis === 'x' ? size.width : size.height);
  function run(edit: GuideEdit) {
    const result = editGuides(board, sheet.id, edit);
    if (!result.ok) notify(result.reason);
    return result;
  }
  function local(e: Pick<PointerEvent, 'clientX' | 'clientY'>, axis: Axis) {
    const rect = host.current!.getBoundingClientRect();
    return axis === 'x' ? e.clientX - rect.left : e.clientY - rect.top;
  }
  function begin(e: PointerEvent<HTMLButtonElement>, axis: Axis, line?: RulerGuide) {
    if (e.button !== 0 || !e.isPrimary || drag) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    const start = local(e, axis),
      initial = line?.position ?? start / z - offset(axis);
    preview({
      axis,
      start,
      cross: local(e, axis === 'x' ? 'y' : 'x'),
      initial,
      line,
      pointer: e.pointerId,
      position: initial,
      copy: !!line && e.altKey,
      remove: false,
      changed: false,
      base: board.get(),
    });
  }
  // The lines themselves never consume hits on artwork or a resize handle.
  // Only a blank part of the stage can initiate an on-canvas guide move.
  useLayoutEffect(() => {
    const target = host.current;
    const stage = target?.parentElement?.querySelector<HTMLElement>('.pr-stage');
    if (!target || !stage || !direct || drag || !lines.length) return;
    function hit(e: globalThis.PointerEvent) {
      if (e.target !== stage && !(e.target as Element).classList.contains('pr-world')) return;
      const x = local(e, 'x'),
        y = local(e, 'y');
      let closest: RulerGuide | undefined,
        limit = e.pointerType === 'touch' ? 12 : 5;
      for (const line of lines) {
        const distance = Math.abs((line.axis === 'x' ? x : y) - pixel(line.axis, line.position));
        if (!line.locked && distance < limit) {
          closest = line;
          limit = distance;
        }
      }
      return closest;
    }
    const clear = () => {
      delete stage.dataset.guideHover;
    };
    const hover = (e: globalThis.PointerEvent) => {
      const mark = hit(e);
      if (mark) stage.dataset.guideHover = mark.axis;
      else clear();
    };
    const down = (e: globalThis.PointerEvent) => {
      if (e.button !== 0 || !e.isPrimary) return;
      const line = hit(e);
      if (!line) return;
      e.stopPropagation();
      e.preventDefault();
      target.focus({ preventScroll: true });
      target.setPointerCapture(e.pointerId);
      preview({
        axis: line.axis,
        start: local(e, line.axis),
        line,
        pointer: e.pointerId,
        initial: line.position,
        position: line.position,
        copy: e.altKey,
        remove: false,
        changed: false,
        base: board.get(),
      });
    };
    stage.addEventListener('pointerdown', down);
    stage.addEventListener('pointermove', hover);
    stage.addEventListener('pointerleave', clear);
    return () => {
      clear();
      stage.removeEventListener('pointerdown', down);
      stage.removeEventListener('pointermove', hover);
      stage.removeEventListener('pointerleave', clear);
    };
  }, [direct, lines, drag, board, camera]);
  function next(e: PointerEvent, d: Drag) {
    // A perpendicular pull still creates a new guide when it starts over
    // a marker. An along-ruler drag moves the existing guide.
    if (d.line && d.cross !== undefined && !d.changed) {
      const cross = d.axis === 'x' ? 'y' : 'x';
      const distance = local(e, cross) - d.cross;
      if (distance > 4 && distance > Math.abs(local(e, d.axis) - d.start))
        d = {
          ...d,
          axis: cross,
          line: undefined,
          copy: false,
          start: d.cross,
          initial: d.cross / z - offset(cross),
        };
    }
    const { axis, start, initial, line } = d;
    const point = local(e, axis);
    if ((!d.changed && Math.abs(point - start) < 3) || line?.locked) return d;
    const precision = e.shiftKey ? 10 : 1;
    const raw = initial + (point - start) / z;
    let position = e.ctrlKey || e.metaKey ? round(raw) : Math.round(raw / precision) * precision;
    if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
      let nearest = 5 / z;
      const dim = axis === 'x' ? 'width' : 'height';
      for (const item of scene) {
        const box = rotatedBounds(item);
        for (const edge of [box[axis], box[axis] + box[dim] / 2, box[axis] + box[dim]]) {
          if (Math.abs(raw - edge) < nearest) {
            position = round(edge);
            nearest = Math.abs(raw - edge);
          }
        }
      }
    }
    return { ...d, changed: true, position, remove: point <= thickness };
  }
  function finish(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.pointer) return;
    const d = next(e, drag);
    preview(undefined);
    host.current?.parentElement?.focus({ preventScroll: true });
    if (d.base !== board.get()) {
      notify('The board changed. Drag the guide again.');
      return;
    }
    if (!d.changed) {
      open(d.line?.id);
      return;
    }
    if (d.remove) {
      if (d.line && !d.copy) run({ type: 'remove', id: d.line.id });
      return;
    }
    if (local(e, d.axis) > length(d.axis)) return;
    if (d.line && !d.copy) run({ type: 'move', id: d.line.id, position: d.position });
    else run({ type: 'add', axis: d.axis, position: d.position });
  }
  function navigate(e: KeyboardEvent, line: RulerGuide) {
    const key = e.key;
    const step = e.shiftKey ? 10 : 1;
    const delta =
      line.axis === 'x'
        ? key === 'ArrowLeft'
          ? -step
          : key === 'ArrowRight'
            ? step
            : 0
        : key === 'ArrowUp'
          ? -step
          : key === 'ArrowDown'
            ? step
            : 0;
    if (!delta && key !== 'Backspace' && key !== 'Delete') return;
    e.preventDefault();
    e.stopPropagation();
    if (delta) run({ type: 'move', id: line.id, position: round(line.position + delta) });
    else if (run({ type: 'remove', id: line.id }).ok)
      host.current?.querySelector<HTMLButtonElement>('.pr-ruler-corner')?.focus();
  }
  const active = drag?.changed && drag.base === board.get() ? drag : undefined;
  return (
    <div
      className="pr-rulers"
      tabIndex={-1}
      data-foldot-control=""
      ref={host}
      onPointerMove={(e) => {
        if (drag && drag.pointer === e.pointerId) preview(next(e, drag));
      }}
      onPointerUp={finish}
      onPointerCancel={() => preview(undefined)}
      onLostPointerCapture={() => preview(undefined)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          preview(undefined);
          host.current?.parentElement?.focus({ preventScroll: true });
        } else if (drag) {
          e.stopPropagation();
          e.preventDefault();
        }
      }}
    >
      {axes.map((axis) => {
        const horizontal = axis === 'x',
          len = length(axis),
          stepAxis = horizontal ? 'y' : 'x';
        const marks = rulerTicks(len, offset(axis), z);
        // Adjacent marks may be closer than a hit target. Keep the ruler
        // usable and offer every guide in the exact-position list.
        const markers = lines.filter((line) => line.axis === axis).sort((a, b) => a.position - b.position);
        let previous = thickness / 2;
        const highlighted = selection && pixel(axis, selection[axis]);
        return (
          <div key={axis} className={'pr-ruler pr-ruler-' + axis}>
            <button
              type="button"
              className="pr-ruler-strip"
              title={'Drag to create a ' + axisName(stepAxis).toLowerCase() + ' guide'}
              aria-label={axisName(stepAxis) + ' guide ruler'}
              onPointerDown={(e) => begin(e, stepAxis)}
              onClick={(e) => {
                if (e.detail === 0) open();
              }}
            >
              <svg
                aria-hidden="true"
                width={horizontal ? len : thickness}
                height={horizontal ? thickness : len}
              >
                <g transform={horizontal ? undefined : 'translate(' + thickness + ' 0) rotate(90)'}>
                  {selection && (
                    <rect
                      x={highlighted}
                      y={0}
                      height={thickness}
                      width={selection[horizontal ? 'width' : 'height'] * z}
                    />
                  )}
                  {marks.map(({ pixel, label }) => (
                    <g key={pixel} transform={'translate(' + Math.round(pixel) + ' 0)'}>
                      <path d={'M.5 ' + thickness + 'v-' + (label ? 9 : 4)} />
                      {label && (
                        <text x="4" y={thickness / 2 + 3}>
                          {label}
                        </text>
                      )}
                    </g>
                  ))}
                </g>
              </svg>
            </button>
            {markers.map((line) => {
              const at = pixel(axis, line.position);
              const start = axis === 'y' && size.width <= 680 ? thickness + 72 : thickness;
              const end = axis === 'y' && size.width <= 680 ? len - 136 : len;
              if (at < start + thickness / 2 || at > end - thickness / 2 || at - previous < thickness)
                return null;
              previous = at;
              const text = label(line) + (line.locked ? ' · Locked' : '');
              return (
                <button
                  type="button"
                  className="pr-ruler-marker"
                  data-guide={line.id}
                  key={line.id}
                  style={horizontal ? { left: at } : { top: at }}
                  title={text}
                  aria-label={text}
                  onFocus={() => focus(line.id)}
                  onBlur={() => focus(undefined)}
                  onKeyDown={(e) => navigate(e, line)}
                  onPointerDown={(e) => begin(e, axis, line)}
                  onClick={(e) => {
                    if (e.detail === 0) open(line.id);
                  }}
                >
                  {line.locked ? <Lock trigger="auto" /> : <i />}
                </button>
              );
            })}
          </div>
        );
      })}
      {lines.map((line) => {
        const at = pixel(line.axis, line.position);
        if (at <= thickness || at > length(line.axis) || (active?.line?.id === line.id && !active.copy))
          return null;
        return (
          <div
            key={line.id}
            className={'pr-ruler-line pr-ruler-line-' + line.axis}
            data-ruler-guide={line.id}
            data-emphasis={line.id === focused || undefined}
            data-locked={line.locked || undefined}
            style={line.axis === 'x' ? { left: at } : { top: at }}
          />
        );
      })}
      {active && (
        <div
          data-guide-draft=""
          className={'pr-ruler-line pr-ruler-line-' + active.axis}
          data-emphasis=""
          data-remove={active.remove || undefined}
          style={
            active.axis === 'x'
              ? { left: Math.max(thickness, pixel(active.axis, active.position)) }
              : { top: Math.max(thickness, pixel(active.axis, active.position)) }
          }
        >
          <b
            style={
              active.axis === 'x' && pixel('x', active.position) > size.width - 140
                ? { left: 'auto', right: 8 }
                : active.axis === 'y' && pixel('y', active.position) > size.height - 36
                  ? { top: 'auto', bottom: 8 }
                  : undefined
            }
          >
            {active.remove
              ? active.copy || !active.line
                ? 'Cancel'
                : 'Remove'
              : (active.copy ? 'Copy · ' : '') + active.axis.toUpperCase() + ' ' + active.position}
          </b>
        </div>
      )}
      <button
        type="button"
        className="pr-ruler-corner"
        title="Manage guides · Shift ;"
        aria-label="Manage guides"
        onClick={() => open()}
      >
        <Ruler trigger="auto" />
      </button>
    </div>
  );
}

export function GuideDialog({
  board,
  sheet,
  selection,
  point,
  id,
  snap,
  snapGuides,
  close,
}: Common & {
  point: { x: number; y: number };
  id?: string;
  snap: boolean;
  snapGuides: (v: boolean) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const lines = sheet.guides ?? [];
  const current = lines.find((l) => l.id === id);
  const [selected, select] = useState(current);
  const [axis, setAxis] = useState<Axis>(current?.axis ?? 'x');
  const [value, setValue] = useState(String(current?.position ?? Math.round(point.x)));
  const [error, warn] = useState('');
  const [confirm, ask] = useState(false);
  useLayoutEffect(() => ask(false), [sheet]);
  const live = lines.find((l) => l.id === selected?.id);
  const stale =
    selected &&
    (live?.position !== selected.position ||
      live?.axis !== selected.axis ||
      live?.locked !== selected.locked);
  function edit(line?: RulerGuide, next: Axis = line?.axis ?? axis) {
    select(line);
    setAxis(next);
    setValue(String(line?.position ?? Math.round(point[next])));
    warn('');
    ask(false);
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.select();
    });
  }
  function run(action: GuideEdit) {
    const result = editGuides(board, sheet.id, action);
    if (!result.ok) {
      warn(result.reason);
      return;
    }
    edit(undefined);
  }
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    input.current?.select();
    return () => el.close();
  }, []);
  const disabled = !value.trim() || !Number.isFinite(Number(value)) || Math.abs(Number(value)) >= 1e8;
  const count = lines.filter((s) => !s.locked).length;
  return (
    <dialog
      className="pr-insert-step pr-guide-dialog"
      ref={ref}
      aria-label="Manage guides"
      onCancel={(e) => {
        e.preventDefault();
        if (confirm) ask(false);
        else close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing && e.key === 'Enter') e.preventDefault();
      }}
      onCopy={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
      onPaste={(e) => e.stopPropagation()}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (confirm) {
            ask(false);
            return;
          }
          if (stale) {
            edit(live);
            return;
          }
          if (disabled || selected?.locked) return;
          run(
            selected
              ? { type: 'move', id: selected.id, position: Number(value) }
              : { type: 'add', axis, position: Number(value) },
          );
        }}
      >
        <header>
          <h2>Manage guides</h2>
          <button type="button" title="Close · Esc" aria-label="Close guides" onClick={close}>
            <X trigger="auto" />
          </button>
        </header>
        <div className="pr-step-body">
          <div className="pr-guide-entry">
            <label>
              Direction
              <select
                aria-label="Direction"
                value={axis}
                disabled={!!selected}
                onChange={(e) => edit(undefined, e.target.value as Axis)}
              >
                <option value="x">Vertical</option>
                <option value="y">Horizontal</option>
              </select>
            </label>
            <label>
              {axis === 'x' ? 'X' : 'Y'} position
              <input
                aria-label="Guide position"
                type="number"
                step="any"
                inputMode="decimal"
                aria-invalid={disabled}
                onKeyDown={(e) => {
                  if (!e.nativeEvent.isComposing && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                    e.preventDefault();
                    setValue(
                      String(round(Number(value) + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1))),
                    );
                    warn('');
                  }
                }}
                ref={input}
                disabled={selected?.locked}
                value={value}
                onChange={(e) => {
                  setValue(e.currentTarget.value);
                  warn('');
                }}
              />
            </label>
            <button disabled={!stale && (disabled || selected?.locked)} type="submit">
              {selected ? <Check trigger="parent" /> : <Plus trigger="auto" />}
              {stale ? 'Refresh' : selected ? 'Move' : 'Add'}
            </button>
          </div>
          {selected && (
            <button type="button" className="pr-guide-new" onClick={() => edit(undefined)}>
              Add another guide
            </button>
          )}
          {disabled && !error && !stale && (
            <p role="alert">Enter a position between −99,999,999 and 99,999,999.</p>
          )}
          {(stale || error) && (
            <p role="alert">{stale ? 'The guide changed. Refresh before moving it.' : error}</p>
          )}
          {selection && (
            <div className="pr-guide-selection" role="group" aria-label="From selection">
              <span>From selection</span>
              <button
                type="button"
                onClick={() =>
                  run({
                    type: 'from-selection',
                    x: [selection.x, selection.x + selection.width].map(round),
                    y: [selection.y, selection.y + selection.height].map(round),
                  })
                }
              >
                Edges
              </button>
              <button
                type="button"
                onClick={() =>
                  run({
                    type: 'from-selection',
                    x: [round(selection.x + selection.width / 2)],
                    y: [round(selection.y + selection.height / 2)],
                  })
                }
              >
                Centers
              </button>
            </div>
          )}
          <div className="pr-guide-list" role="region" aria-label="Page guides">
            {lines.length ? (
              [...lines]
                .sort((a, b) => (a.axis === b.axis ? a.position - b.position : a.axis === 'x' ? -1 : 1))
                .map((line) => {
                  const name = label(line);
                  return (
                    <div key={line.id} className="pr-guide-row">
                      <button
                        type="button"
                        aria-pressed={line.id === selected?.id}
                        title={name}
                        onClick={() => edit(line)}
                      >
                        {line.axis === 'x' ? <MoveHorizontal trigger="auto" /> : <MoveVertical trigger="auto" />}
                        <span>{axisName(line.axis)}</span>
                        <b>{line.position}</b>
                      </button>
                      <button
                        type="button"
                        title={line.locked ? 'Unlock' : 'Lock'}
                        aria-label={(line.locked ? 'Unlock ' : 'Lock ') + name}
                        onClick={() => run({ type: 'lock', id: line.id, locked: !line.locked })}
                      >
                        {line.locked ? <Lock trigger="auto" /> : <LockOpen trigger="auto" />}
                      </button>
                      <button
                        type="button"
                        disabled={line.locked}
                        title="Remove"
                        aria-label={'Remove ' + name}
                        onClick={() => run({ type: 'remove', id: line.id })}
                      >
                        <Trash2 trigger="auto" />
                      </button>
                    </div>
                  );
                })
            ) : (
              <p>Drag from a ruler or enter a position to add a guide.</p>
            )}
          </div>
          <label className="pr-guide-snap">
            <input type="checkbox" checked={snap} onChange={(e) => snapGuides(e.target.checked)} />
            Snap to guides
          </label>
          {confirm && (
            <p role="alert">
              Remove {count} unlocked {count === 1 ? 'guide' : 'guides'} from this page?
            </p>
          )}
        </div>
        <footer>
          {confirm ? (
            <>
              <button type="button" onClick={() => ask(false)}>
                Cancel
              </button>
              <button type="button" onClick={() => run({ type: 'clear-unlocked' })}>
                Remove unlocked
              </button>
            </>
          ) : (
            <>
              <button type="button" disabled={!count} onClick={() => ask(true)}>
                Clear unlocked
              </button>
              <button type="button" onClick={close}>
                Done
              </button>
            </>
          )}
        </footer>
      </form>
    </dialog>
  );
}
