import { MoveHorizontal, MoveVertical } from 'kubai-icons-react/line';
import { useLayoutEffect, useRef } from 'react';
import { rotatedBounds, type CanvasViewport } from './viewport';
import type { Shape } from './contract';
import { canvasToolbarObstacles } from './paper';
import type { linearSpacing } from './align';

export function SpacingGrip({
  spacing,
  camera,
  size,
  preview,
  obstacles,
  dimensions,
  bounds,
  origin,
  exit,
  commit,
}: {
  spacing: NonNullable<ReturnType<typeof linearSpacing>>;
  camera: { scrollX: number; scrollY: number; zoom: { value: number } };
  size: { width: number; height: number };
  preview?: number;
  obstacles: Shape[];
  dimensions: boolean;
  bounds: CanvasViewport;
  origin: number;
  exit: () => void;
  commit: (gap: number) => void;
}) {
  const handle = useRef<HTMLDivElement>(null);
  const horizontal = spacing.direction === 'horizontal';
  const Icon = horizontal ? MoveHorizontal : MoveVertical;
  const zoom = camera.zoom.value;
  const dragging = preview !== undefined;
  const gap = preview ?? spacing.gap;
  const mid = (origin + spacing.edge + gap / 2) * zoom;
  const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
  useLayoutEffect(() => {
    const el = handle.current!,
      root = el.closest<HTMLElement>('.pr-root')!;
    const w = el.offsetWidth,
      h = el.offsetHeight;
    const box = root.getBoundingClientRect();
    const bars = canvasToolbarObstacles(root);
    // Horizontal is laid out first. Reserve its final position for the row control.
    const avoid = '.pr-options,.pr-dims,.pr-pin,[data-reorder]';
    const sibling = !horizontal && root.querySelector('[data-spacing="horizontal"]');
    for (const node of root.querySelectorAll(avoid)) {
      const r = node.getBoundingClientRect();
      bars.push({ left: r.left - box.left, top: r.top - box.top, width: r.width, height: r.height });
    }
    const other = sibling && sibling.getBoundingClientRect();
    if (other)
      bars.push({
        left: other.left - box.left,
        top: other.top - box.top,
        width: other.width,
        height: other.height,
      });
    const x = horizontal ? mid - w / 2 : bounds.x + bounds.width + 16;
    const y = horizontal ? bounds.y + bounds.height + 12 : mid - h / 2;
    const collides = (
      left: number,
      top: number,
      b: { left: number; top: number; width: number; height: number },
    ) =>
      left + w + 4 > b.left &&
      left < b.left + b.width + 4 &&
      top + h + 4 > b.top &&
      top < b.top + b.height + 4;
    // Prefer the first gap. Try nearby positions before covering artwork.
    const candidates = [
      [x, y],
      [x, y + h + 16],
      [x + w + 12, y],
      [x - w - 12, y],
      [bounds.x + bounds.width + 16, bounds.y + bounds.height / 2 - h / 2],
      [bounds.x - w - 16, bounds.y + bounds.height / 2 - h / 2],
    ];
    // On phones the two targets can share the strip below the selection.
    if (other)
      candidates.push(
        [other.right - box.left + 8, other.top - box.top],
        [other.left - box.left - w - 8, other.top - box.top],
      );
    const centerX = clamp(bounds.x + bounds.width / 2 - w / 2, 8, size.width - w - 8);
    const centerY = clamp(bounds.y + bounds.height / 2 - h / 2, 8, size.height - h - 8);
    candidates.push(
      [centerX, bounds.y - h - 12],
      [centerX, bounds.y + bounds.height + 12],
      [horizontal ? x : bounds.x - w - 16, horizontal ? bounds.y - h - 12 : y],
    );
    // The first gap may be offscreen at high zoom or behind a toolbar.
    for (const t of [centerY, size.height / 2 - h / 2, 72, size.height - h - 72]) {
      candidates.push([size.width - w - 12, t], [12, t], [centerX, t]);
    }
    if (horizontal && dimensions) candidates.unshift([x, y + 28]);
    const available = candidates.filter(
      ([left, top]) =>
        left >= 8 &&
        top >= 8 &&
        left + w + 8 <= size.width &&
        top + h + 8 <= size.height &&
        !bars.some((b) => collides(left, top, b)),
    );
    const clear = available.find(
      ([left, top]) =>
        !obstacles.some((s) => {
          if (s.hidden || s.kind === 'frame' || s.opacity === 0) return false;
          const b = rotatedBounds(s);
          return collides(left, top, {
            left: (b.x + camera.scrollX) * zoom,
            top: (b.y + camera.scrollY) * zoom,
            width: b.width * zoom,
            height: b.height * zoom,
          });
        }),
    );
    const [left, top] = clear ??
      available[0] ?? [clamp(x, 8, size.width - w - 8), clamp(y, 8, size.height - h - 8)];
    el.style.left = left + 'px';
    el.style.top = top + 'px';
  });
  return (
    <div
      ref={handle}
      className="pr-spacing-grip"
      data-spacing={spacing.direction}
      data-dragging={dragging || undefined}
      role="slider"
      tabIndex={0}
      aria-label={'Adjust ' + spacing.direction + ' spacing'}
      aria-orientation={spacing.direction}
      aria-valuenow={gap}
      aria-valuetext={gap + ' px'}
      aria-valuemin={0}
      aria-valuemax={2000}
      title={(horizontal ? 'Horizontal gap' : 'Vertical gap') + ' · Alt Shift G'}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey || dragging) return;
        e.stopPropagation();
        if (e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault();
          exit();
          return;
        }
        const step = e.shiftKey ? 10 : 1;
        const values: Record<string, number> = {
          ArrowUp: gap + step,
          ArrowRight: gap + step,
          ArrowDown: gap - step,
          ArrowLeft: gap - step,
          PageUp: gap + 10,
          PageDown: gap - 10,
          Home: 0,
          End: 2000,
        };
        if (typeof values[e.key] !== 'number') return;
        e.preventDefault();
        commit(clamp(values[e.key], 0, 2000));
      }}
    >
      <Icon trigger="parent" aria-hidden="true" />
      {gap}
    </div>
  );
}
