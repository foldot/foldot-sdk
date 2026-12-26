import { underlay } from './theme';
import type { connectorStyle, WireStyle, ConnectorMatch } from './wire-style';
import { useEffect, useRef, useState } from 'react';
import { hex } from './selection-colors';
import { ChevronDown, X, Check, ArrowLeftRight, Copy, ClipboardPaste } from 'lucide-react';
import {
  connectionSides,
  wireTips,
  type WireTip,
  type Shape,
  type ConnectionSide,
  type ConnectionPort,
  type EdgePosition,
} from './contract';
import { linkColor, wireDashes, tipPaint, wireEnds } from './connector';

export const matchChoices = [
  ['appearance', 'Line style'],
  ['stroke', 'Line color'],
  ['weight', 'Line weight'],
  ['dash', 'Line pattern'],
  ['tips', 'Line tips'],
  ['routing', 'Path type'],
] as const;
export const dashChoices = [
  ['solid', 'Solid'],
  ['dotted', 'Dotted'],
  ['short-dash', 'Short dash'],
  ['dashed', 'Dashed'],
  ['long-dash', 'Long dash'],
  ['dash-dot', 'Dash dot'],
] as const;
export const ends = [
  ['none', 'None'],
  ['end', 'End'],
  ['both', 'Both'],
] as const;
export const wireColors = [
  linkColor,
  '#202939',
  '#64748b',
  '#1685e5',
  '#008575',
  '#e79711',
  '#dc4249',
  '#c3449d',
];
export const tipLabels: Record<WireTip, string> = {
  none: 'None',
  open: 'Open arrow',
  arrow: 'Solid arrow',
  triangle: 'Inward triangle',
  diamond: 'Diamond',
  circle: 'Circle',
  bar: 'Bar',
};
export const tipFields = [
  ['startTip', 'Start', 'Shift I'],
  ['endTip', 'End', 'Shift O'],
] as const;
type SharedStyle = ReturnType<typeof connectorStyle>;
export function presetOf({ startTip, endTip }: SharedStyle) {
  return ends.find(([arrowheads]) => {
    const pair = wireEnds({ arrowheads });
    return startTip === pair.startTip && endTip === pair.endTip;
  })?.[0];
}
export function Sample({
  dash,
  color,
  startTip = 'none',
  endTip = 'none',
  width = 56,
  weight = 2,
}: {
  dash?: Shape['dash'];
  color: string;
  startTip?: WireTip;
  endTip?: WireTip;
  width?: number;
  weight?: number;
}) {
  // Scale a heavy stroke down to fit the preview without clipping its markers.
  const stroke = Math.min(weight, 4),
    scale = stroke / 2,
    height = 7 * stroke;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path
        d={`M${stroke} ${height / 2} H${width - stroke}`}
        stroke={color}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        {...wireDashes(dash, stroke, width - 2 * stroke, startTip, endTip)}
      />
      {startTip !== 'none' && (
        <path
          transform={`translate(${12 * scale} ${scale}) scale(${-scale} ${scale})`}
          {...tipPaint(startTip, color)}
        />
      )}
      {endTip !== 'none' && (
        <path
          transform={`translate(${width - 12 * scale} ${scale}) scale(${scale})`}
          {...tipPaint(endTip, color)}
        />
      )}
    </svg>
  );
}
export function LineSettings({
  wire,
  shared,
  canSwap,
  match,
  copy,
  paste,
  bindSide,
  change,
}: {
  wire?: Shape;
  shared: SharedStyle;
  canSwap: boolean;
  match: (by: ConnectorMatch) => void;
  copy?: () => void;
  paste?: () => void;
  bindSide: (which: 'fromPort' | 'toPort', side: ConnectionPort | null) => void;
  change: (patch: WireStyle | 'swapTips') => void;
}) {
  const [open, toggle] = useState(false);
  function close() {
    toggle(false);
    trigger.current?.focus({ preventScroll: true });
  }

  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { stroke: color, dash, weight, startTip, endTip } = shared;
  const mixed = !color || !dash || !weight || !startTip || !endTip;
  const preset = presetOf(shared);
  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!ref.current?.contains(e.target as Node)) toggle(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.isComposing) {
        if (e.target instanceof HTMLInputElement && ref.current?.contains(e.target)) return;
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    }
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside, true);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside, true);
      document.removeEventListener('keydown', escape, true);
    };
  }, [open]);
  return (
    <div ref={ref} className="pr-line-options">
      <button
        ref={trigger}
        title={mixed ? 'Line style · Mixed' : 'Line style'}
        aria-description={mixed ? 'Mixed connector styles' : undefined}
        aria-label="Line style"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        {color && <i className="pr-line-chip" style={{ backgroundColor: color }} aria-hidden="true" />}
        {mixed ? (
          <svg
            viewBox="0 0 46 16"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M3 4H43" />
            <path d="M3 12H43" strokeDasharray="5 6" />
          </svg>
        ) : (
          <Sample dash={dash} color="currentColor" startTip={startTip} endTip={endTip} />
        )}
        <ChevronDown />
      </button>
      {open && (
        <div
          className="pr-line-sheet"
          role="group"
          aria-label="Line appearance"
          onMouseDown={(e) => {
            // WebKit can focus the canvas instead of the clicked button,
            // closing this sheet before click. Also commit any focused field.
            const button = (e.target as Element).closest('button');
            if (button && e.button === 0) {
              e.preventDefault();
              button.focus({ preventScroll: true });
            }
          }}
        >
          <header>
            <strong>Line style</strong>
            {!mixed && (
              <span
                className="pr-line-preview"
                role="img"
                aria-label={`Line preview · ${color}, ${weight} px, ${dash}, ${tipLabels[startTip]} to ${tipLabels[endTip]}`}
                data-underlay={underlay(color) === 'dark' ? 'light' : 'dark'}
              >
                <Sample
                  width={112}
                  weight={weight}
                  color={color}
                  dash={dash}
                  startTip={startTip}
                  endTip={endTip}
                />
              </span>
            )}
            <button
              type="button"
              aria-label="Close line style"
              title="Close line style · Esc"
              onClick={close}
            >
              <X />
            </button>
          </header>
          {wire && (
            <div className="pr-endpoint-choices">
              {(['fromPort', 'toPort'] as const).map((key) => (
                <EndPosition
                  key={key}
                  start={key === 'fromPort'}
                  value={wire[key]}
                  update={(v) => bindSide(key, v)}
                />
              ))}
            </div>
          )}
          <b>Pattern{!dash && <small>Mixed</small>}</b>
          <div className="pr-line-grid">
            {dashChoices.map(([value, name]) => (
              <button key={value} aria-pressed={dash === value} onClick={() => change({ dash: value })}>
                <Sample dash={value} color="currentColor" />
                {name}
              </button>
            ))}
          </div>
          <div className="pr-wire-ink">
            <b>Weight{!weight && <small>Mixed</small>}</b>
            <input
              key={weight ?? 'mixed'}
              aria-label="Custom line weight"
              type="number"
              step="any"
              min={1}
              max={40}
              placeholder="1–40"
              defaultValue={weight ?? ''}
              onFocus={(e) => e.currentTarget.select()}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                const field = e.currentTarget;
                if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                  e.preventDefault();
                  const n = Number.isFinite(field.valueAsNumber) ? field.valueAsNumber : (weight ?? 2);
                  field.value = String(
                    Math.max(1, Math.min(40, n + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 1 : 0.25))),
                  );
                } else if (e.key === 'Escape' || e.key === 'Enter') {
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.key === 'Escape') field.value = String(weight ?? '');
                  field.blur();
                }
              }}
              onBlur={(e) => {
                const field = e.currentTarget;
                const value = field.valueAsNumber;
                if (!field.validity.valid || !Number.isFinite(value)) field.value = String(weight ?? '');
                else if (value !== weight) change({ weight: value });
              }}
            />
            <span>px</span>
          </div>
          <div className="pr-line-row">
            {[1, 2, 3, 4, 6, 8].map((n) => (
              <button
                key={n}
                title={n + ' px'}
                aria-label={'Line weight ' + n}
                aria-pressed={weight === n}
                onClick={() => change({ weight: n })}
              >
                <i style={{ height: n }} />
              </button>
            ))}
          </div>
          <div className="pr-tip-presets">
            <b>Arrowheads</b>
            {ends.map(([value, label]) => (
              <button
                key={value}
                aria-label={'Arrowheads ' + label}
                aria-pressed={preset === value}
                onClick={() => change({ arrowheads: value })}
              >
                {label}
              </button>
            ))}
            <button
              title="Swap tips · Shift Y"
              aria-label="Swap tips"
              disabled={!canSwap}
              onClick={() => change('swapTips')}
            >
              <ArrowLeftRight />
            </button>
          </div>
          {tipFields.map(([key, label, shortcut]) => (
            <div
              key={key}
              role="group"
              aria-label={label + ' tip' + (shared[key] ? '' : ' · Mixed')}
              className="pr-tip-row"
            >
              <span title={'Cycle ' + label.toLowerCase() + ' tip · ' + shortcut}>
                {label}
                {!shared[key] && <small>Mixed</small>}
              </span>
              {wireTips.map((tip) => {
                const name = label + ' tip · ' + tipLabels[tip];
                return (
                  <button
                    key={tip}
                    title={name}
                    aria-label={name}
                    aria-pressed={shared[key] === tip}
                    onClick={() => change({ [key]: tip })}
                  >
                    <Sample
                      width={24}
                      color="currentColor"
                      startTip={key === 'startTip' ? tip : 'none'}
                      endTip={key === 'endTip' ? tip : 'none'}
                    />
                  </button>
                );
              })}
            </div>
          ))}
          <div className="pr-wire-ink">
            <b>Color{!color && <small>Mixed</small>}</b>
            <i className="pr-line-chip" style={{ background: color }} />
            <input
              key={color ?? 'mixed'}
              aria-label="Line hex color"
              autoComplete="off"
              spellCheck={false}
              placeholder="#RRGGBB"
              defaultValue={color ?? ''}
              onFocus={(e) => e.currentTarget.select()}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === 'Escape' || e.key === 'Enter') {
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.key === 'Escape') e.currentTarget.value = color ?? '';
                  e.currentTarget.blur();
                }
              }}
              onBlur={(e) => {
                const next = hex(e.currentTarget.value);
                if (next && next !== color) change({ stroke: next });
                e.currentTarget.value = next ?? color ?? '';
              }}
            />
          </div>
          <div className="pr-line-swatches">
            {wireColors.map((c) => (
              <button
                key={c}
                aria-label={'Line color ' + c}
                aria-pressed={color === c}
                data-underlay={underlay(c) === 'dark' ? 'light' : 'dark'}
                style={{ background: c, color: 'var(--fd-ui-halo)' }}
                onClick={() => change({ stroke: c })}
              >
                {color === c && <Check />}
              </button>
            ))}
          </div>
          {wire && (
            <label className="pr-wire-match">
              Select same
              <select
                aria-label="Select same"
                value=""
                onChange={(e) => {
                  const value = e.currentTarget.value;
                  if (!value) return;
                  toggle(false);
                  match(value as ConnectorMatch);
                }}
              >
                <option value="" disabled>
                  Choose property
                </option>
                {matchChoices.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="pr-line-row pr-wire-clipboard">
            <button disabled={!copy} onClick={copy} title="Copy connector style">
              <Copy />
              Copy style
            </button>
            <button disabled={!paste} onClick={paste} title="Paste connector style">
              <ClipboardPaste />
              Paste style
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function EndPosition({
  start,
  value,
  update,
}: {
  start: boolean;
  value?: ConnectionPort;
  update: (side: ConnectionPort | null) => void;
}) {
  const title = start ? 'Start' : 'End';
  const point = typeof value === 'object' ? value : undefined;
  return (
    <div>
      <label>
        {title} side
        <select
          aria-label={title + ' side'}
          value={point ? 'custom' : String(value ?? '')}
          onChange={(event) => {
            const side = event.target.value;
            if (side === 'custom') {
              const prior = value ?? (start ? 'right' : 'left');
              update({
                u: prior === 'left' ? 0 : prior === 'right' ? 1 : 0.5,
                v: prior === 'top' ? 0 : prior === 'bottom' ? 1 : 0.5,
              });
            } else update((side || null) as ConnectionSide | null);
          }}
        >
          <option value="">Auto</option>
          {connectionSides.map((s) => (
            <option key={s} value={s}>
              {s[0].toUpperCase() + s.slice(1)}
            </option>
          ))}
          <option value="custom">Custom</option>
        </select>
      </label>
      {point && (
        <div className="pr-port-coordinates">
          {(['u', 'v'] as const).map((axis) => {
            const label = axis === 'u' ? 'X' : 'Y';
            const display = String(Math.round(point[axis] * 10000) / 100);
            return (
              <label key={axis}>
                {label} %
                <input
                  aria-label={title + ' ' + label + ' percent'}
                  type="number"
                  step="any"
                  min={0}
                  max={100}
                  key={display}
                  defaultValue={display}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;
                    if (e.key === 'Escape') {
                      e.stopPropagation();
                      e.currentTarget.value = display;
                      e.currentTarget.blur();
                    }
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.currentTarget.blur();
                    }
                  }}
                  onBlur={(e) => {
                    const el = e.currentTarget;
                    const n = el.valueAsNumber;
                    if (!el.validity.valid || !Number.isFinite(n)) el.value = display;
                    else if (n !== Number(display))
                      update({ ...point, [axis]: n / 100 } satisfies EdgePosition);
                  }}
                />
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
