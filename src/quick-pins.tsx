import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import type { ConnectionPort, EdgePosition, Shape } from './contract';
import { nearestConnectionPoint } from './perimeter';

export type PortKey = 'fromPort' | 'toPort';
type View = { scrollX: number; scrollY: number; zoom: { value: number } };
const title = (end: PortKey) => (end === 'fromPort' ? 'Start' : 'End');

// The two handles belong to the local preview. Keep the same camera under
// the pointer while routing changes, then fit the selected route on release.
export function QuickPins({
  preview,
  view,
  touch,
  freeze,
  update,
  edit,
}: {
  preview: {
    source: Shape;
    card: Shape;
    path: { x: number; y: number; tx: number; ty: number };
    edge: Shape;
  };
  view: View;
  touch: boolean;
  freeze: (view?: View) => void;
  update: (key: PortKey, port?: ConnectionPort) => void;
  edit: (key: PortKey) => void;
}) {
  const drag = useRef<
    { id: number; end: PortKey; x: number; y: number; before?: ConnectionPort; moved: boolean } | undefined
  >(undefined);
  const { source, card, path } = preview;
  const z = view.zoom.value;
  const size = touch ? 44 : 24;
  function cancel() {
    const active = drag.current;
    if (!active) return;
    drag.current = undefined;
    if (active.moved) update(active.end, active.before);
    freeze();
  }
  useLayoutEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (!drag.current) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') cancel();
    };
    window.addEventListener('keydown', escape, true);
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('keydown', escape, true);
      window.removeEventListener('blur', cancel);
      cancel();
    };
  }, []);
  function move(e: PointerEvent<HTMLSpanElement>) {
    const active = drag.current;
    if (!active || active.id !== e.pointerId) return;
    if (!active.moved && Math.hypot(e.clientX - active.x, e.clientY - active.y) < 3) return;
    active.moved = true;
    const box = e.currentTarget.parentElement!.getBoundingClientRect();
    const point = nearestConnectionPoint(active.end === 'fromPort' ? source : card, {
      x: (e.clientX - box.left) / z - view.scrollX,
      y: (e.clientY - box.top) / z - view.scrollY,
    });
    update(active.end, point);
  }
  // When the ends meet, both positions are still editable from the side selectors.
  const crowded = Math.max(Math.abs(path.x - path.tx), Math.abs(path.y - path.ty)) * z < size;
  return (
    <>
      {(['fromPort', 'toPort'] as const).map((end) => {
        const start = end === 'fromPort';
        if (crowded && drag.current?.end !== end) return null;
        return (
          <span
            key={end}
            data-link-pin={end}
            aria-hidden="true"
            title={title(end) + ' point · Drag along the outline or click to enter percentages'}
            style={{
              width: size,
              height: size,
              left: ((start ? path.x : path.tx) + view.scrollX) * z,
              top: ((start ? path.y : path.ty) + view.scrollY) * z,
            }}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (drag.current || e.button !== 0 || !e.isPrimary) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = {
                id: e.pointerId,
                end,
                x: e.clientX,
                y: e.clientY,
                before: preview.edge[end],
                moved: false,
              };
              freeze(view);
            }}
            onPointerMove={move}
            onPointerCancel={cancel}
            onLostPointerCapture={cancel}
            onPointerUp={(e) => {
              const active = drag.current;
              if (!active || e.pointerId !== active.id) return;
              move(e);
              drag.current = undefined;
              freeze();
              if (!active.moved) edit(end);
            }}
          />
        );
      })}
    </>
  );
}

export function PointFields({
  end,
  point,
  update,
  done,
}: {
  end: PortKey;
  point: ConnectionPort;
  update: (p: EdgePosition) => void;
  done: (save: boolean) => void;
}) {
  const first = useRef<HTMLInputElement>(null);
  const [invalid, setInvalid] = useState({ u: false, v: false });
  const valid = !invalid.u && !invalid.v;
  useLayoutEffect(() => {
    first.current?.focus({ preventScroll: true });
    first.current?.select();
  }, []);
  if (typeof point !== 'object') return null;
  return (
    <div
      className="pr-link-picker pr-point-fields"
      role="group"
      aria-label={title(end) + ' point'}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          done(false);
        }
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
          e.preventDefault();
          if (valid && !e.repeat) done(true);
        }
      }}
    >
      <strong>{title(end)} point</strong>
      <section>
        {(['u', 'v'] as const).map((axis, i) => {
          const name = i ? 'Y' : 'X';
          return (
            <label key={axis}>
              {name} %
              <input
                ref={i ? undefined : first}
                type="number"
                min={0}
                max={100}
                step="any"
                inputMode="decimal"
                aria-label={title(end) + ' ' + name + ' percent'}
                aria-invalid={invalid[axis]}
                defaultValue={Math.round(point[axis] * 10000) / 100}
                onChange={(e) => {
                  const n = e.currentTarget.valueAsNumber;
                  const ok = Number.isFinite(n) && n >= 0 && n <= 100;
                  setInvalid((prev) => ({ ...prev, [axis]: !ok }));
                  if (ok) update({ ...point, [axis]: n / 100 });
                }}
              />
            </label>
          );
        })}
      </section>
      {valid ? (
        <small>From the top left, before rotation. The line snaps to the nearest edge.</small>
      ) : (
        <small role="alert">Enter a value from 0 to 100.</small>
      )}
      <div>
        <button type="button" onClick={() => done(false)}>
          Cancel
        </button>
        <button type="button" disabled={!valid} onClick={() => done(true)}>
          Set point
        </button>
      </div>
    </div>
  );
}
