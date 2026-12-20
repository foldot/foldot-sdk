import { ancestors } from './contract';
import { paintOrder, frameScene, connectionEnds, connector } from './scene';
import { paintCSS } from './paint';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Undo2, RotateCcw, X, MousePointerClick } from 'lucide-react';
import { Btn } from './controls';
import { Visual, box } from './visual';
import type { Components } from './editor';
import type { Shape } from './contract';
import { readingOrder } from './layout';
export interface PlayerProps {
  scene: Shape[];
  initial?: string;
  components?: Components;
  onNavigate?: (frame: Shape, index: number) => void;
  onClose: (target?: Shape) => void;
}
export function Player({ scene, initial, components, onNavigate, onClose }: PlayerProps) {
  const frames = useMemo(
    () => readingOrder(scene.filter((s) => s.kind === 'frame' && !s.parent && !s.hidden)),
    [scene],
  );
  const [trail, set] = useState([initial ?? frames[0]?.id]);
  const [hints, toggle] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  const [size, resize] = useState({ width: 0, height: 0 });
  const ids = useMemo(() => new Map(scene.map((s) => [s.id, s])), [scene]);
  const page = frames.find((s) => s.id === trail.at(-1)) ?? frames[0];
  const index = frames.indexOf(page);
  function jump(id: string) {
    if (id !== page?.id) set((history) => [...history.slice(-199), id]);
  }
  function step(delta: number) {
    jump(frames[(index + delta + frames.length) % frames.length].id);
  }
  function back() {
    if (trail.length > 1) set(trail.slice(0, -1));
  }
  useLayoutEffect(() => {
    const el = screen.current;
    if (!el) {
      onClose();
      return;
    }
    const before = document.activeElement;
    el.focus();
    const observer = new ResizeObserver(() => resize({ width: el.clientWidth, height: el.clientHeight }));
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, [!!page]);
  const navigate = useRef(onNavigate);
  navigate.current = onNavigate;
  useLayoutEffect(() => {
    screen.current?.focus({ preventScroll: true });
    if (page) navigate.current?.(page, index);
  }, [page?.id, index]);
  const marker = useId();
  const slide = useMemo(() => (page ? frameScene(scene, page) : []), [scene, page]);
  if (!page) return null;
  const slideIds = new Set(slide.map((s) => s.id));
  const scale = Math.max(0.001, Math.min((size.width - 48) / page.width, (size.height - 132) / page.height));
  return (
    <div
      className="pr-root pr-player"
      ref={screen}
      tabIndex={-1}
      role="dialog"
      aria-label="Prototype"
      aria-modal="true"
      onCut={(e) => e.stopPropagation()}
      onCopy={(e) => e.stopPropagation()}
      onPaste={(e) => e.stopPropagation()}
      onDrop={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          onClose();
          return;
        }
        if (e.key === 'Tab') {
          const targets = Array.from(
            screen.current!.querySelectorAll<HTMLElement>(
              'button:not([disabled]),[tabindex="0"],a[href],input,textarea,select',
            ),
          );
          if (targets.length) {
            e.preventDefault();
            const i = targets.indexOf(document.activeElement as HTMLElement);
            targets[
              i < 0
                ? e.shiftKey
                  ? targets.length - 1
                  : 0
                : (i + (e.shiftKey ? -1 : 1) + targets.length) % targets.length
            ].focus();
          }
          return;
        }
        if ((e.target as HTMLElement).closest('input,textarea,select,[contenteditable]')) return;
        if (['ArrowLeft', 'ArrowRight', 'Backspace', 'Home', 'End'].includes(e.key)) e.preventDefault();
        if (e.key === 'ArrowLeft') step(-1);
        if (e.key === 'ArrowRight') step(1);
        if (e.key === 'Home') jump(frames[0].id);
        if (e.key === 'End') jump(frames.at(-1)!.id);
        if (e.key === 'Backspace') back();
      }}
    >
      <div className="pr-play">
        <div
          key={page.id}
          className={'pr-screen' + (hints ? ' pr-hints' : '')}
          style={{ width: page.width * scale, height: page.height * scale, background: paintCSS(page) }}
        >
          <div className="pr-world" style={{ transform: 'scale(' + scale + ')' }}>
            {paintOrder(slide)
              .filter((s) => s.id !== page.id && s.kind !== 'wire')
              .map((s) => {
                const dest = s.to ? ids.get(s.to) : undefined;
                const target = dest ? (ancestors(dest, ids).at(-1) ?? dest) : undefined;
                const enabled = target && !target.hidden && !dest?.hidden;
                const activate = () => {
                  if (enabled) target.kind === 'frame' ? jump(target.id) : onClose(target);
                };
                return (
                  <div
                    key={s.id}
                    className={'pr-item pr-' + s.kind}
                    role={enabled ? 'button' : undefined}
                    tabIndex={enabled ? 0 : undefined}
                    style={{
                      ...box(s),
                      left: s.x - page.x,
                      top: s.y - page.y,
                      cursor: enabled ? 'pointer' : 'default',
                    }}
                    onClick={activate}
                    onKeyDown={(e) => {
                      if (enabled && ['Enter', ' '].includes(e.key)) {
                        e.preventDefault();
                        activate();
                      }
                    }}
                  >
                    {s.kind !== 'frame' && <Visual s={s} components={components} playing />}
                  </div>
                );
              })}
            <svg
              aria-hidden="true"
              viewBox={[page.x, page.y, page.width, page.height].join(' ')}
              style={{
                width: page.width,
                height: page.height,
                position: 'absolute',
                left: 0,
                top: 0,
                pointerEvents: 'none',
              }}
            >
              <defs>
                <marker id={marker} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path fill="#6757ea" d="M0 0L8 4 0 8Z" />
                </marker>
              </defs>
              {slide.map((s) => {
                const wire = s.kind === 'wire';
                const from = wire ? s.from : s.branchOf;
                const to = wire ? s.to : s.id;
                if (!from || !to || !slideIds.has(from) || !slideIds.has(to)) return null;
                const a = ids.get(from)!,
                  b = ids.get(to)!;
                const { x, y, tx, ty } = connectionEnds(a, b, ids);
                return (
                  <g key={s.id}>
                    <path
                      d={connector(a, b, ids, s.routing)}
                      fill="none"
                      stroke={wire ? '#6757ea' : '#54988e'}
                      strokeWidth="2"
                      markerEnd={wire ? 'url(#' + marker + ')' : undefined}
                    />
                    {wire && s.text && (
                      <text
                        x={(x + tx) / 2}
                        y={(y + ty) / 2}
                        dominantBaseline="middle"
                        textAnchor="middle"
                        fontSize="14"
                        fill="#302858"
                        stroke="white"
                        strokeWidth="6"
                        paintOrder="stroke"
                      >
                        {s.text}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
        <div className="pr-bar" role="toolbar" aria-label="Playback">
          <Btn label="Back" disabled={trail.length < 2} run={back}>
            <Undo2 />
          </Btn>
          <Btn label="Restart prototype" run={() => set([frames[0].id])}>
            <RotateCcw />
          </Btn>
          <Btn label="Previous" run={() => step(-1)}>
            <ArrowLeft />
          </Btn>
          <span aria-live="polite">
            {page.text} · {index + 1} / {frames.length}
          </span>
          <Btn label="Next" run={() => step(1)}>
            <ArrowRight />
          </Btn>
          <Btn label="Show hotspots" active={hints} run={() => toggle(!hints)}>
            <MousePointerClick />
          </Btn>
          <Btn label="Exit presentation" run={() => onClose()}>
            <X />
          </Btn>
        </div>
      </div>
    </div>
  );
}
