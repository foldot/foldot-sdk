import { SelectionPosition } from './selection-position-controls';
import { SelectionSize } from './selection-size';
import { flushSync } from 'react-dom';
import { SelectionPalette, type PreviewColors } from './selection-palette';
import { VariablePanel } from './variable-panel';
import { matchPrototypeLayers } from './smart-animate';
import { VariantPanel } from './variant-panel';
import { variantCaption } from './variants';
import { publishGroup, canGroupComponents } from './component-groups';
import { TextStyles, TextStylePicker } from './text-styles';
import { shapeLabelLayout } from './label-layout';
import { supportsTextStyle, isDiagramKind } from './contract';
import { Colors, ColorModes } from './colors';
import { constraints, type Constraint } from './contract';
import {
  ancestors,
  firstSheet,
  overlayPositions,
  usesDestination,
  isOverlay,
  transitionEffects,
  type PrototypeTransition,
  type Interaction,
  type Overlay,
} from './contract';
import { instantiate, componentLibrary, swapInstance } from './library';
import { canPaint, paintCSS } from './paint';
import { WidgetBoundary } from './widgets';
import { gridOrder } from './grid-order';
import type { AlignmentOptions } from './alignment';
import { alignSelection, clusterNotes, gridSelection, selectionSpacing } from './align';
import { isPolygon } from './geometry';
import { projectScene } from './projection';
import { frameLayout, frameInsets } from './frame-layout';
import { type Board, type Shape } from './model';
import { useState, type ReactNode } from 'react';
import { X, Copy, Unlink, RotateCcw, Link2, ArrowUpRight } from 'kubai-icons-react/line';
import {
  appearanceLabels,
  appearanceOverrides,
  appearanceResetLabel,
  designLayers,
  screenOverrides,
  editScreenAppearance,
  editScreenLayout,
  layoutOverrides,
} from './screen-design';
import { appearanceValue, designValue } from './screen-styles';

export type Extension = {
  picture?: (item: Shape) => Shape[];
  label: string;
  create: (x: number, y: number) => Shape;
  draw?: {
    label: string;
    resize?: (
      initial: Readonly<Shape>,
      start: Readonly<{ x: number; y: number }>,
      end: Readonly<{ x: number; y: number }>,
    ) => Partial<Shape>;
  };
  inspector?: (s: Shape, update: (patch: Partial<Shape>) => void) => ReactNode;
};
export type EditorContext = {
  board: Board;
  selection: readonly Shape[];
  select: (ids: string[]) => void;
  page: string;
  center: { x: number; y: number };
  insert: (items: Shape[]) => void;
  fit: () => void;
};
export type Command = {
  paletteOnly?: boolean;
  contextMenu?: boolean;
  id: string;
  label: string;
  enabled?: (ctx: EditorContext) => boolean;
  run: (ctx: EditorContext) => void;
};
function CustomPanel({
  render,
  item,
  update,
}: {
  render: NonNullable<Extension['inspector']>;
  item: Shape;
  update: (p: Partial<Shape>) => void;
}) {
  return <>{render(item, update)}</>;
}
export function Inspector({
  layoutGrids,
  matchSize,
  canPosition,
  moveToFrame,
  align,
  openAlignment,
  ctx,
  previewColors,
  onPaletteOpen,
  reveal,
  showCluster,
  createPrototype,
  openDesign,
  previewFlow,
  reviewLabel,
  sourceLabel,
  reviewLayers,
  compareStyles,
  reviewStory,
  selectSources,
  linkCopy,
  revealVariant,
  displayed,
  close,
  extensions,
}: {
  ctx: EditorContext;
  align?: (options: AlignmentOptions) => void;
  openAlignment?: () => void;
  matchSize?: () => void;
  canPosition?: boolean;
  moveToFrame?: () => void;
  layoutGrids?: () => void;
  previewColors: PreviewColors;
  onPaletteOpen: (open: boolean) => void;
  showCluster: () => void;
  createPrototype?: () => void;
  openDesign?: () => void;
  previewFlow?: () => void;
  reviewLabel: string;
  sourceLabel: string;
  reviewLayers?: () => void;
  compareStyles?: () => void;
  reviewStory?: () => void;
  selectSources: () => void;
  linkCopy: (id: string) => void;
  revealVariant: (id: string) => boolean;
  displayed?: Shape;
  reveal: (id: string) => boolean;
  close: () => void;
  extensions?: Record<string, Extension>;
}) {
  const { board, selection, insert } = ctx;
  const selectionKey = JSON.stringify(selection.map((item) => item.id));
  const s = selection[0];
  if (!s) return null;
  const update = (patch: Partial<Shape>) => board.update(s.id, patch);
  const fitted = s.fitText && shapeLabelLayout(displayed ?? s);
  const numeric = (
    key:
      | 'x'
      | 'y'
      | 'size'
      | 'lineHeight'
      | 'letterSpacing'
      | 'angle'
      | 'weight'
      | 'gap'
      | 'rowGap'
      | 'viewportWidth'
      | 'viewportHeight'
      | 'padding'
      | 'radius'
      | 'opacity',
    label: string,
    min = -999999,
    max = 999999,
  ) => {
    const v =
      key === 'rowGap'
        ? (s.rowGap ?? s.gap ?? 12)
        : key === 'lineHeight'
          ? (s.lineHeight ?? (s.kind === 'note' ? 1.4 : 1.25)) * 100
          : key === 'letterSpacing'
            ? (s.letterSpacing ?? (s.kind === 'text' ? -0.025 : -0.02)) * 100
            : key === 'angle'
              ? (s.angle * 180) / Math.PI
              : key === 'opacity'
                ? (s.opacity ?? 1) * 100
                : (s[key] ??
                  (key === 'weight'
                    ? s.kind === 'path'
                      ? 3
                      : 2
                    : key === 'gap'
                      ? 12
                      : key === 'padding'
                        ? 16
                        : 0));
    const val = Math.round(v * 100) / 100;
    return (
      <label>
        {label}
        <input
          type="number"
          key={s.id + key + val}
          aria-label={label}
          step={key === 'letterSpacing' || key === 'lineHeight' ? 0.1 : undefined}
          min={min}
          max={max}
          defaultValue={val}
          onKeyDown={(e) => {
            if (e.key === 'Escape') e.currentTarget.value = String(val);
            if (['Escape', 'Enter'].includes(e.key)) e.currentTarget.blur();
          }}
          onBlur={(e) => {
            const n = e.target.valueAsNumber;
            if (!Number.isFinite(n) || n < min || n > max) {
              e.target.value = String(val);
              return;
            }
            if (n !== val)
              update({
                ...(key === 'weight' && ['rect', 'ellipse', 'compound'].includes(s.kind)
                  ? { stroke: s.stroke ?? s.ink }
                  : {}),
                [key]:
                  key === 'angle'
                    ? (n * Math.PI) / 180
                    : ['opacity', 'lineHeight', 'letterSpacing'].includes(key)
                      ? n / 100
                      : n,
              });
          }}
        />
      </label>
    );
  };
  const data = board.get();
  const index = new Map(data.shapes.map((v) => [v.id, v]));
  const locked = selection.some((v) => v.locked || ancestors(v, index).some((f) => f.locked));
  const parent = s.parent ? index.get(s.parent) : undefined;
  const inLayout =
    !!parent?.layout &&
    parent.layout !== 'free' &&
    !['line', 'arrow', 'path', 'wire', 'comment'].includes(s.kind);
  const canHug = s.kind === 'frame' && !!s.layout && s.layout !== 'free';
  const free = (!parent?.layout || parent.layout === 'free') && selection.every((v) => v.parent === s.parent);
  const grid = free && !locked ? gridOrder(selection) : undefined;
  const frame = ancestors(s, index).at(-1) ?? s;
  const design = frame.instanceOf && frame.kind === 'frame' ? index.get(frame.instanceOf) : undefined;
  const layers = design && selection.length === 1 ? designLayers(board.get().shapes, frame) : [];
  const linked = layers.some((layer) => layer.id === s.id);
  const layoutChanges = layers.filter((layer) => layoutOverrides(layer).length);
  const fields = layoutOverrides(s);
  const fieldLabel = { x: 'X', y: 'Y', width: 'Width', height: 'Height', angle: 'Rotation' };
  const localChanges = layers.filter((layer) =>
    layer.overrides?.some((k) => !screenOverrides(layer).includes(k)),
  ).length;
  const protectedLayer = layers.some((s) =>
    [s, ...ancestors(s, index)].some((item) => item.hidden || item.locked),
  );
  const screens =
    selection.length === 1 && !design && frame.kind === 'frame'
      ? board
          .get()
          .shapes.filter(
            (item) => item.kind === 'frame' && !item.hidden && !item.parent && item.instanceOf === frame.id,
          )
      : [];
  const resetFields = (item: Shape) => {
    const parent = ancestors(item, index).at(-1) ?? item;
    if (parent.kind !== 'frame' || !parent.instanceOf || !item.instanceOf) return [];
    const original = index.get(item.instanceOf);
    return original && (ancestors(original, index).at(-1) ?? original).id === parent.instanceOf
      ? screenOverrides(item)
      : [];
  };
  const source = s.instanceOf ? index.get(s.instanceOf) : undefined;
  const appearance =
    linked && !s.hidden && !ancestors(s, index).some((a) => a.hidden) ? appearanceOverrides(s) : [];
  const alternatives = s.instanceOf
    ? componentLibrary(board).filter(
        (item) =>
          item.kind === s.kind &&
          item.id !== s.instanceOf &&
          (s.kind !== 'embed' || s.component === item.component),
      )
    : [];
  const custom =
    s.component && extensions && Object.hasOwn(extensions, s.component) ? extensions[s.component] : undefined;
  return (
    <div className="pr-pop pr-inspector" aria-label="Properties">
      <header>
        <b>{selection.length > 1 ? selection.length + ' selected' : s.instanceOf ? 'Instance' : s.kind}</b>
        <button aria-label="Close properties" onClick={close}>
          <X trigger="auto" />
        </button>
      </header>
      {(matchSize || selection.length === 1) && !locked && (
        <SelectionSize
          key={'size-' + selectionKey}
          board={board}
          selection={selection}
          inLayout={!!parent?.layout && parent.layout !== 'free'}
        />
      )}
      {canPosition && !locked && (
        <SelectionPosition
          key={'position-' + selectionKey}
          board={board}
          selection={selection}
        />
      )}
      {moveToFrame && (
        <button data-frame-move="" type="button" title="Move to frame · Alt M" onClick={moveToFrame}>
          Move to frame
        </button>
      )}
      {previewFlow && (
        <div className="pr-story-actions">
          <button title="Prototype from flow · Alt Shift P" onClick={previewFlow}>
            Prototype from flow
          </button>
        </div>
      )}
      {selection.length === 1 && openDesign && (
        <div className="pr-story-actions">
          <button onClick={openDesign} title="Use frame design · Shift H">
            Use frame design
          </button>
        </div>
      )}
      {linked && design && (
        <div className="pr-linked-design">
          <strong>
            <Link2 trigger="auto" size={16} /> Linked appearance
          </strong>
          <small>
            {design.text || 'Untitled frame'} · {layers.length} {layers.length === 1 ? 'layer' : 'layers'}
          </small>
          <button onClick={() => revealVariant(s.instanceOf!)} disabled={design.hidden || source?.hidden}>
            Go to design <ArrowUpRight trigger="auto" />
          </button>
          {appearance.length > 0 && source && !locked && (
            <div className="pr-appearance-fields" role="group" aria-label="Local appearance changes">
              <small>Local styles → Design</small>
              {appearance.map((field, i) => {
                const values =
                  appearanceValue(field, s[field]) +
                  ' → ' +
                  appearanceValue(field, designValue(data, index, s, source, field));
                return (
                  <button
                    key={field}
                    title={appearanceResetLabel(field) + ' · ' + values}
                    onClick={(event) => {
                      if (board.get() !== data) return;
                      const panel = event.currentTarget.closest('.pr-linked-design');
                      flushSync(() => editScreenAppearance(board, frame.id, 'reset', { layer: s.id, field }));
                      const buttons = panel?.querySelectorAll<HTMLButtonElement>(
                        '.pr-appearance-fields button',
                      );
                      (buttons?.[i] ?? buttons?.[i - 1] ?? panel?.querySelector('button'))?.focus();
                    }}
                  >
                    <span>
                      {appearanceLabels[field]} <small>{values}</small>
                    </span>
                    <RotateCcw trigger="auto" title="Reset to design" />
                  </button>
                );
              })}
            </div>
          )}
          {s === frame && !locked && (
            <>
              <label className="pr-follow-layout">
                <input
                  type="checkbox"
                  checked={!!frame.layoutLink}
                  disabled={protectedLayer}
                  onChange={(e) => editScreenLayout(board, frame.id, e.target.checked ? 'link' : 'freeze')}
                />
                Follow layout
              </label>
              <small>
                {frame.layoutLink
                  ? 'Local edits stay in place. Turn off to freeze this layout.'
                  : 'Follow new size and position edits. Existing differences stay local.'}
              </small>
              {frame.layoutLink && !!layoutChanges.length && (
                <button disabled={protectedLayer} onClick={() => editScreenLayout(board, frame.id, 'reset')}>
                  <RotateCcw trigger="auto" /> Reset layout ({layoutChanges.length})
                </button>
              )}
            </>
          )}
          {s.layoutLink && fields.length > 0 && !locked && (
            <div className="pr-layout-overrides" role="group" aria-label="Local layout changes">
              <small>Reset local layout</small>
              <div>
                {fields.map((field) => (
                  <button
                    key={field}
                    disabled={protectedLayer}
                    aria-label={'Reset ' + fieldLabel[field] + ' to design'}
                    onClick={() => editScreenLayout(board, frame.id, 'reset', { layer: s.id, field })}
                  >
                    <RotateCcw trigger="auto" />
                    {fieldLabel[field]}
                  </button>
                ))}
              </div>
            </div>
          )}
          {s === frame && !locked && (
            <>
              <button
                disabled={!localChanges || protectedLayer}
                onClick={() => editScreenAppearance(board, frame.id, 'reset')}
              >
                <RotateCcw trigger="auto" /> Reset appearance{localChanges ? ' (' + localChanges + ')' : ''}
              </button>
              <button
                disabled={protectedLayer}
                onClick={() => editScreenAppearance(board, frame.id, 'detach')}
              >
                <Unlink trigger="auto" /> Detach design
              </button>
              <small>
                {protectedLayer
                  ? 'Show and unlock all linked layers to reset or detach.'
                  : 'Reset appearance keeps the layout. Detaching stops both links.'}
              </small>
            </>
          )}
        </div>
      )}
      {!!screens.length && (
        <div className="pr-linked-design">
          <strong>
            <Link2 trigger="auto" size={16} />{' '}
            {screens.length === 1 ? '1 linked screen' : screens.length + ' linked screens'}
          </strong>
          <select
            aria-label="Go to linked screen"
            value=""
            onChange={(e) => {
              if (e.target.value) revealVariant(e.target.value);
            }}
          >
            <option value="">Go to linked screen…</option>
            {screens.map((item, i) => (
              <option key={item.id} value={item.id}>
                {(board.get().pages ?? [firstSheet]).find((p) => p.id === (item.page ?? firstSheet.id))?.name}{' '}
                / {item.text || 'Screen'} · {i + 1}
              </option>
            ))}
          </select>
        </div>
      )}
      {compareStyles && (
        <div className="pr-story-actions">
          <button title="Compare screen styles · Ctrl Alt L" onClick={compareStyles}>
            Compare screen styles
          </button>
        </div>
      )}
      {reviewLayers && (
        <div className="pr-story-actions">
          <button title="Review design layers · Alt Shift L" onClick={reviewLayers}>
            Review design layers
          </button>
        </div>
      )}
      {reviewStory && (
        <div className="pr-story-actions">
          <button onClick={reviewStory} title={reviewLabel + ' · Shift F'}>
            {reviewLabel}
          </button>
          <button onClick={selectSources}>{sourceLabel}</button>
        </div>
      )}
      {layoutGrids && (
        <div className="pr-story-actions">
          <button title="Layout grids · Alt G" onClick={layoutGrids}>
            Layout grids
          </button>
        </div>
      )}
      {!locked && selection.every((v) => v.kind === 'frame') && (
        <ColorModes
          board={board}
          selection={selection}
          key={JSON.stringify(selection.map((v) => [v.id, v.colorMode]))}
        />
      )}
      {!locked && (selection.length > 1 || s.kind === 'frame') && (
        <SelectionPalette
          key={'palette-' + selectionKey}
          ctx={ctx}
          preview={previewColors}
          onOpen={onPaletteOpen}
        />
      )}
      {!locked && (
        <VariantPanel
          reveal={revealVariant}
          board={board}
          selection={selection}
          index={index}
          key={JSON.stringify(selection.map((v) => [v.id, v.variantSet, v.instanceOf]))}
        />
      )}
      {locked ? (
        <p>Unlock to edit</p>
      ) : selection.length > 1 ? (
        <>
          {!!board.get().textStyles?.length && selection.every(supportsTextStyle) && (
            <>
              <b>Text styles</b>
              <TextStylePicker board={board} items={selection} />
            </>
          )}
          {free &&
            canGroupComponents(selection, board.get().shapes) &&
            (selection.every((item) => item.library && item.group && item.group === s.group) ? (
              <button onClick={() => board.edit(selection.map((item) => ({ ...item, library: undefined })))}>
                Remove group from library
              </button>
            ) : (
              <button
                onClick={() =>
                  publishGroup(
                    board,
                    selection.map((item) => item.id),
                  )
                }
              >
                Save as component group
              </button>
            ))}
          {selection.every((item) => item.instanceOf && item.kind !== 'frame') && (
            <>
              <button
                onClick={() =>
                  board.edit(selection.map((item) => ({ ...item, overrides: resetFields(item) })))
                }
              >
                Reset selected overrides
              </button>
              <button
                onClick={() =>
                  board.edit(
                    selection.map((item) => ({ ...item, instanceOf: undefined, overrides: undefined })),
                  )
                }
              >
                Detach selected instances
              </button>
            </>
          )}
          {createPrototype && (
            <>
              <b>Prototype</b>
              <small>
                Make a screen per step, including steps in different frames. Follow connections or use reading
                order.
              </small>
              <button onClick={createPrototype}>Create prototype</button>
              <button onClick={openDesign} title="Use frame design · Shift H">
                Use frame design
              </button>
            </>
          )}
          {free && !locked && selection.every((v) => v.kind === 'note' && !v.group) && (
            <>
              <b>Cluster notes</b>
              <div className="pr-inspect-grid">
                {(['color', 'tag'] as const).map((by) => {
                  const edits = clusterNotes(selection, by);
                  return (
                    <button
                      key={by}
                      disabled={!edits.length}
                      onClick={() => {
                        board.edit(edits);
                        showCluster();
                      }}
                    >
                      {by === 'color' ? 'By color' : 'By #tag'}
                    </button>
                  );
                })}
              </div>
              <small>One column per color or first #tag. Untagged notes come last.</small>
              <hr />
            </>
          )}
          {(!canPosition || free) && (
            <>
              <b>Align</b>
              {openAlignment && (
                <button onClick={openAlignment} title="Alignment tools · Alt Shift V">
                  Alignment tools
                </button>
              )}
              {!align && <p>Select unlocked objects in a free layout.</p>}
              <div className="pr-inspect-grid">
                {(
                  [
                    ['Left', { horizontal: 'left' }],
                    ['Right', { horizontal: 'right' }],
                    ['Center', { horizontal: 'center' }],
                    ['Middle', { vertical: 'middle' }],
                    ['Top', { vertical: 'top' }],
                    ['Bottom', { vertical: 'bottom' }],
                  ] as const
                ).map(([title, options]) => (
                  <button key={title} disabled={!align} onClick={() => align?.(options)}>
                    {title}
                  </button>
                ))}
              </div>
              {matchSize && (
                <button onClick={matchSize} title="Match size · Alt Shift Q">
                  Match size
                </button>
              )}
              <b>Distribute spacing</b>
              <div className="pr-inspect-grid">
                {(['horizontal', 'vertical'] as const).map((axis) => {
                  const changes = free ? alignSelection(selection, axis) : [];
                  return (
                    <button
                      key={axis}
                      disabled={!changes.length}
                      title={
                        changes.length
                          ? 'Keep the outer edges fixed'
                          : 'Choose three or more objects with room between them'
                      }
                      onClick={() => board.edit(changes)}
                    >
                      {axis === 'horizontal' ? 'Horizontal' : 'Vertical'}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {free && (
            <>
              <b>{grid ? 'Grid gaps' : 'Exact spacing'}</b>
              <div className="pr-inspect-grid">
                {(['horizontal', 'vertical'] as const).map((direction) => {
                  const spacing = grid?.[direction] ?? selectionSpacing(selection, direction);
                  if (!spacing) return null;
                  const label = direction === 'horizontal' ? 'Horizontal gap' : 'Vertical gap';
                  const initial = spacing.gap === undefined || spacing.gap < 0 ? '' : String(spacing.gap);
                  return (
                    <label key={direction}>
                      {label}
                      <input
                        type="number"
                        min={0}
                        step="any"
                        key={initial + ':' + s.id}
                        aria-label={label}
                        placeholder={spacing.gap === undefined ? 'Mixed' : 'Overlap'}
                        defaultValue={initial}
                        onKeyDown={(e) => {
                          if (e.nativeEvent.isComposing) return;
                          if (e.key === 'Escape') e.currentTarget.value = initial;
                          if (e.key === 'Escape' || e.key === 'Enter') e.currentTarget.blur();
                        }}
                        onBlur={(e) => {
                          const value = e.currentTarget.valueAsNumber;
                          if (value === spacing.gap) return;
                          const changes = spacing.edits(value);
                          if (changes.length) board.edit(changes);
                          else e.currentTarget.value = initial;
                        }}
                      />
                    </label>
                  );
                })}
              </div>
              <small>
                {grid
                  ? 'Keep each row’s left edge and the top row fixed.'
                  : 'Keep the leftmost or topmost object in place.'}
              </small>
              <hr />
              <b>Grid</b>
              <form
                key={selection.length}
                onSubmit={(e) => {
                  e.preventDefault();
                  const number = (name: string) =>
                    (e.currentTarget.elements.namedItem(name) as HTMLInputElement).valueAsNumber;
                  const changes = gridSelection(selection, number('columns'), number('spacing'));
                  if (changes.length) board.edit(changes);
                }}
              >
                <div className="pr-inspect-grid">
                  <label>
                    Columns
                    <input
                      aria-label="Grid columns"
                      name="columns"
                      type="number"
                      min={1}
                      max={selection.length}
                      required
                      defaultValue={Math.ceil(Math.sqrt(selection.length))}
                    />
                  </label>
                  <label>
                    Gap
                    <input
                      aria-label="Grid spacing"
                      name="spacing"
                      type="number"
                      min={0}
                      max={999999}
                      step="any"
                      required
                      defaultValue={24}
                    />
                  </label>
                  <button type="submit" style={{ gridColumn: '1/-1' }}>
                    Apply grid
                  </button>
                </div>
              </form>
            </>
          )}
        </>
      ) : (
        <>
          <hr />
          {s.parent && <NameField key={s.id} board={board} frame={s} field="name" />}
          <b>Position and appearance</b>
          <div className="pr-inspect-grid">
            {numeric('x', 'X')}
            {numeric('y', 'Y')}
            {s.kind !== 'frame' && numeric('angle', 'Angle')}
            {numeric('opacity', 'Opacity %', 0, 100)}
            {['button', 'rect', 'frame', 'image'].includes(s.kind) && numeric('radius', 'Radius', 0, 10000)}
          </div>
          {(canHug || inLayout) && (
            <div className="pr-inspect-grid pr-sizing">
              {(['sizingX', 'sizingY'] as const).map((axis) => {
                const label = axis === 'sizingX' ? 'Width' : 'Height';
                const dimension = axis === 'sizingX' ? 'width' : 'height';
                const applied =
                  (s[axis] === 'fill' && !inLayout) || (s[axis] === 'hug' && !canHug) ? undefined : s[axis];
                return (
                  <label key={axis}>
                    {label} sizing
                    <select
                      aria-label={label + ' sizing'}
                      value={applied ?? (inLayout ? 'auto' : 'fixed')}
                      onChange={(e) => {
                        const value = e.currentTarget.value;
                        update({
                          [axis]: value === 'auto' ? undefined : value,
                          ...(value === 'fixed' ? { [dimension]: (displayed ?? s)[dimension] } : {}),
                        });
                      }}
                    >
                      {inLayout && <option value="auto">Default</option>}
                      <option value="fixed">Fixed</option>
                      {canHug && <option value="hug">Hug contents</option>}
                      {inLayout && <option value="fill">Fill container</option>}
                    </select>
                  </label>
                );
              })}
            </div>
          )}
          {s.kind === 'frame' && !s.parent && (
            <>
              <hr />
              <b>Prototype</b>
              <NameField key={s.id} board={board} frame={s} field="flowName" />
              <VariablePanel key={s.id} board={board} item={s} />
              <label className="pr-swap">
                Scrolling
                <select
                  aria-label="Scrolling"
                  value={
                    s.viewportWidth
                      ? s.viewportHeight
                        ? 'both'
                        : 'horizontal'
                      : s.viewportHeight
                        ? 'vertical'
                        : 'none'
                  }
                  onChange={(e) => {
                    const value = e.target.value;
                    const size = displayed ?? s;
                    const initial = (n: number) => Math.max(1, Math.min(800, Math.floor(n * 0.65)));
                    update({
                      viewportWidth:
                        value === 'horizontal' || value === 'both'
                          ? (s.viewportWidth ?? initial(size.width))
                          : undefined,
                      viewportHeight:
                        value === 'vertical' || value === 'both'
                          ? (s.viewportHeight ?? initial(size.height))
                          : undefined,
                    });
                  }}
                >
                  <option value="none">Entire frame</option>
                  <option value="vertical">Vertical</option>
                  <option value="horizontal">Horizontal</option>
                  <option value="both">Both directions</option>
                </select>
              </label>
              {(s.viewportWidth || s.viewportHeight) && (
                <>
                  <div className="pr-inspect-grid">
                    {s.viewportWidth && numeric('viewportWidth', 'View W', 1, 1000000)}
                    {s.viewportHeight && numeric('viewportHeight', 'View H', 1, 1000000)}
                  </div>
                  <small>The dashed area opens in Present. Scroll to see the rest of the frame.</small>
                </>
              )}
            </>
          )}
          <PrototypeSettings
            board={board}
            item={s}
            items={index}
            update={update}
            linkCopy={linkCopy}
            reveal={revealVariant}
          />
          {parent && free && (
            <>
              <hr />
              <b>Constraints</b>
              <div className="pr-inspect-grid">
                {(['horizontal', 'vertical'] as const).map((axis) => (
                  <label key={axis}>
                    {axis === 'horizontal' ? 'Horizontal' : 'Vertical'}
                    <select
                      aria-label={axis === 'horizontal' ? 'Horizontal constraint' : 'Vertical constraint'}
                      value={s[axis] ?? 'start'}
                      onChange={(e) => update({ [axis]: e.target.value as Constraint })}
                    >
                      {constraints.map((value, i) => (
                        <option key={value} value={value}>
                          {
                            (axis === 'horizontal'
                              ? ['Left', 'Center', 'Right', 'Left and right', 'Scale']
                              : ['Top', 'Center', 'Bottom', 'Top and bottom', 'Scale'])[i]
                          }
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </>
          )}
          {s.kind === 'frame' && (
            <>
              <hr />
              <b>Auto layout</b>
              <select
                aria-label="Layout direction"
                value={s.layout ?? 'free'}
                onChange={(e) => update({ layout: e.target.value as Shape['layout'] })}
              >
                {['free', 'horizontal', 'vertical', 'grid'].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
              <div className="pr-inspect-grid">
                {numeric('gap', s.layout === 'grid' ? 'Column gap' : 'Gap', 0, 10000)}
                {s.layout === 'grid' && numeric('rowGap', 'Row gap', 0, 10000)}
                {!s.insets && numeric('padding', 'Padding', 0, 10000)}
              </div>
              {s.layout && s.layout !== 'free' && (
                <>
                  <button
                    onClick={() =>
                      update(
                        s.insets ? { padding: s.insets.top, insets: undefined } : { insets: frameInsets(s) },
                      )
                    }
                  >
                    {s.insets ? 'Use top padding for all sides' : 'Separate padding'}
                  </button>
                  {s.insets && (
                    <div className="pr-inspect-grid">
                      {(['top', 'right', 'bottom', 'left'] as const).map((side) => {
                        const value = s.insets![side];
                        return (
                          <label key={side}>
                            {side[0].toUpperCase() + side.slice(1)}
                            <input
                              type="number"
                              aria-label={side + ' padding'}
                              min={0}
                              max={10000}
                              key={s.id + side + value}
                              defaultValue={value}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') e.currentTarget.value = String(value);
                                if (['Escape', 'Enter'].includes(e.key)) e.currentTarget.blur();
                              }}
                              onBlur={(e) => {
                                const n = e.target.valueAsNumber;
                                if (!Number.isFinite(n) || n < 0 || n > 10000) e.target.value = String(value);
                                else if (n !== value) update({ insets: { ...s.insets!, [side]: n } });
                              }}
                            />
                          </label>
                        );
                      })}
                    </div>
                  )}
                  <label>
                    Distribution
                    <select
                      aria-label="Distribution"
                      value={s.distribute ?? 'start'}
                      onChange={(e) => update({ distribute: e.target.value as Shape['distribute'] })}
                    >
                      {['start', 'center', 'end', 'between'].map((k) => (
                        <option key={k} value={k}>
                          {k === 'between' ? 'Space between' : k}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Cross axis
                    <select
                      aria-label="Cross axis"
                      value={s.crossAlign ?? 'start'}
                      onChange={(e) => update({ crossAlign: e.target.value as Shape['crossAlign'] })}
                    >
                      {['start', 'center', 'end', 'stretch'].map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    onClick={() => {
                      const children = board.query({ parent: s.id });
                      const bounds = new Map(
                        projectScene(board.query({ page: ctx.page })).map((v) => [v.id, v]),
                      );
                      const { width, height, placed } = frameLayout(
                        displayed ?? s,
                        children.map((child) => {
                          const actual = bounds.get(child.id) ?? child;
                          return {
                            ...child,
                            width: child.sizingX === 'hug' ? actual.width : child.width,
                            height: child.sizingY === 'hug' ? actual.height : child.height,
                          };
                        }),
                      );
                      if (placed.size) update({ width, height, sizingX: 'fixed', sizingY: 'fixed' });
                    }}
                  >
                    Fit content
                  </button>
                </>
              )}
            </>
          )}
          <hr />
          {(isPolygon(s.kind) ||
            ['ellipse', 'rect', 'path', 'line', 'arrow', 'compound'].includes(s.kind)) && (
            <>
              <b>Stroke</b>
              {s.kind === 'path' && s.closed && (
                <button onClick={() => update({ noStroke: !s.noStroke })}>
                  {s.noStroke ? 'Show stroke' : 'Hide stroke'}
                </button>
              )}
              <div className="pr-inspect-grid">
                {numeric('weight', 'Stroke width', 1, 40)}
                <label>
                  Stroke color
                  <input
                    aria-label="Stroke color"
                    type="color"
                    value={['path', 'line', 'arrow'].includes(s.kind) ? s.fill : (s.stroke ?? s.ink)}
                    onChange={(e) =>
                      update(
                        ['path', 'line', 'arrow'].includes(s.kind)
                          ? { fill: e.target.value }
                          : { stroke: e.target.value },
                      )
                    }
                  />
                </label>
                <label>
                  Pattern
                  <select
                    aria-label="Stroke pattern"
                    value={s.dash ?? 'solid'}
                    onChange={(e) =>
                      update({
                        dash: e.target.value as Shape['dash'],
                        ...(['rect', 'ellipse', 'compound'].includes(s.kind)
                          ? { stroke: s.stroke ?? s.ink }
                          : {}),
                      })
                    }
                  >
                    {['solid', 'dashed', 'dotted'].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                {['star', 'polygon'].includes(s.kind) && (
                  <label>
                    {s.kind === 'star' ? 'Points' : 'Sides'}
                    <input
                      type="number"
                      aria-label="Vertex count"
                      min={3}
                      max={32}
                      key={s.id + '-' + s.sides}
                      defaultValue={s.sides ?? (s.kind === 'star' ? 5 : 6)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                      onBlur={(e) => {
                        const value = e.target.valueAsNumber;
                        if (Number.isInteger(value) && value >= 3 && value <= 32) update({ sides: value });
                        else e.target.value = String(s.sides ?? (s.kind === 'star' ? 5 : 6));
                      }}
                    />
                  </label>
                )}
                {s.kind === 'star' && (
                  <label>
                    Inner radius
                    <input
                      aria-label="Inner radius"
                      type="range"
                      min={5}
                      max={95}
                      value={Math.round((s.innerRadius ?? 0.45) * 100)}
                      onChange={(e) => update({ innerRadius: Number(e.target.value) / 100 })}
                    />
                  </label>
                )}
              </div>
              <hr />
            </>
          )}
          {s.kind === 'path' && (s.points?.length ?? 0) >= 3 && (
            <>
              <button onClick={() => update({ closed: !s.closed, noStroke: s.closed ? false : s.noStroke })}>
                {s.closed ? 'Open path' : 'Close path'}
              </button>
              {s.closed && (
                <label>
                  Interior{' '}
                  <input
                    type="color"
                    aria-label="Path fill"
                    value={s.interior ?? '#ffffff'}
                    onChange={(e) => update({ interior: e.target.value })}
                  />
                </label>
              )}
              {s.interior && (
                <button onClick={() => update({ interior: undefined, noStroke: false })}>
                  Clear path fill
                </button>
              )}
            </>
          )}
          {!s.instanceOf && (canPaint(s.kind) || s.kind === 'text') && (
            <Colors key={'color:' + s.id} board={board} item={s} />
          )}
          {supportsTextStyle(s) && <TextStyles key={'typography:' + s.id} board={board} item={s} />}
          <b>Appearance</b>
          {supportsTextStyle(s) && (
            <select
              aria-label="Typeface"
              value={s.font ?? ''}
              onChange={(e) => update({ font: (e.target.value || undefined) as Shape['font'] })}
            >
              <option value="">Default typeface</option>
              <option value="Helvetica">Helvetica</option>
              <option value="Georgia">Georgia</option>
              <option value="monospace">Monospace</option>
            </select>
          )}
          {canPaint(s.kind) && (
            <>
              <label>
                Fill style
                <select
                  aria-label="Fill style"
                  value={s.gradient?.type ?? 'solid'}
                  onChange={(e) => {
                    const type = e.target.value;
                    update({
                      outline: false,
                      gradient:
                        type === 'solid'
                          ? undefined
                          : {
                              type: type as 'linear' | 'radial',
                              color: s.gradient?.color ?? '#56c9bc',
                              angle: s.gradient?.angle ?? 90,
                            },
                    });
                  }}
                >
                  <option value="solid">Solid</option>
                  <option value="linear">Linear gradient</option>
                  <option value="radial">Radial gradient</option>
                </select>
              </label>
              {s.gradient && (
                <>
                  <div
                    aria-label="Gradient preview"
                    style={{ height: 26, borderRadius: 6, background: paintCSS(s) }}
                  />
                  <div className="pr-inspect-grid">
                    <label>
                      End color
                      <input
                        type="color"
                        aria-label="End color"
                        value={s.gradient.color}
                        onChange={(e) => update({ gradient: { ...s.gradient!, color: e.target.value } })}
                      />
                    </label>
                    {s.gradient.type === 'linear' && (
                      <label>
                        Direction
                        <input
                          aria-label="Gradient angle"
                          type="number"
                          min={0}
                          max={360}
                          key={'gradient' + s.id + s.gradient.angle}
                          defaultValue={s.gradient.angle}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur();
                          }}
                          onBlur={(e) => {
                            const angle = e.target.valueAsNumber;
                            if (Number.isFinite(angle) && angle >= 0 && angle <= 360)
                              update({ gradient: { ...s.gradient!, angle } });
                            else e.target.value = String(s.gradient!.angle);
                          }}
                        />
                      </label>
                    )}
                  </div>
                  <button
                    onClick={() =>
                      update({ fill: s.gradient!.color, gradient: { ...s.gradient!, color: s.fill } })
                    }
                  >
                    Swap colors
                  </button>
                </>
              )}
            </>
          )}

          <div className="pr-inspect-grid">
            {s.kind !== 'text' && (
              <label>
                Fill
                <input
                  type="color"
                  aria-label="Fill"
                  value={s.fill}
                  onChange={(e) => update({ fill: e.target.value, outline: false })}
                />
              </label>
            )}
            <label>
              Ink
              <input
                type="color"
                aria-label="Ink"
                value={s.ink}
                onChange={(e) => update({ ink: e.target.value })}
              />
            </label>
            {numeric('size', 'Font size', 6, 300)}
            {(isDiagramKind(s.kind) || ['text', 'note', 'button'].includes(s.kind)) && (
              <>
                {numeric('lineHeight', 'Line height (%)', 50, 500)}
                {numeric('letterSpacing', 'Letter spacing (%)', -20, 200)}
              </>
            )}
          </div>
          {isDiagramKind(s.kind) && (
            <>
              <label className="pr-outside pr-label-fit">
                <input
                  type="checkbox"
                  checked={!!s.fitText}
                  onChange={(e) =>
                    update({ fitText: e.target.checked ? true : s.instanceOf ? false : undefined })
                  }
                />
                Fit text to shape
              </label>
              {fitted && (
                <small role="status">
                  {fitted.truncated
                    ? 'Label shortened. Enlarge the shape to show more.'
                    : 'Displayed at ' + Number(fitted.size.toFixed(1)) + ' px · maximum ' + s.size + ' px'}
                </small>
              )}
            </>
          )}
          {s.kind !== 'frame' && (
            <>
              <hr />
              <b>Component</b>
              {s.instanceOf ? (
                <>
                  {alternatives.length > 0 && (
                    <label className="pr-swap">
                      Swap component
                      <select
                        aria-label="Swap component"
                        value=""
                        onChange={(e) => {
                          if (e.target.value) swapInstance(board, s.id, e.target.value);
                        }}
                      >
                        <option value="">{source?.name || source?.text || source?.kind || 'Select'}</option>
                        {alternatives.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.variantSet
                              ? variantCaption(item) + ' · ' + (item.name || item.text || item.kind)
                              : item.name || item.text || item.kind}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {!linked && <button onClick={() => reveal(s.instanceOf!)}>Go to main component</button>}
                  <button onClick={() => update({ overrides: resetFields(s) })}>
                    <RotateCcw trigger="auto" />
                    Reset overrides
                  </button>
                  <button onClick={() => update({ instanceOf: undefined, overrides: undefined })}>
                    <Unlink trigger="auto" />
                    Detach instance
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() =>
                      update({
                        library: s.library ? undefined : true,
                        variantSet: undefined,
                        variantValues: undefined,
                      })
                    }
                  >
                    {s.library ? 'Remove from library' : 'Add to library'}
                  </button>
                  <button
                    onClick={() =>
                      insert([
                        {
                          ...instantiate(s, s.x + s.width * 1.5 + 24, s.y + s.height / 2, ctx.page),
                          parent: s.parent,
                        },
                      ])
                    }
                  >
                    <Copy trigger="auto" />
                    Create instance
                  </button>
                </>
              )}
            </>
          )}
          {custom?.inspector && (
            <WidgetBoundary item={s}>
              <CustomPanel render={custom.inspector} item={s} update={update} />
            </WidgetBoundary>
          )}
        </>
      )}
    </div>
  );
}

function NameField({ frame, board, field }: { frame: Shape; board: Board; field: 'flowName' | 'name' }) {
  const flow = field === 'flowName';
  const [draft, setDraft] = useState<{ original?: string; text: string }>();
  const [error, warn] = useState('');
  function commit(value: string, expected?: string) {
    const current = board.get().shapes.find((s) => s.id === frame.id);
    setDraft(undefined);
    if (!current || (flow && current.parent) || current.locked || current[field] !== expected) {
      warn((flow ? 'The flow' : 'The layer') + ' changed. Check the latest name and try again.');
      return;
    }
    const name = value.trim() || undefined;
    if (name !== expected) board.update(current.id, { [field]: name });
    warn('');
  }
  return (
    <>
      <label className="pr-flow-name">
        {flow ? 'Flow starting point' : 'Layer name'}
        <input
          aria-label={flow ? 'Flow name' : 'Layer name'}
          placeholder={flow ? 'Name this flow' : 'Name for matching'}
          maxLength={flow ? 80 : 160}
          value={draft?.text ?? frame[field] ?? ''}
          onFocus={() => {
            setDraft({ original: frame[field], text: frame[field] ?? '' });
            warn('');
          }}
          onChange={(e) =>
            setDraft({ original: draft ? draft.original : frame[field], text: e.target.value })
          }
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Enter' || e.key === 'Escape') {
              e.stopPropagation();
              e.preventDefault();
              if (e.key === 'Escape') e.currentTarget.dataset.cancel = 'true';
              e.currentTarget.blur();
            }
          }}
          onBlur={(e) => {
            if (e.currentTarget.dataset.cancel) {
              delete e.currentTarget.dataset.cancel;
              setDraft(undefined);
              return;
            }
            if (draft && draft.text !== (draft.original ?? '')) commit(draft.text, draft.original);
            else setDraft(undefined);
          }}
        />
      </label>
      {error && <small role="alert">{error}</small>}
      {flow &&
        (frame[field] ? (
          <button onClick={() => commit('', frame[field])}>Remove flow start</button>
        ) : (
          <small>Name this frame to start a flow in Present and Export.</small>
        ))}
    </>
  );
}

function PrototypeSettings({
  board,
  linkCopy,
  reveal,
  item,
  items,
  update,
}: {
  item: Shape;
  items: Map<string, Shape>;
  board: Board;
  linkCopy: (id: string) => void;
  reveal: (id: string) => boolean;
  update: (patch: Partial<Shape>) => void;
}) {
  const owner = ancestors(item, items).at(-1);
  if (!owner || item.kind === 'wire' || item.kind === 'comment') return null;
  const scrollable = !!(owner.viewportWidth || owner.viewportHeight);
  const targets = scrollable
    ? [...items.values()].filter((s) => {
        if (!s.parent || s.id === item.id || s.hidden || s.fixedOnScroll) return false;
        const parents = ancestors(s, items);
        return parents.at(-1)?.id === owner.id && !parents.some((p) => p.hidden || p.fixedOnScroll);
      })
    : [];
  const frames = [...items.values()].filter(
    (f) =>
      f.kind === 'frame' &&
      !f.parent &&
      f.id !== owner.id &&
      !f.hidden &&
      (f.page ?? firstSheet.id) === (item.page ?? firstSheet.id),
  );
  const dest = item.to && items.get(item.to);
  const extra = dest && !frames.includes(dest) && !targets.includes(dest) ? dest : undefined;
  const overlay = item.interaction && isOverlay(item.interaction) ? item.interaction : undefined;
  const transition =
    item.interaction && usesDestination(item.interaction) ? item.interaction.transition : undefined;
  const applyMotion = (next?: PrototypeTransition) => {
    update({
      interaction: overlay
        ? { ...overlay, transition: next }
        : next
          ? { action: 'navigate', transition: next }
          : undefined,
    });
  };
  const value = item.interaction?.action ?? (item.to ? 'navigate' : 'none');
  const first = item.to ?? frames[0]?.id ?? targets[0]?.id;
  const root = dest && (ancestors(dest, items).at(-1) ?? dest);
  const sheet = root && frames.includes(root) ? root.id : frames[0]?.id;
  function change(action: Interaction['action'] | 'none' | 'navigate') {
    if (action === 'none') update({ to: undefined, interaction: undefined, condition: undefined });
    else if (action === 'back' || action === 'close')
      update({ to: undefined, interaction: { action }, condition: undefined });
    else if (action === 'navigate')
      update({ to: first, interaction: transition ? { action, transition } : undefined });
    else if (sheet)
      update({
        to: sheet,
        condition: undefined,
        interaction: {
          ...overlay,
          action,
          ...(transition && transition.effect !== 'smart' && { transition }),
        },
      });
  }
  return (
    <>
      <hr />
      <b>Prototype</b>
      {scrollable && (
        <label className="pr-outside">
          <input
            type="checkbox"
            checked={!!item.fixedOnScroll}
            onChange={(e) => update({ fixedOnScroll: e.currentTarget.checked || undefined })}
          />
          Fix position when scrolling
        </label>
      )}
      <label className="pr-swap">
        On click
        <select aria-label="On click" value={value} onChange={(e) => change(e.target.value as typeof value)}>
          <option value="none">{item.assignment ? 'Stay here' : 'None'}</option>
          <option value="navigate" disabled={!first}>
            Navigate to
          </option>
          <option value="overlay" disabled={!sheet}>
            Open overlay
          </option>
          <option value="swap" disabled={!sheet}>
            Swap overlay
          </option>
          <option value="close">Close overlay</option>
          <option value="back">Back</option>
        </select>
      </label>
      {item.to && (
        <label className="pr-swap">
          Destination
          <select
            aria-label="Destination"
            value={item.to}
            onChange={(e) => {
              const to = e.target.value;
              update({
                to,
                ...(item.condition?.otherwise === to && {
                  condition: { ...item.condition, otherwise: item.to! },
                }),
              });
            }}
          >
            {!overlay && !item.condition && targets.length > 0 && (
              <optgroup label="Scroll to layer">
                {targets.map((t, i) => (
                  <option key={t.id} value={t.id}>
                    {(t.name || t.text || t.kind + ' ' + (i + 1)).slice(0, 65)}
                  </option>
                ))}
              </optgroup>
            )}
            {extra && <option value={extra.id}>{extra.name || extra.text || extra.kind}</option>}
            {frames.map((f, i) => (
              <option key={f.id} value={f.id}>
                {f.name || f.text || 'Frame ' + (i + 1)}
              </option>
            ))}
          </select>
        </label>
      )}
      <VariablePanel key={item.id} board={board} item={item} frames={frames} />
      {overlay && (
        <>
          <label className="pr-swap">
            Overlay position
            <select
              aria-label="Overlay position"
              value={overlay.position ?? 'center'}
              onChange={(e) =>
                update({ interaction: { ...overlay, position: e.target.value as Overlay['position'] } })
              }
            >
              {overlayPositions.map((side) => (
                <option key={side} value={side}>
                  {side[0].toUpperCase() + side.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <label className="pr-outside">
            <input
              type="checkbox"
              checked={overlay.dismissOutside !== false}
              onChange={(e) => update({ interaction: { ...overlay, dismissOutside: e.target.checked } })}
            />
            Close on outside click
          </label>
        </>
      )}
      {item.to && root && root.kind === 'frame' && root.id !== owner.id && (
        <>
          <label className="pr-swap">
            Transition
            <select
              aria-label="Transition"
              value={transition?.effect ?? 'instant'}
              onChange={(e) => {
                const effect = e.target.value;
                applyMotion(
                  effect === 'instant'
                    ? undefined
                    : {
                        effect: effect as PrototypeTransition['effect'],
                        duration: transition?.duration ?? 250,
                        easing: transition?.easing ?? 'ease-out',
                      },
                );
              }}
            >
              <option value="instant">Instant</option>
              {transitionEffects
                .filter((effect) => !overlay || effect !== 'smart')
                .map((effect) => (
                  <option key={effect} value={effect}>
                    {effect === 'smart'
                      ? 'Smart animate'
                      : effect[0].toUpperCase() + effect.slice(1).replace('-', ' ')}
                  </option>
                ))}
            </select>
          </label>
          {transition?.effect === 'smart' && (
            <MatchedLayers items={items} source={owner} target={root} reveal={reveal} />
          )}
          {transition && (
            <div className="pr-motion">
              <label>
                Duration (ms)
                <input
                  aria-label="Duration (ms)"
                  type="number"
                  min={50}
                  max={2000}
                  key={item.id + '-' + transition.duration}
                  defaultValue={transition.duration}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.stopPropagation();
                      e.currentTarget.value = String(transition.duration);
                      e.currentTarget.blur();
                    } else if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                  onBlur={(e) => {
                    const ms = e.currentTarget.valueAsNumber;
                    if (!Number.isInteger(ms) || ms < 50 || ms > 2000)
                      e.currentTarget.value = String(transition.duration);
                    else if (ms !== transition.duration) applyMotion({ ...transition, duration: ms });
                  }}
                />
              </label>
              <label>
                Easing
                <select
                  aria-label="Easing"
                  value={transition.easing}
                  onChange={(e) =>
                    applyMotion({ ...transition, easing: e.target.value as PrototypeTransition['easing'] })
                  }
                >
                  <option value="ease-out">Ease out</option>
                  <option value="ease-in-out">Ease in out</option>
                  <option value="linear">Linear</option>
                </select>
              </label>
            </div>
          )}
        </>
      )}
      {value === 'none' && (
        <>
          <button className="pr-linked-frame" onClick={() => linkCopy(item.id)}>
            Create linked screen
          </button>
          <small>Copy this screen, name unnamed layers and link both directions with Smart animate.</small>
        </>
      )}
    </>
  );
}

function MatchedLayers({
  reveal,
  items,
  source,
  target,
}: {
  items: Map<string, Shape>;
  source: Shape;
  target: Shape;
  reveal: (id: string) => boolean;
}) {
  if (target.gradient) return <small>Gradient backgrounds use a fade.</small>;
  const pairs = matchPrototypeLayers([...items.values()], source.id, target.id);
  if (!pairs.length)
    return (
      <small role="status">
        No matches. Use the same unique layer name and type in both frames. This link will fade.
      </small>
    );
  return (
    <details className="pr-matches">
      <summary>
        {pairs.length} matched {pairs.length === 1 ? 'layer' : 'layers'}
      </summary>
      <ul>
        {pairs.map(({ from, to }) => (
          <li key={from.id}>
            <button
              type="button"
              aria-label={'Show destination layer ' + from.name + ' ' + from.kind + ' ↗'}
              onClick={() => reveal(to.id)}
            >
              <span>{from.name}</span> <small>{from.kind} <ArrowUpRight trigger="auto" size={12} /></small>
            </button>
          </li>
        ))}
      </ul>
      <small>Select a match to edit its destination. Other layers fade.</small>
    </details>
  );
}
