import { useLayoutEffect, useRef, useState, createContext, type ReactNode } from 'react';
import type { Shape } from './contract';
import { paintCSS } from './paint';

export function playbackSize(frame: Shape) {
  return {
    width: Math.min(frame.width, frame.viewportWidth ?? frame.width),
    height: Math.min(frame.height, frame.viewportHeight ?? frame.height),
  };
}

// One entry per visit. Revisiting a frame by a new link starts at the origin,
// whereas Back returns to the previous entry and its position in board units.
export type Visit = { id: string };
export type Positions = WeakMap<Visit, { x: number; y: number }>;
export const ScrollOffset = createContext({ x: 0, y: 0 });
export function Screen({
  trackEdges,
  frame,
  factor,
  enabled,
  hints,
  visit,
  positions,
  pinned,
  leaving,
  children,
}: {
  frame: Shape;
  trackEdges: boolean;
  factor: number;
  enabled: boolean;
  hints: boolean;
  visit: Visit;
  positions: Positions;
  pinned: ReactNode;
  leaving?: boolean;
  children: ReactNode;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [offset, track] = useState({ x: 0, y: 0 });
  const { width, height } = playbackSize(frame);
  const horizontal = width < frame.width,
    vertical = height < frame.height;
  const scrolling = horizontal || vertical;
  function remember() {
    const node = el.current;
    if (!node || !scrolling) return;
    const x = node.scrollLeft / factor,
      y = node.scrollTop / factor;
    positions.set(visit, { x, y });
    if (trackEdges) track((prev) => (prev.x === x && prev.y === y ? prev : { x, y }));
  }
  useLayoutEffect(() => {
    const node = el.current!;
    const saved = positions.get(visit);
    node.scrollLeft = horizontal ? (saved?.x ?? 0) * factor : 0;
    node.scrollTop = vertical ? (saved?.y ?? 0) * factor : 0;
    if (scrolling) remember();
    else {
      positions.delete(visit);
      if (trackEdges) track({ x: 0, y: 0 });
    }
  }, [visit, factor, width, height, frame.width, frame.height, trackEdges]);
  useLayoutEffect(() => {
    el.current!.inert = !enabled;
  }, [enabled]);
  return (
    <div
      className={'pr-screen' + (hints ? ' pr-hints' : '') + (scrolling ? ' pr-scroll-screen' : '')}
      ref={el}
      aria-hidden={!enabled || undefined}
      role={scrolling ? 'region' : undefined}
      aria-label={scrolling ? frame.name || frame.text || 'Scrollable frame' : undefined}
      tabIndex={scrolling && enabled ? 0 : undefined}
      data-active-screen={enabled || undefined}
      data-leaving={leaving || undefined}
      onScroll={remember}
      style={{
        pointerEvents: enabled ? 'auto' : 'none',
        width: width * factor,
        height: height * factor,
        background: paintCSS(frame),
        overflowX: horizontal ? 'auto' : 'hidden',
        overflowY: vertical ? 'auto' : 'hidden',
      }}
    >
      <div
        style={{
          width: frame.width * factor,
          height: frame.height * factor,
          position: 'relative',
          overflow: 'clip',
        }}
      >
        {pinned && (
          <div className="pr-stationary">
            <div className="pr-world" style={{ transform: 'scale(' + factor + ')' }}>
              <ScrollOffset.Provider value={offset}>{pinned}</ScrollOffset.Provider>
            </div>
          </div>
        )}
        <div className="pr-world" style={{ transform: 'scale(' + factor + ')' }}>
          <ScrollOffset.Provider value={offset}>{children}</ScrollOffset.Provider>
        </div>
      </div>
    </div>
  );
}
