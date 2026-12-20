import { memo, useLayoutEffect, useRef } from 'react';
import type { Shape } from './contract';
import { canvasOverviewBounds } from './viewport';

// Batch adjacent small cards without crossing other layers. The backing store
// is bounded even when a board spans millions of world units.
export const DenseCards = memo(function DenseCards({ items, zoom }: { items: Shape[]; zoom: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const b = canvasOverviewBounds(items);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const scale = Math.min(zoom * 2, 4096 / Math.max(b.width, b.height));
    canvas.width = Math.ceil(b.width * scale);
    canvas.height = Math.ceil(b.height * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);
    ctx.translate(-b.x, -b.y);
    for (const s of items) {
      ctx.fillStyle = s.fill;
      ctx.globalAlpha = s.opacity ?? 1;
      ctx.fillRect(s.x, s.y, s.width, s.height);
      if (s.text) {
        ctx.font = s.size + 'px sans-serif';
        ctx.fillStyle = s.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          s.text.split('\n')[0].slice(0, 24),
          s.x + s.width / 2,
          s.y + s.height / 2,
          s.width * 0.9,
        );
      }
    }
  }, [items, zoom]);
  return (
    <canvas
      ref={ref}
      data-batch={items.length}
      style={{
        position: 'absolute',
        left: b.x,
        top: b.y,
        width: b.width,
        height: b.height,
        pointerEvents: 'none',
      }}
    />
  );
});
