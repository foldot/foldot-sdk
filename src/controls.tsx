import { createContext, useContext, useState } from 'react';
export const ActionMenu = createContext(false);
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import {
  MoreHorizontal,
  Check,
  ChevronDown,
  Contrast,
  Copy,
  Grid3x3 as Grid3X3,
  Grip,
  Map as MapIcon,
  Expand,
  Scan,
  Magnet,
  MoveHorizontal,
  Ruler,
  AlignHorizontalSpaceBetween as BetweenVerticalEnd,
  ZoomIn,
  X,
} from 'kubai-icons-react/line';
import type { Shape } from './model';
import type { WorkspaceColor } from './theme';
import { canvasToolbarObstacles, canvasToolbarPosition, noteColors } from './paper';
import { canvasOverviewBounds } from './viewport';
export function Btn({
  label,
  flyout,
  description,
  run,
  active,
  disabled,
  children,
}: {
  label: string;
  flyout?: string;
  description?: string;
  run: () => void;
  active?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={active ? 'pr-active' : ''}
      title={label}
      data-flyout={flyout}
      aria-label={description ? label + ' · ' + description : label}
      aria-pressed={active}
      disabled={disabled}
      onClick={run}
    >
      {children}
    </button>
  );
}
export function shortcutLabel(
  hint: string,
  mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform),
) {
  const parts = hint.split(' ');
  if (!mac) return parts.join('+');
  return parts
    .map((key) => (({ Ctrl: '⌘', Shift: '⇧', Alt: '⌥', Delete: '⌫' }) as Record<string, string>)[key] ?? key)
    .join('');
}
// Keep the textarea focused until click. A touch scroll or canceled press
// must leave its text and composition in progress.
export function ContinueButton({
  label,
  hint,
  run,
  children,
}: {
  label: string;
  hint: 'Ctrl Enter' | 'Ctrl Shift Enter' | 'Ctrl Alt Enter';
  run: () => void;
  children: ReactNode;
}) {
  const chord = hint.split(' ').slice(1).join('+');
  return (
    <button
      type="button"
      aria-label={label}
      title={label + ' · ' + shortcutLabel(hint)}
      aria-keyshortcuts={'Control+' + chord + ' Meta+' + chord}
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
    >
      {children}
    </button>
  );
}
export function Action({
  children,
  run,
  hint,
  checked,
  disabled,
}: {
  children: ReactNode;
  run: () => void;
  hint?: string;
  checked?: boolean;
  disabled?: boolean;
}) {
  const menu = useContext(ActionMenu);
  return (
    <button
      type="button"
      className="pr-action"
      role={menu ? (checked === undefined ? 'menuitem' : 'menuitemcheckbox') : undefined}
      disabled={disabled}
      aria-pressed={menu ? undefined : checked}
      aria-checked={menu ? checked : undefined}
      onClick={run}
    >
      {children}
      {hint && <kbd aria-hidden="true">{shortcutLabel(hint)}</kbd>}
      {checked !== undefined && <span className="pr-check">{checked && <Check trigger="parent" />}</span>}
    </button>
  );
}
export function Swatches({
  value,
  choose,
  stack,
}: {
  value?: string;
  choose: (color: string) => void;
  stack?: () => void;
}) {
  return (
    <>
      <div className="pr-swatches">
        {noteColors.map((c) => (
          <button
            type="button"
            key={c}
            title={c}
            aria-label={'Color ' + c}
            aria-pressed={value === c}
            style={{ backgroundColor: c }}
            onClick={() => choose(c)}
          />
        ))}
      </div>
      {stack && (
        <button type="button" className="pr-stack-choice" onClick={stack}>
          <Copy trigger="auto" />
          Stack
        </button>
      )}
    </>
  );
}
type Camera = { scrollX: number; scrollY: number; zoom: { value: number } };
export function SelectionBar({
  items,
  primary,
  cam,
  size,
  children,
  column,
  keepRow,
}: {
  items: Shape[];
  primary?: ReactNode;
  cam: Camera;
  size: { width: number; height: number };
  children: ReactNode;
  column?: boolean;
  keepRow?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [expanded, expand] = useState(false);
  const more = useRef<HTMLButtonElement>(null);
  const dock = !!primary && size.width <= 680;
  useLayoutEffect(() => {
    const bar = ref.current!,
      root = bar.parentElement!;
    const position = () => {
      const item = items.length === 1 ? items[0] : { ...canvasOverviewBounds(items), angle: 0 };
      bar.style.removeProperty('max-width');
      bar.removeAttribute('data-column');
      bar.removeAttribute('aria-orientation');
      if (root.closest('.pr-root')?.hasAttribute('data-writing')) {
        bar.style.removeProperty('left');
        bar.style.removeProperty('top');
        return;
      }
      const obstacles = canvasToolbarObstacles(root);
      // A floating toolbar can intercept the second tap of a double-tap on a small board.
      if (dock) {
        bar.style.removeProperty('top');
        bar.style.removeProperty('left');
        return;
      }
      const pos = canvasToolbarPosition(
        item,
        { ...cam, width: root.clientWidth || size.width, height: root.clientHeight || size.height },
        { width: bar.offsetWidth, height: bar.offsetHeight },
        obstacles,
        root.ownerDocument.defaultView?.matchMedia('(any-pointer:coarse), (pointer:coarse)').matches,
        keepRow,
      );
      // A column can fill the phone vertically. Keep its middle card accessible.
      if (column && size.width <= 680 && items.length > 1) {
        const z = cam.zoom.value;
        const x = (item.x + cam.scrollX) * z;
        const y = (item.y + cam.scrollY) * z;
        const end = y + item.height * z;
        const covers =
          !pos ||
          (pos.top < end &&
            pos.top + bar.offsetHeight > y &&
            pos.left < x + item.width * z &&
            pos.left + (pos.maxWidth ?? bar.offsetWidth) > x);
        if (covers && x >= 84) {
          const inset = 12;
          const rail = obstacles.filter((b) => b.left < 72);
          const center = (y + end) / 2;
          const start = Math.max(
            inset,
            ...rail.filter((b) => b.top + b.height <= center).map((b) => b.top + b.height + 8),
          );
          const bottom = Math.min(
            size.height - inset,
            ...rail.filter((b) => b.top >= center).map((b) => b.top - 8),
          );
          if (bottom - start >= 152 && !rail.some((b) => b.top < center && b.top + b.height > center)) {
            bar.dataset.column = 'true';
            bar.setAttribute('aria-orientation', 'vertical');
            bar.style.setProperty('--pr-column-height', Math.min(292, bottom - start) + 'px');
            bar.style.left = inset + 'px';
            bar.style.top =
              Math.max(start, Math.min(bottom - bar.offsetHeight, center - bar.offsetHeight / 2)) + 'px';
            return;
          }
        }
      }
      if (pos?.maxWidth) bar.style.maxWidth = pos.maxWidth + 'px';
      const { left, top } = pos ?? { left: Math.max(8, (size.width - bar.offsetWidth) / 2), top: 64 };
      bar.style.left = left + 'px';
      bar.style.top = top + 'px';
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(bar);
    return () => observer.disconnect();
  });
  return (
    <div
      ref={ref}
      className="pr-bar pr-options"
      role="toolbar"
      aria-label="Selection"
      data-note-dock={dock ? '' : undefined}
      data-expanded-tools={primary && expanded ? '' : undefined}
      onKeyDown={(e) => {
        if (primary && expanded && e.key === 'Escape' && !e.nativeEvent.isComposing) {
          e.preventDefault();
          e.stopPropagation();
          expand(false);
          more.current?.focus({ preventScroll: true });
        }
      }}
    >
      {primary && !expanded ? primary : children}
      {primary && (
        <button
          ref={more}
          type="button"
          title={expanded ? 'Fewer tools' : 'More selection tools'}
          aria-label={expanded ? 'Fewer tools' : 'More selection tools'}
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          {expanded ? <X trigger="auto" /> : <MoreHorizontal trigger="auto" />}
        </button>
      )}
    </div>
  );
}
export type Grid = 'plain' | 'grid' | 'dots';
export function WorkspacePicker({
  workspace,
  changeWorkspace,
}: {
  workspace?: WorkspaceColor;
  changeWorkspace?: (mode: WorkspaceColor) => void;
}) {
  return (
    <label
      className="pr-workspace-color"
      title={workspace ? 'Only affects your view · Alt Shift W' : 'The board has a saved background color'}
    >
      <Contrast trigger="auto" className="pr-workspace-icon" aria-hidden="true" />
      <span>Workspace color</span>
      <select
        aria-label="Workspace color"
        disabled={!changeWorkspace}
        value={workspace ?? 'paper'}
        onChange={(e) => changeWorkspace?.(e.target.value as WorkspaceColor)}
      >
        {workspace ? (
          <>
            <option value="auto">Auto</option>
            <option value="theme">Match UI</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </>
        ) : (
          <option value="paper">Board</option>
        )}
      </select>
    </label>
  );
}
export function NavigationMenu({
  close,
  rulers,
  toggleRulers,
  layoutVisible,
  toggleLayout,
  openGuides,
  workspace,
  changeWorkspace,
  grid,
  changeGrid,
  snap,
  changeSnap,
  dimensions,
  showSize,
  overview,
  toggleMap,
  zoom,
  currentZoom,
  fitSelection,
  fit,
  fullscreen,
  hideInterface,
}: {
  rulers: boolean;
  layoutVisible: boolean;
  toggleLayout: () => void;
  toggleRulers: () => void;
  openGuides: () => void;
  workspace?: WorkspaceColor;
  changeWorkspace?: (mode: WorkspaceColor) => void;
  grid: Grid;
  changeGrid: (g: Grid) => void;
  snap: 'off' | 'objects' | 'grid';
  changeSnap: (s: 'off' | 'objects' | 'grid') => void;
  dimensions: boolean;
  showSize: () => void;
  overview: boolean;
  toggleMap: () => void;
  zoom: (v: number) => void;
  currentZoom: number;
  fitSelection?: () => void;
  fit: () => void;
  fullscreen: () => void;
  hideInterface: () => void;
  close: () => void;
}) {
  return (
    <div className="pr-pop pr-navigation">
      <header>
        <b>View</b>
        <Btn label="Close view settings" run={close}><X trigger="auto" /></Btn>
      </header>
      <Action run={fullscreen}>
        <Expand trigger="auto" />
        Toggle full screen
      </Action>
      <Action run={hideInterface} hint={'Ctrl \\'}>
        <Scan trigger="auto" /> Hide interface
      </Action>
      <Action run={toggleMap} hint="M">
        <MapIcon trigger="auto" />
        {overview ? 'Hide minimap' : 'Show minimap'}
      </Action>
      <WorkspacePicker workspace={workspace} changeWorkspace={changeWorkspace} />
      <details>
        <summary>
          <Grid3X3 trigger="auto" /> Grid <ChevronDown trigger="parent" />
        </summary>
        {(['plain', 'grid', 'dots'] as const).map((g, i) => (
          <Action key={g} checked={grid === g} run={() => changeGrid(g)}>
            <Grip trigger="auto" />
            {['None', 'Line grid', 'Dot grid'][i]}
          </Action>
        ))}
        <Action checked={snap === 'grid'} run={() => changeSnap(snap === 'grid' ? 'objects' : 'grid')}>
          <Magnet trigger="auto" />
          Snap to grid
        </Action>
      </details>
      <Action run={toggleLayout} checked={layoutVisible} hint={"Shift '"}>
        <Grid3X3 trigger="auto" />
        Layout grids
      </Action>
      <Action run={toggleRulers} checked={rulers} hint="Shift R">
        <Ruler trigger="auto" />
        Rulers
      </Action>
      <Action run={openGuides} hint="Shift ;">
        <BetweenVerticalEnd trigger="auto" />
        Manage guides
      </Action>
      <Action run={showSize} checked={dimensions}>
        <MoveHorizontal trigger="auto" />
        Object dimensions
      </Action>
      <hr />
      <form
        className="pr-exact-zoom"
        onSubmit={(e) => {
          e.preventDefault();
          const input = e.currentTarget.elements.namedItem('percentage') as HTMLInputElement;
          if (input.validity.valid) zoom(input.valueAsNumber / 100);
        }}
      >
        <label>
          Zoom{' '}
          <input
            name="percentage"
            type="number"
            inputMode="decimal"
            aria-label="Zoom percentage"
            min={1}
            max={3000}
            step="any"
            required
            key={currentZoom}
            defaultValue={Number((currentZoom * 100).toFixed(2))}
            onFocus={(e) => e.currentTarget.select()}
          />
          %
        </label>
        <button type="submit">Apply</button>
      </form>
      <Action run={fit} hint="Shift 1">
        <Scan trigger="auto" />
        Fit to screen
      </Action>
      <Action run={() => fitSelection?.()} disabled={!fitSelection} hint="Shift 2">
        <Scan trigger="auto" /> Zoom to selection
      </Action>
      {[50, 70, 100, 400, 1200, 2000].map((n) => (
        <Action key={n} run={() => zoom(n / 100)} hint={n === 100 ? 'Ctrl 0' : n === 2000 ? 'Alt 3' : ''}>
          <ZoomIn trigger="auto" />
          {n}%
        </Action>
      ))}
    </div>
  );
}
export function Overview({
  items,
  cam,
  size,
  focus,
  close,
}: {
  items: Shape[];
  cam: Camera;
  size: { width: number; height: number };
  focus: (x: number, y: number) => void;
  close: () => void;
}) {
  const view = {
    x: -cam.scrollX,
    y: -cam.scrollY,
    width: size.width / cam.zoom.value,
    height: size.height / cam.zoom.value,
  };
  const b = canvasOverviewBounds([...items, view]);
  const sc = Math.min(192 / b.width, 112 / b.height);
  const left = b.x + b.width / 2 - 104 / sc,
    top = b.y + b.height / 2 - 64 / sc;
  return (
    <div className="pr-pop pr-map">
      <button aria-label="Close minimap" onClick={close}>
        <X trigger="auto" />
      </button>
      <svg
        role="img"
        aria-label="Board minimap"
        viewBox="0 0 208 128"
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          focus(left + (e.clientX - r.left) / sc, top + (e.clientY - r.top) / sc);
        }}
      >
        {items.map((s) => (
          <rect
            key={s.id}
            x={(s.x - left) * sc}
            y={(s.y - top) * sc}
            width={Math.max(1, s.width * sc)}
            height={Math.max(1, s.height * sc)}
            stroke="#b3bac5"
            strokeWidth=".5"
            fill={s.kind === 'text' ? s.ink : s.fill}
          />
        ))}
        <rect
          x={(view.x - left) * sc}
          y={(view.y - top) * sc}
          width={view.width * sc}
          height={view.height * sc}
          fill="#00867816"
          stroke="#148579"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
}
