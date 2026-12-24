import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  GripHorizontal,
  GripVertical,
} from 'lucide-react';
import { Btn } from './controls';
import { rotatedBounds } from './viewport';
import type { Shape } from './contract';
import type { linearOrder } from './linear-order';

type Run = NonNullable<ReturnType<typeof linearOrder>>;
export function OrderTools({
  run,
  index,
  choose,
  move,
  close,
  labels,
}: {
  run: Run;
  index: number;
  choose: (position: number) => void;
  move: (position: number) => void;
  close: () => void;
  labels: (id: string) => string;
}) {
  const horizontal = run.direction === 'horizontal';
  const Earlier = horizontal ? ArrowLeft : ArrowUp,
    Later = horizontal ? ArrowRight : ArrowDown;
  return (
    <>
      <label className="pr-order-index" title={labels(run.ids[index])}>
        <span aria-hidden="true">
          {index + 1}
          <span className="pr-order-total"> / {run.ids.length}</span>
        </span>
        <ChevronDown aria-hidden="true" />
        <select
          aria-label="Item to move"
          value={run.ids[index]}
          onChange={(e) => choose(e.currentTarget.selectedIndex)}
        >
          {run.ids.map((id, i) => (
            <option key={id} value={id}>
              {i + 1}. {labels(id)}
            </option>
          ))}
        </select>
      </label>
      <span className="pr-order-label" role="status">
        {labels(run.ids[index])}, position {index + 1} of {run.ids.length}
      </span>
      <Btn label="Move earlier" disabled={index === 0} run={() => move(index - 1)}>
        <Earlier />
      </Btn>
      <Btn label="Move later" disabled={index === run.ids.length - 1} run={() => move(index + 1)}>
        <Later />
      </Btn>
      <Btn label="Finish reordering" run={close}>
        <Check />
      </Btn>
    </>
  );
}

export function OrderHandles({
  run,
  items,
  zoom,
  active,
  dragging,
  touch,
}: {
  run: Run;
  items: Shape[];
  zoom: number;
  active?: string;
  dragging?: { id: string; to: number };
  touch: boolean;
}) {
  const z = zoom,
    horizontal = run.direction === 'horizontal';
  const Grip = horizontal ? GripHorizontal : GripVertical;
  return (
    <>
      {items.map((s) => {
        if (dragging && s.id !== dragging.id) return null;
        const b = rotatedBounds(s);
        const left = b.x,
          top = b.y,
          w = b.width * z,
          h = b.height * z;
        const room = (horizontal ? h : w) >= (touch ? 96 : 72) && (horizontal ? w : h) >= (touch ? 60 : 48);
        const picked = s.id === active || !!dragging;
        if (!room && !picked) return null;
        return (
          <div
            key={s.id}
            aria-hidden="true"
            className="pr-order-object"
            data-active={picked || undefined}
            style={{
              left,
              top,
              width: w,
              height: h,
              transformOrigin: 'top left',
              transform: 'scale(' + 1 / z + ')',
            }}
          >
            {room && (
              <i
                data-reorder={s.id}
                className="pr-reorder-handle"
                title="Drag to reorder · Alt Shift O"
                data-axis={run.direction}
              >
                <Grip />
              </i>
            )}
            {dragging && (
              <span className="pr-order-position">
                {dragging.to + 1} / {run.ids.length}
              </span>
            )}
          </div>
        );
      })}
    </>
  );
}
