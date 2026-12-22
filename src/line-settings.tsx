import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import {
  connectionSides,
  type Shape,
  type ConnectionSide,
  type ConnectionPort,
  type EdgePosition,
} from './contract';
import { linkColor, patterns } from './connector';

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
const colors = [linkColor, '#202939', '#64748b', '#1685e5', '#008575', '#e79711', '#dc4249', '#c3449d'];
function Sample({ dash, color }: { dash: Shape['dash']; color: string }) {
  return (
    <svg viewBox="0 0 56 12" aria-hidden="true">
      <path
        d="M2 6 H54"
        stroke={color}
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={patterns[dash ?? 'solid'].map((n) => n * 2).join(' ') || undefined}
      />
    </svg>
  );
}
export function LineSettings({
  wire,
  bindSide,
  change,
}: {
  wire: Shape;
  bindSide: (which: 'fromPort' | 'toPort', side: ConnectionPort | null) => void;
  change: (patch: Partial<Pick<Shape, 'stroke' | 'weight' | 'dash' | 'arrowheads'>>) => void;
}) {
  const [open, toggle] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const color = wire.stroke ?? linkColor;
  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!ref.current?.contains(e.target as Node)) toggle(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (e.target instanceof HTMLInputElement && ref.current?.contains(e.target)) return;
        e.preventDefault();
        e.stopPropagation();
        toggle(false);
        trigger.current?.focus();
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
        title="Line style"
        aria-label="Line style"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <Sample dash={wire.dash} color={color} />
        <ChevronDown />
      </button>
      {open && (
        <div className="pr-line-sheet" role="group" aria-label="Line appearance">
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
          <b>Line style</b>
          <div className="pr-line-grid">
            {dashChoices.map(([value, name]) => (
              <button
                key={value}
                aria-pressed={(wire.dash ?? 'solid') === value}
                onClick={() => change({ dash: value })}
              >
                <Sample dash={value} color={color} />
                {name}
              </button>
            ))}
          </div>
          <b>Weight</b>
          <div className="pr-line-row">
            {[1, 2, 3, 4, 6, 8].map((n) => (
              <button
                key={n}
                title={n + ' px'}
                aria-label={'Line weight ' + n}
                aria-pressed={(wire.weight ?? 2) === n}
                onClick={() => change({ weight: n })}
              >
                <i style={{ height: n }} />
              </button>
            ))}
          </div>
          <b>Arrowheads</b>
          <div className="pr-line-row">
            {ends.map(([value, label]) => (
              <button
                key={value}
                aria-label={'Arrowheads ' + label}
                aria-pressed={(wire.arrowheads ?? 'end') === value}
                onClick={() => change({ arrowheads: value })}
              >
                {label}
              </button>
            ))}
          </div>
          <b>Color</b>
          <div className="pr-line-swatches">
            {colors.map((c) => (
              <button
                key={c}
                aria-label={'Line color ' + c}
                aria-pressed={color === c}
                style={{ background: c }}
                onClick={() => change({ stroke: c })}
              >
                {color === c && <Check />}
              </button>
            ))}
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
