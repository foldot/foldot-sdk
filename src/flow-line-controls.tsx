import { useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronDown, RotateCcw } from 'kubai-icons-react/line';
import { wireTips } from './contract';
import { linkColor, wireEnds } from './connector';
import { Sample, tipFields, tipLabels } from './line-settings';
import { lineShortcut, QuickPattern } from './quick-link-picker';
import type { FlowLineStyle } from './wire-style';

export function useFlowLine(warn: (issue: string) => void, incoming?: FlowLineStyle) {
  // Keep manual overrides across a refresh. Untouched fields follow the reviewed source.
  const [patch, setPatch] = useState<FlowLineStyle>({});
  const [match, setMatch] = useState(true);
  const style = useMemo(() => ({ ...(match && incoming), ...patch }), [match, incoming, patch]);
  function change(value: FlowLineStyle) {
    setPatch((p) => ({ ...p, ...value }));
    warn('');
  }
  function reset(useIncoming: boolean) {
    setMatch(useIncoming);
    setPatch({});
    warn('');
  }
  function keyDown(e: React.KeyboardEvent) {
    const next = lineShortcut(e, style.dash);
    if (!next) return false;
    e.preventDefault();
    if (!e.repeat) change(next);
    return true;
  }
  return { style, routing: style.routing ?? 'curve', incoming, change, reset, keyDown };
}

export function FlowLineControls({
  line,
  disabled,
}: {
  line: ReturnType<typeof useFlowLine>;
  disabled: boolean;
}) {
  const { style, change, reset } = line;
  const { dash, stroke = linkColor, weight = 2 } = style;
  const { startTip, endTip } = wireEnds(style);
  const [open, expand] = useState(false);
  const weights = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 40];
  if (!weights.includes(weight)) weights.push(weight);
  return (
    <fieldset className="pr-flow-line" aria-label="New connector style" disabled={disabled}>
      <div className="pr-flow-line-summary">
        <QuickPattern value={dash} change={(dash) => change({ dash })} />
        <button type="button" aria-expanded={open} aria-label="Line style" onClick={() => expand(!open)}>
          <span className="pr-flow-swatch" style={{ backgroundColor: stroke }} />
          <span>Line style</span>
          <Sample
            width={88}
            weight={weight}
            color="currentColor"
            dash={dash}
            startTip={startTip}
            endTip={endTip}
          />
          <ChevronDown trigger="parent" aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div className="pr-flow-fields">
          {tipFields.map(([key, label]) => (
            <label key={key}>
              {label} tip
              <span className="pr-existing-choice">
                <select
                  aria-label={label + ' tip'}
                  value={key === 'startTip' ? startTip : endTip}
                  onChange={(e) => change({ [key]: e.currentTarget.value })}
                >
                  {wireTips.map((t) => (
                    <option key={t} value={t}>
                      {tipLabels[t]}
                    </option>
                  ))}
                </select>
                <ChevronDown trigger="parent" aria-hidden="true" />
              </span>
            </label>
          ))}
          <button
            type="button"
            title="Swap tips"
            aria-label="Swap tips"
            onClick={() => change({ startTip: endTip, endTip: startTip })}
          >
            <ArrowLeftRight trigger="auto" />
          </button>
          <label>
            Weight
            <span className="pr-existing-choice">
              <select
                aria-label="Line weight"
                value={weight}
                onChange={(e) => change({ weight: Number(e.currentTarget.value) })}
              >
                {weights
                  .sort((a, b) => a - b)
                  .map((w) => (
                    <option key={w} value={w}>
                      {w} px
                    </option>
                  ))}
              </select>
              <ChevronDown trigger="parent" aria-hidden="true" />
            </span>
          </label>
          <label>
            Color
            <span className="pr-flow-color">
              <span className="pr-flow-swatch" style={{ backgroundColor: stroke }} />
              {stroke.toUpperCase()}
              <input
                type="color"
                aria-label="Line color"
                value={stroke.toLowerCase()}
                onChange={(e) => change({ stroke: e.currentTarget.value })}
              />
            </span>
          </label>
          <button
            type="button"
            aria-label="Reset line style"
            title="Reset line style"
            onClick={() => reset(false)}
          >
            <RotateCcw trigger="auto" />
          </button>
          {line.incoming && (
            <button type="button" className="pr-flow-match" onClick={() => reset(true)}>
              Match incoming line
            </button>
          )}
        </div>
      )}
    </fieldset>
  );
}
