import { ScreenFinder } from './screen-finder';
import { useInterfaceTheme, type InterfaceTheme } from './theme';
import { autoRouting, obstacleIndex, type Obstacles } from './obstacles';
import { ArrowMarker, DiagramLine } from './visual';
import { inletOffsets, type Ports, wirePath } from './connector';
import { ancestors, isOverlay, usesDestination, type Overlay, type PrototypeTransition } from './contract';
import { paintOrder, frameScene } from './scene';
import { ScrollOffset, Screen, playbackSize, type Visit, type Positions } from './scroll-screen';
import { useContext, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ValueField } from './value-field';
import { useHoverLabels } from './hover-labels';
import {
  Search,
  Sliders as SlidersHorizontal,
  ArrowLeft,
  ArrowRight,
  Undo2,
  RotateCcw,
  X,
  MousePointerClick,
} from 'kubai-icons-react/line';
import { Btn } from './controls';
import { Visual, box } from './visual';
import type { Components } from './editor';
import type { Shape } from './contract';
import type { PrototypeVariable, VariableValue } from './contract';
import { prototypeValues, prototypeLabel, prototypeAction, type PrototypeState } from './prototype-state';
import { readingOrder } from './layout';
import { prototypeFlow } from './presentation';
import {
  captureLayers,
  animateLayers,
  matchPrototypeLayers,
  type LayerKeys,
  type LayerCapture,
} from './smart-animate';
export interface PlayerProps {
  theme?: InterfaceTheme;
  scene: Shape[];
  variables?: readonly PrototypeVariable[];
  /** Show author tools for local test values. Omit in review and standalone playback. */
  inspectVariables?: boolean;
  onValuesChange?: (values: PrototypeState) => void;
  initial?: string;
  /** Lock playback to the screens and overlays reachable from initial. */
  flowOnly?: boolean;
  layerKeys?: LayerKeys;
  components?: Components;
  onOverlayChange?: (stack: readonly Shape[]) => void;
  onNavigate?: (frame: Shape, index: number) => void;
  onClose: (target?: Shape) => void;
}
export function Player(props: PlayerProps) {
  const roots = useMemo(
    () => readingOrder(props.scene.filter((s) => s.kind === 'frame' && !s.parent && !s.hidden)),
    [props.scene],
  );
  const entries = roots.filter((f) => f.flowName);
  const [choice, choose] = useState(() =>
    props.initial ? entries.find((f) => f.id === props.initial)?.id : entries[0]?.id,
  );
  const start = props.flowOnly ? props.initial : choice;
  const scoped = !!props.flowOnly || !!start;
  const available = !!props.flowOnly || entries.some((f) => f.id === start);
  const flow = useMemo(
    () => (start && available ? prototypeFlow(props.scene, start) : undefined),
    [props.scene, start, available],
  );
  // Losing the active entry must not expose unrelated slides or turn a flow into page playback.
  const frames = scoped ? (flow?.screens ?? []) : roots;
  const picker =
    !props.flowOnly && entries.length > 0 ? (
      <select
        className="pr-flow-switch"
        aria-label="Prototype flow"
        value={start ?? ''}
        onChange={(e) => choose(e.target.value || undefined)}
      >
        <option value="">All frames</option>
        {entries.map((f) => (
          <option key={f.id} value={f.id}>
            {f.flowName} · {f.text}
          </option>
        ))}
      </select>
    ) : null;
  const initial = scoped ? start : entries.some((f) => f.id === props.initial) ? undefined : props.initial;
  return (
    <Playback
      {...props}
      key={start ?? ''}
      initial={initial}
      frames={frames}
      included={flow?.frames ?? frames}
      picker={picker}
      scoped={scoped}
    />
  );
}

function Playback({
  theme: preference,
  scene,
  initial,
  components,
  onNavigate,
  onOverlayChange,
  onClose,
  frames,
  included,
  picker,
  scoped,
  layerKeys,
  variables,
  inspectVariables,
  onValuesChange,
}: PlayerProps & {
  frames: Shape[];
  included: Shape[];
  picker: React.ReactNode;
  scoped: boolean;
}) {
  const theme = useInterfaceTheme(preference);
  const [layers, layer] = useState<(Overlay & { id: string; trigger: string })[]>([]);
  const positions = useRef<Positions>(new WeakMap());
  const [trail, set] = useState<Visit[]>([{ id: initial ?? frames[0]?.id }]);
  const [hints, toggle] = useState(false);
  const [finding, find] = useState(false);
  const [inspecting, inspect] = useState(false);
  const controls = !!inspectVariables && !!variables?.length;
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [choices, write] = useState<Map<string, VariableValue>>(() => new Map());
  const values = useMemo(() => prototypeValues(variables, choices), [variables, choices]);
  const booleanLabels = useMemo(() => new Map(variables?.map((v) => [v.id, v.labels])), [variables]);
  const previousValues = useRef<PrototypeState | undefined>(undefined);
  const report = useRef(onValuesChange);
  report.current = onValuesChange;
  useLayoutEffect(() => {
    const previous = previousValues.current;
    if (previous?.size === values.size && [...values].every(([id, value]) => previous.get(id) === value))
      return;
    previousValues.current = values;
    // Forget a retired binding even if its definition is later restored by undo.
    if ([...choices].some(([id, value]) => values.get(id) !== value))
      write(new Map([...choices].filter(([id, value]) => values.get(id) === value)));
    report.current?.(new Map(values));
  }, [values]);
  const screen = useRef<HTMLDivElement>(null);
  useHoverLabels(screen);
  const [size, resize] = useState({ width: 0, height: 0 });
  const ids = useMemo(() => new Map(scene.map((s) => [s.id, s])), [scene]);
  const page = frames.find((s) => s.id === trail.at(-1)?.id) ?? frames[0];
  const index = frames.indexOf(page);
  const byId = useMemo(() => new Map(included.map((f) => [f.id, f])), [included]);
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
    if (id !== page?.id) set((history) => [...history.slice(-199), { id }]);
  }
  const compactSearch = frames.length > 8 && size.width < 376;
  function restart() {
    layer([]);
    write(new Map());
    set([{ id: initial && byId.has(initial) ? initial : frames[0].id }]);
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
  // The outgoing screen stays inert until this pointer transition ends.
  // No timeout can advance history or restore a stale screen.
  const [motion, move] = useState<{
    target: string;
    transition: PrototypeTransition;
    prior?: Visit;
    smart?: LayerCapture;
    scale: number;
    viewport: typeof size;
  }>();
  const currentScreen = active.at(-1)?.id ?? page?.id;
  const testing = controls && inspecting;
  const side = testing && size.width >= 760 ? 258 : 0;
  const bottom = testing && !side ? Math.min(250, Math.round(size.height * 0.36)) : 0;
  const top = picker || controls ? 50 : 0;
  function closePanel() {
    inspect(false);
    toggleRef.current?.focus({ preventScroll: true });
  }
  function fitScale(frame: Shape) {
    // At first mount the player has no measured size. Chromium on Linux can
    // cache zero-sized SVG glyphs if the first paint uses a near-zero scale.
    if (!size.width || !size.height) return 1;
    const viewport = playbackSize(frame);
    return Math.max(
      0.001,
      Math.min(
        (size.width - side - 48) / viewport.width,
        (size.height - top - bottom - 132) / viewport.height,
      ),
    );
  }
  useLayoutEffect(() => {
    if (!motion) return;
    const element = screen.current?.querySelector<HTMLElement>('[data-active-screen]');
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (
      motion.target !== currentScreen ||
      motion.viewport !== size ||
      preference.matches ||
      !element?.animate
    ) {
      move(undefined);
      return;
    }
    const { effect, duration, easing } = motion.transition;
    const timing = { duration, easing: easing === 'ease-out' ? 'cubic-bezier(0.25, 1, 0.5, 1)' : easing };
    const animations: Animation[] = [];
    const outgoing = screen.current?.querySelector<HTMLElement>('[data-leaving]');
    if (effect === 'smart' && motion.smart) {
      animations.push(...animateLayers(element, motion.smart, motion.scale, timing, outgoing));
    } else {
      const [enter, exit] = {
        smart: ['none', 'none'],
        'move-left': ['translateX(100%)', 'translateX(-100%)'],
        'move-right': ['translateX(-100%)', 'translateX(100%)'],
        'move-up': ['translateY(100%)', 'translateY(-100%)'],
        'move-down': ['translateY(-100%)', 'translateY(100%)'],
        zoom: ['scale(0.9)', 'none'],
        fade: ['none', 'none'],
      }[effect];
      const animation = element.animate(
        [
          { transform: enter, opacity: effect === 'fade' || effect === 'zoom' || effect === 'smart' ? 0 : 1 },
          { transform: 'none', opacity: 1 },
        ],
        timing,
      );
      const previous =
        outgoing && exit !== 'none'
          ? outgoing.animate([{ transform: 'none' }, { transform: exit }], { ...timing, fill: 'forwards' })
          : undefined;
      animations.push(animation);
      if (previous) animations.push(previous);
    }
    const finish = () => move((state) => (state === motion ? undefined : state));
    animations[0].onfinish = finish;
    preference.addEventListener('change', finish);
    return () => {
      preference.removeEventListener('change', finish);
      animations[0].onfinish = null;
      for (const effect of animations) effect.cancel();
    };
  }, [motion, currentScreen, size]);
  const prior =
    motion?.prior && currentScreen === motion.target && motion.prior.id !== page?.id
      ? byId.get(motion.prior.id)
      : undefined;
  const markerPrefix = useId();
  if (!page) return null;
  const viewport = playbackSize(page);
  const scale = fitScale(page);
  function renderFrame(frame: Shape, level: number, factor: number, leaving?: Visit) {
    const slide = frameScene(scene, frame);
    const slideIds = new Set(slide.map((s) => s.id));
    const enabledLayer = !leaving && level === depth;
    const fixed = (v: Shape) =>
      (frame.viewportWidth || frame.viewportHeight) &&
      (v.fixedOnScroll || ancestors(v, ids).some((a) => a.fixedOnScroll && a.id !== frame.id));
    const links = slide.flatMap((s) => {
      const from = s.kind === 'wire' ? s.from : s.branchOf;
      const to = s.kind === 'wire' ? s.to : s.id;
      if (!from || !to || !slideIds.has(from) || !slideIds.has(to)) return [];
      const a = ids.get(from)!,
        b = ids.get(to)!;
      return [{ s, a, b, pinnedA: !!fixed(a), pinnedB: !!fixed(b) }];
    });
    // Fixed items live on a separate surface. Reuse two sorted indexes
    // and translate only the queried rectangles when the viewport scrolls.
    const auto = links.some(({ s }) => autoRouting(s));
    const stationary = auto && slide.some(fixed);
    const blocks = auto ? obstacleIndex(slide, (s) => !fixed(s)) : undefined;
    const pinnedBlocks = stationary ? obstacleIndex(slide, (s) => !!fixed(s)) : undefined;
    const inlets = inletOffsets(
      links.filter(({ s }) => s.kind === 'wire').map(({ s }) => s),
      ids,
    );
    const ordered = paintOrder(slide).filter((s) => s.id !== frame.id && s.kind !== 'wire');
    function surface(pinned: boolean) {
      if (pinned && !frame.viewportWidth && !frame.viewportHeight) return null;
      const items = ordered.filter((s) => !!fixed(s) === pinned);
      if (!items.length && pinned) return null;
      const edges = links.filter((link) => (link.pinnedA && link.pinnedB) === pinned);
      const marker = markerPrefix + '-' + level + (pinned ? '-fixed' : '');
      return (
        <>
          {items.map((s) => {
            if (leaving && motion?.smart?.leaving.has(s.id)) return null;
            const result = prototypeAction(s, values);
            const label = prototypeLabel(
              s,
              values,
              s.displayVariable ? booleanLabels.get(s.displayVariable) : undefined,
            );
            const dest = result.to ? ids.get(result.to) : undefined;
            const parents = dest ? ancestors(dest, ids) : [];
            const target = dest ? (parents.at(-1) ?? dest) : undefined;
            const action = s.interaction;
            const overlay = action && isOverlay(action) ? action : undefined;
            const available =
              target && !dest?.hidden && !parents.some((f) => f.hidden) && (!scoped || byId.has(target.id));
            const complete =
              !s.condition ||
              [s.to, s.condition.otherwise].every((id) => {
                const frame = id && ids.get(id);
                return frame && !frame.hidden && !ancestors(frame, ids).some((f) => f.hidden);
              });
            const enabled =
              complete &&
              enabledLayer &&
              result.valid &&
              (!s.to && !action
                ? !!s.assignment
                : action?.action === 'back'
                  ? depth > 0 || trail.length > 1
                  : action?.action === 'close'
                    ? depth > 0
                    : available &&
                      (!overlay ||
                        (target.kind === 'frame' &&
                          target.id !== page.id &&
                          !active.some((l) => l.id === target.id) &&
                          (depth < 12 || overlay.action === 'swap'))));
            const activate = (pointer = false) => {
              if (!enabled) return;
              if (result.writes.length)
                write((old) => {
                  const next = new Map(old);
                  for (const { variable, value } of result.writes) next.set(variable, value);
                  return next;
                });
              if (action?.action === 'back') return back();
              if (action?.action === 'close') return dismiss();
              if (!target) return;
              if (
                !overlay &&
                dest &&
                target.id === frame.id &&
                (frame.viewportHeight || frame.viewportWidth) &&
                dest.id !== frame.id
              ) {
                const scroll = screen.current?.querySelector<HTMLElement>('[data-active-screen]');
                if (scroll)
                  scroll.scrollTo({
                    left: frame.viewportWidth ? (dest.x - frame.x) * factor : 0,
                    top: frame.viewportHeight ? (dest.y - frame.y) * factor : 0,
                  });
                return;
              }
              if (
                pointer &&
                target.kind === 'frame' &&
                target.id !== currentScreen &&
                action &&
                usesDestination(action) &&
                action.transition &&
                !window.matchMedia('(prefers-reduced-motion: reduce)').matches
              ) {
                const smartTarget =
                  action.transition.effect === 'smart' &&
                  !depth &&
                  !target.gradient &&
                  screen.current?.querySelector<HTMLElement>('[data-active-screen]');
                const pairs = smartTarget && matchPrototypeLayers(scene, frame.id, target.id, layerKeys);
                move({
                  smart:
                    smartTarget && pairs && pairs.length
                      ? captureLayers(smartTarget, pairs, factor)
                      : undefined,
                  scale: fitScale(target),
                  viewport: size,
                  target: target.id,
                  transition: action.transition,
                  prior: !overlay && !depth ? trail.at(-1) : undefined,
                });
              } else move(undefined);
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
                data-slide-item={s.id}
                aria-label={enabled && !label.text.trim() ? s.name || target?.text || 'Activate' : undefined}
                style={{
                  ...box(s),

                  left: s.x - frame.x,
                  top: s.y - frame.y,
                  cursor: enabled ? 'pointer' : 'default',
                }}
                onClick={(e) => activate(e.detail > 0)}
                onKeyDown={(e) => {
                  if (enabled && ['Enter', ' '].includes(e.key)) {
                    e.preventDefault();
                    activate();
                  }
                }}
              >
                {s.kind !== 'frame' && <Visual s={label} components={components} playing />}
              </div>
            );
          })}
          <svg
            aria-hidden="true"
            data-slide-wires=""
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
              <ArrowMarker id={marker} />
            </defs>
            {edges.map(({ s, a, b, pinnedA, pinnedB }) => (
              <PlaybackLink
                key={s.id}
                s={s}
                start={a}
                end={b}
                ids={ids}
                marker={marker}
                inlet={inlets.get(s.id)}
                blocks={pinned ? pinnedBlocks : blocks}
                otherBlocks={pinned ? blocks : pinnedBlocks}
                pinnedA={pinnedA}
                pinnedB={pinnedB}
              />
            ))}
          </svg>
        </>
      );
    }
    return (
      <Screen
        pinned={surface(true)}
        trackEdges={stationary || links.some((e) => e.pinnedA !== e.pinnedB)}
        key={frame.id}
        frame={frame}
        factor={factor}
        leaving={!!leaving}
        visit={leaving ?? (level ? active[level - 1] : trail[trail.length - 1])}
        positions={positions.current}
        enabled={enabledLayer}
        hints={hints}
      >
        {surface(false)}
      </Screen>
    );
  }
  return (
    <div
      className="pr-root pr-player"
      data-foldot-theme={theme}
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
        if (
          !e.nativeEvent.isComposing &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          e.key.toLowerCase() === 'g' &&
          !(e.target as HTMLElement).matches('input,textarea,select,[contenteditable]') &&
          frames.length > 1
        ) {
          e.preventDefault();
          find(true);
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          if (testing) closePanel();
          else if (depth) dismiss();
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
        if (['PageDown', 'PageUp', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
          const node = screen.current?.querySelector<HTMLElement>('.pr-scroll-screen[data-active-screen]');
          if (node) {
            e.preventDefault();
            const horizontal = e.shiftKey || node.scrollHeight <= node.clientHeight;
            const distance = e.key.startsWith('Page')
              ? (horizontal ? node.clientWidth : node.clientHeight) * 0.85
              : 48;
            const delta = e.key.endsWith('Up') ? -distance : distance;
            node.scrollBy(horizontal ? delta : 0, horizontal ? 0 : delta);
          }
          return;
        }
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
        data-flows={picker || controls ? true : undefined}
        data-inspectable={controls || undefined}
        style={testing ? { paddingRight: side, paddingBottom: 66 + bottom } : undefined}
        onClick={(e) => {
          if (e.target === e.currentTarget && depth && active[depth - 1].dismissOutside !== false) dismiss();
        }}
      >
        {picker}
        {controls && (
          <button
            type="button"
            ref={toggleRef}
            className="pr-test-toggle"
            aria-label="Test variables"
            aria-expanded={testing}
            title="Test variables"
            onClick={() => {
              move(undefined);
              inspect(!inspecting);
            }}
          >
            <SlidersHorizontal trigger="auto" size={16} /> <span>Test variables</span>
          </button>
        )}
        {testing && (
          <section
            aria-label="Test variables"
            className="pr-test-values"
            style={
              side
                ? { right: 12, top: 58, width: side - 20, maxHeight: size.height - 140 }
                : { left: 12, right: 12, bottom: 72, height: bottom }
            }
          >
            <div className="pr-test-heading">
              <strong>Test values</strong>
              <button type="button" onClick={() => write(new Map())}>
                Reset values
              </button>
              <button type="button" aria-label="Close test values" onClick={closePanel}>
                <X trigger="auto" size={15} />
              </button>
            </div>
            <small>Only this run changes.</small>
            <div className="pr-test-fields">
              {variables!.map((v) => (
                <ValueField
                  key={v.id}
                  label={v.name}
                  value={values.get(v.id)!}
                  labels={v.labels}
                  commit={(value) => write((old) => new Map(old).set(v.id, value))}
                />
              ))}
            </div>
          </section>
        )}
        <div className="pr-prototype-stage">
          {prior && renderFrame(prior, -1, fitScale(prior), motion?.prior)}
          {renderFrame(page, 0, scale)}
          {active.map((entry, i) => {
            const frame = byId.get(entry.id)!;
            const windowSize = playbackSize(frame);
            const factor =
              scale *
              Math.min(
                1,
                (0.9 * viewport.width) / windowSize.width,
                (0.9 * viewport.height) / windowSize.height,
              );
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
        {finding && (
          <ScreenFinder
            frames={frames}
            scene={scene}
            index={index}
            choose={(i) => jump(frames[i].id)}
            restart={compactSearch ? restart : undefined}
            close={() => find(false)}
          />
        )}
        <div
          className="pr-bar"
          role="toolbar"
          aria-label="Playback"
          data-long-flow={frames.length > 8 || undefined}
        >
          <Btn label="Back" disabled={!depth && trail.length < 2} run={back}>
            <Undo2 trigger="auto" />
          </Btn>
          {!compactSearch && (
            <Btn label="Restart prototype" run={restart}>
              <RotateCcw trigger="auto" />
            </Btn>
          )}
          <Btn label="Previous" run={() => step(-1)}>
            <ArrowLeft trigger="auto" />
          </Btn>
          {frames.length > 8 ? (
            <button
              type="button"
              className="pr-screen-search"
              aria-label="Go to screen"
              title="Go to screen · G"
              onClick={() => find(true)}
            >
              <Search trigger="auto" aria-hidden="true" />
              <span aria-live="polite">
                {index + 1} / {frames.length}
              </span>
            </button>
          ) : (
            <span aria-live="polite">
              {depth ? byId.get(active[depth - 1].id)?.text || 'Overlay' : page.text} · {index + 1} /{' '}
              {frames.length}
            </span>
          )}
          <Btn label="Next" run={() => step(1)}>
            <ArrowRight trigger="auto" />
          </Btn>
          <Btn label="Show hotspots" active={hints} run={() => toggle(!hints)}>
            <MousePointerClick trigger="auto" />
          </Btn>
          <Btn label="Exit presentation" run={() => onClose()}>
            <X trigger="auto" />
          </Btn>
        </div>
      </div>
    </div>
  );
}

function PlaybackLink({
  s,
  start,
  end,
  marker,
  inlet,
  blocks,
  otherBlocks,
  ids,
  pinnedA,
  pinnedB,
}: {
  s: Shape;
  start: Shape;
  end: Shape;
  marker: string;
  inlet?: Ports;
  blocks?: Obstacles;
  otherBlocks?: Obstacles;
  ids: Map<string, Shape>;
  pinnedA: boolean;
  pinnedB: boolean;
}) {
  const offset = useContext(ScrollOffset);
  const shift = (v: Shape) => ({ ...v, x: v.x + offset.x, y: v.y + offset.y });
  const a = pinnedA && !pinnedB ? shift(start) : start;
  const b = pinnedB && !pinnedA ? shift(end) : end;
  const wire = s.kind === 'wire';
  const obstacles: Obstacles | undefined =
    blocks && otherBlocks
      ? (area) => {
          const sign = pinnedA && pinnedB ? -1 : 1;
          const x = sign * offset.x,
            y = sign * offset.y;
          const moved = otherBlocks({
            left: area.left - x,
            right: area.right - x,
            top: area.top - y,
            bottom: area.bottom - y,
          });
          return [
            ...blocks(area),
            ...moved.map((b) => ({
              ...b,
              left: b.left + x,
              right: b.right + x,
              top: b.top + y,
              bottom: b.bottom + y,
            })),
          ];
        }
      : blocks;
  const path = wirePath(s, a, b, ids, inlet, obstacles);
  const { mx, my, d } = path;
  return (
    <g>
      {wire ? (
        <DiagramLine wire={s} path={path} marker={marker} />
      ) : (
        <path
          d={d}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          stroke="#54988e"
          strokeWidth="2"
        />
      )}
      {wire && s.text && (
        <text
          x={mx}
          y={my}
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
}
