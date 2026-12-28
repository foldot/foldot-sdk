import { useLayoutEffect, useRef } from 'react';
import { Plus } from 'kubai-icons-react/line';
import { shortcutLabel } from './controls';

// Keep the picked segment free for dragging, adding points and editing
// labels. The toolbar remains available when both sides are crowded.
export function StepButton({
  x,
  y,
  vertical,
  viewport,
  open,
}: {
  x: number;
  y: number;
  vertical: boolean;
  viewport: { width: number; height: number };
  open: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const button = ref.current!;
    const root = button.parentElement!;
    const bounds = root.getBoundingClientRect();
    const half = button.offsetWidth / 2;
    const px = bounds.left + x,
      py = bounds.top + y;
    // A diagonal line or waypoint may touch a corner of the first target.
    const positions = [16, 24].flatMap((space) => {
      const gap = half + space;
      return vertical
        ? [
            [gap, 0],
            [-gap, 0],
          ]
        : [
            [0, -gap],
            [0, gap],
          ];
    });
    if (x < 0 || y < 0 || x > bounds.width || y > bounds.height) {
      button.style.visibility = 'hidden';
      return;
    }
    const avoid = Array.from(
      root.querySelectorAll(
        '.pr-bar, .pr-actions, .pr-top, .pr-zoom, .pr-tools, [data-anchor], [data-bend], [data-waypoint], [data-add-point]',
      ),
      (el) => el.getBoundingClientRect(),
    );
    button.style.pointerEvents = 'none';
    const offset = positions.find(([dx, dy]) => {
      const cx = px + dx,
        cy = py + dy;
      const r = half + 4;
      if (cx - r < bounds.left || cy - r < bounds.top || cx + r > bounds.right || cy + r > bounds.bottom)
        return false;
      if (
        avoid.some(
          (o) =>
            o.width && o.height && o.right > cx - r && o.left < cx + r && o.bottom > cy - r && o.top < cy + r,
        )
      )
        return false;
      for (const u of [2 - half, 0, half - 2])
        for (const v of [2 - half, 0, half - 2]) {
          const el = button.ownerDocument.elementFromPoint(cx + u, cy + v);
          if (el?.closest('[data-wire],[data-wire-label],[data-shape]:not([data-kind=frame]),button,input'))
            return false;
        }
      return true;
    });
    button.style.pointerEvents = '';
    button.style.visibility = offset ? 'visible' : 'hidden';
    if (!offset) return;
    const [dx, dy] = offset;
    button.style.left = x + dx - half + 'px';
    button.style.top = y + dy - half + 'px';
    button.style.setProperty('--fd-step-leader', Math.abs(dx || dy) - half - 4 + 'px');
    button.dataset.side = dx > 0 ? 'right' : dx < 0 ? 'left' : dy < 0 ? 'above' : 'below';
  }, [x, y, vertical, viewport]);
  return (
    <button
      type="button"
      ref={ref}
      className="pr-step-here"
      aria-label="Insert step here"
      title={'Insert step here · ' + shortcutLabel('Alt Shift Enter')}
      aria-keyshortcuts="Alt+Shift+Enter"
      onClick={open}
    >
      <Plus trigger="auto" aria-hidden="true" />
    </button>
  );
}
