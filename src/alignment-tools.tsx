import {
  AlignStartVertical as AlignHorizontalJustifyStart,
  AlignHorizontalJustifyCenter,
  AlignEndVertical as AlignHorizontalJustifyEnd,
  AlignStartHorizontal as AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignEndHorizontal as AlignVerticalJustifyEnd,
  Check,
} from 'kubai-icons-react/line';
import { useLayoutEffect, useRef } from 'react';
import type { CanvasViewport } from './viewport';
import type { Shape } from './contract';
import { shortcutLabel } from './controls';
import type { AlignmentOptions, AlignmentReference } from './alignment';

export const alignActions = [
  ['Align left', 'A', AlignHorizontalJustifyStart, { horizontal: 'left' }],
  ['Align horizontal centers', 'H', AlignHorizontalJustifyCenter, { horizontal: 'center' }],
  ['Align right', 'D', AlignHorizontalJustifyEnd, { horizontal: 'right' }],
  ['Align top', 'W', AlignVerticalJustifyStart, { vertical: 'top' }],
  ['Align vertical centers', 'V', AlignVerticalJustifyCenter, { vertical: 'middle' }],
  ['Align bottom', 'S', AlignVerticalJustifyEnd, { vertical: 'bottom' }],
] as const;

export function AlignmentTools({
  units,
  parent,
  reference,
  choose,
  run,
  close,
}: {
  units: Shape[][];
  parent?: Shape;
  reference: AlignmentReference;
  choose: (ref: AlignmentReference) => void;
  run: (options: AlignmentOptions) => void;
  close: () => void;
}) {
  const focus = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    focus.current?.focus({ preventScroll: true });
  }, []);
  const key = typeof reference === 'object' ? reference.keyId : undefined;
  const value = key
    ? 'key:' + units.find((group) => group.some((s) => s.id === key))?.[0].id
    : (reference as string);
  return (
    <div className="pr-align-tools" role="group" aria-label="Alignment">
      <select
        aria-label="Align to"
        title="Align to a selection, key object or parent frame"
        value={value}
        disabled={units.length === 1}
        onChange={(e) => {
          const next = e.currentTarget.value;
          choose(next === 'selection' || next === 'parent' ? next : { keyId: next.slice(4) });
          focus.current?.focus({ preventScroll: true });
        }}
      >
        {units.length > 1 && <option value="selection">Selection</option>}
        {parent && <option value="parent">Parent frame</option>}
        {units.length > 1 && (
          <optgroup label="Key object">
            {units.map((members, i) => {
              const s = members[0];
              const text = (s.name || s.text.trim() || s.kind).replace(/\s+/g, ' ').slice(0, 72);
              return (
                <option key={s.id} value={'key:' + s.id}>
                  {i + 1}. {members.length > 1 ? 'Group · ' : ''}
                  {text}
                </option>
              );
            })}
          </optgroup>
        )}
      </select>
      <div className="pr-align-icons">
        {alignActions.map(([title, key, Icon, options], i) => (
          <button
            key={key}
            ref={i === 0 ? focus : undefined}
            aria-label={title}
            aria-keyshortcuts={'Alt+' + key}
            title={title + ' · ' + shortcutLabel('Alt ' + key)}
            type="button"
            onClick={() => run(options)}
          >
            <Icon trigger="auto" />
          </button>
        ))}
      </div>
      <button type="button" title="Finish aligning · Esc" aria-label="Finish aligning" onClick={close}>
        <Check trigger="parent" />
      </button>
    </div>
  );
}

// Short touch screens leave too little room for a floating palette. Fit
// only while the dock is open, keeping the user's original camera intact.
export function alignmentViewport(
  view: { scrollX: number; scrollY: number; zoom: { value: number } },
  box: CanvasViewport,
  size: { width: number; height: number },
  side: boolean,
) {
  const left = side ? 84 : 16,
    right = side ? 224 : 16,
    top = side ? 84 : 196,
    bottom = side ? 84 : 156;
  const width = size.width - left - right,
    height = size.height - top - bottom;
  if (width < 32 || height < 32) return view;
  const z = Math.max(0.01, Math.min(view.zoom.value, width / box.width, height / box.height));
  const keep = (at: number, length: number, scroll: number, pad: number, space: number) => {
    const original = (at + scroll) * view.zoom.value;
    const next = Math.max(pad, Math.min(original, pad + space - length * z));
    return next / z - at;
  };
  return {
    scrollX: keep(box.x, box.width, view.scrollX, left, width),
    scrollY: keep(box.y, box.height, view.scrollY, top, height),
    zoom: { value: z },
  };
}
