import { ancestors, usesDestination, type Overlay } from './contract';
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
  onOverlayChange?: (stack: readonly Shape[]) => void;
  onNavigate?: (frame: Shape, index: number) => void;
  onClose: (target?: Shape) => void;
}
export function Player({ scene, initial, components, onNavigate, onOverlayChange, onClose }: PlayerProps) {
  const frames = useMemo(
    () => readingOrder(scene.filter((s) => s.kind === 'frame' && !s.parent && !s.hidden)),
    [scene],
  );
  const [layers, layer] = useState<(Overlay & { id: string; trigger: string })[]>([]);
  const [trail, set] = useState([initial ?? frames[0]?.id]);
  const [hints, toggle] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  const [size, resize] = useState({ width: 0, height: 0 });
  const ids = useMemo(() => new Map(scene.map((s) => [s.id, s])), [scene]);
  const page = frames.find((s) => s.id === trail.at(-1)) ?? frames[0];
  const index = frames.indexOf(page);
  const byId = useMemo(() => new Map(frames.map((f) => [f.id, f])), [frames]);
  const missing = layers.findIndex((l) => !byId.has(l.id) || page?.id === l.id);
  const active = missing < 0 ? layers : layers.slice(0, missing);
  const depth = active.length;
  const path = active.map((l) => l.id).join('/');
  const previous = useRef(layers);
  const onLayers = useRef(onOverlayChange);
  onLayers.current = onOverlayChange;
  useLayoutEffect(() => {
    if (missing >= 0) {
      layer(active);
      return;
    }
    if (previous.current.length > depth) {
      const trigger = previous.current[depth]?.trigger;
      const source = Array.from(screen.current?.querySelectorAll<HTMLElement>('[data-hotspot]') ?? []).find(
        (el) => el.dataset.hotspot === trigger && !el.closest('[aria-hidden="true"]'),
      );
      (source ?? screen.current)?.focus({ preventScroll: true });
    } else if (depth) {
      screen.current
        ?.querySelector<HTMLElement>('.pr-overlay:not([aria-hidden])')
        ?.focus({ preventScroll: true });
    }
    previous.current = active;
    onLayers.current?.(active.map((l) => byId.get(l.id)!));
  }, [path, missing]);
  function dismiss() {
    layer(active.slice(0, -1));
  }
  function jump(id: string) {
    if (depth) layer([]);
    if (id !== page?.id) set((history) => [...history.slice(-199), id]);
  }
  function step(delta: number) {
    jump(frames[(index + delta + frames.length) % frames.length].id);
  }
  function back() {
    if (depth) dismiss();
    else if (trail.length > 1) set(trail.slice(0, -1));
  }
  useLayoutEffect(() => {
    const el = screen.current;
    if (!el) {
      onClose();
      return;
    }
    const before = document.activeElement;
    el.focus();
    const measure = () => {
      const width = el.clientWidth,
        height = el.clientHeight;
      resize((previous) =>
        previous.width === width && previous.height === height ? previous : { width, height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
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
  const markerPrefix = useId();
  if (!page) return null;
  const scale = Math.max(0.001, Math.min((size.width - 48) / page.width, (size.height - 132) / page.height));
  function renderFrame(frame: Shape, level: number, factor: number) {
    const marker = markerPrefix + '-' + level;
    const slide = frameScene(scene, frame);
    const slideIds = new Set(slide.map((s) => s.id));
    const enabledLayer = level === depth;
    return (
      <div
        key={frame.id}
        ref={(node) => {
          if (node) node.inert = !enabledLayer;
        }}
        aria-hidden={!enabledLayer || undefined}
        className={'pr-screen' + (hints ? ' pr-hints' : '')}
        style={{
          pointerEvents: enabledLayer ? 'auto' : 'none',
          width: frame.width * factor,
          height: frame.height * factor,
          background: paintCSS(frame),
        }}
      >
        <div className="pr-world" style={{ transform: 'scale(' + factor + ')' }}>
          {paintOrder(slide)
            .filter((s) => s.id !== frame.id && s.kind !== 'wire')
            .map((s) => {
              const dest = s.to ? ids.get(s.to) : undefined;
              const parents = dest ? ancestors(dest, ids) : [];
              const target = dest ? (parents.at(-1) ?? dest) : undefined;
              const action = s.interaction;
              const overlay = action && usesDestination(action) ? action : undefined;
              const available = target && !dest?.hidden && !parents.some((f) => f.hidden);
              const enabled =
                enabledLayer &&
                (action?.action === 'back'
                  ? depth > 0 || trail.length > 1
                  : action?.action === 'close'
                    ? depth > 0
                    : available &&
                      (!overlay ||
                        (target.kind === 'frame' &&
                          target.id !== page.id &&
                          !active.some((l) => l.id === target.id) &&
                          (depth < 12 || overlay.action === 'swap'))));
              const activate = () => {
                if (!enabled) return;
                if (action?.action === 'back') return back();
                if (action?.action === 'close') return dismiss();
                if (!target) return;
                if (!overlay) return target.kind === 'frame' ? jump(target.id) : onClose(target);
                const swap = overlay.action === 'swap' && depth > 0;
                const trigger = swap ? active[depth - 1].trigger : s.id;
                layer([...(swap ? active.slice(0, -1) : active), { ...overlay, id: target.id, trigger }]);
              };
              return (
                <div
                  key={s.id}
                  className={'pr-item pr-' + s.kind}
                  role={enabled ? 'button' : undefined}
                  tabIndex={enabled ? 0 : undefined}
                  data-hotspot={enabled ? s.id : undefined}
                  aria-label={enabled && !s.text.trim() ? s.name || target?.text || 'Activate' : undefined}
                  style={{
                    ...box(s),
                    left: s.x - frame.x,
                    top: s.y - frame.y,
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
            viewBox={[frame.x, frame.y, frame.width, frame.height].join(' ')}
            style={{
              width: frame.width,
              height: frame.height,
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
    );
  }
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
          e.preventDefault();
          if (depth) dismiss();
          else onClose();
          return;
        }
        if (e.key === 'Tab') {
          const targets = Array.from(
            screen.current!.querySelectorAll<HTMLElement>(
              'button:not([disabled]),[tabindex="0"],a[href],input,textarea,select',
            ),
          ).filter((el) => !el.closest('[aria-hidden="true"]'));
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
      <div
        className="pr-play"
        onClick={(e) => {
          if (e.target === e.currentTarget && depth && active[depth - 1].dismissOutside !== false) dismiss();
        }}
      >
        <div className="pr-prototype-stage">
          {renderFrame(page, 0, scale)}
          {active.map((entry, i) => {
            const frame = byId.get(entry.id)!;
            const factor =
              scale * Math.min(1, (0.9 * page.width) / frame.width, (0.9 * page.height) / frame.height);
            return (
              <div
                className={'pr-overlay pr-overlay-' + (entry.position ?? 'center')}
                key={entry.id}
                role="group"
                aria-label={frame.text || 'Overlay'}
                tabIndex={-1}
                aria-hidden={i + 1 !== depth || undefined}
                onClick={(e) => {
                  if (e.target === e.currentTarget && entry.dismissOutside !== false) dismiss();
                }}
              >
                {renderFrame(frame, i + 1, factor)}
              </div>
            );
          })}
        </div>
        <div className="pr-bar" role="toolbar" aria-label="Playback">
          <Btn label="Back" disabled={!depth && trail.length < 2} run={back}>
            <Undo2 />
          </Btn>
          <Btn
            label="Restart prototype"
            run={() => {
              layer([]);
              set([initial && byId.has(initial) ? initial : frames[0].id]);
            }}
          >
            <RotateCcw />
          </Btn>
          <Btn label="Previous" run={() => step(-1)}>
            <ArrowLeft />
          </Btn>
          <span aria-live="polite">
            {depth ? byId.get(active[depth - 1].id)?.text || 'Overlay' : page.text} · {index + 1} /{' '}
            {frames.length}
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
