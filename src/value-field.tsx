import type { BooleanLabels, VariableValue } from './contract';
export function ValueField({
  label,
  value,
  commit,
  labels,
}: {
  label: string;
  value: VariableValue;
  commit: (v: VariableValue) => void;
  labels?: BooleanLabels;
}) {
  if (typeof value === 'boolean')
    return (
      <label>
        {label}
        <select aria-label={label} value={String(value)} onChange={(e) => commit(e.target.value === 'true')}>
          <option value="true">{labels?.on ?? 'True'}</option>
          <option value="false">{labels?.off ?? 'False'}</option>
        </select>
      </label>
    );
  return (
    <label>
      {label}
      <input
        aria-label={label}
        key={JSON.stringify(value)}
        type={typeof value === 'number' ? 'number' : 'text'}
        step="any"
        maxLength={256}
        defaultValue={value}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Escape') {
            e.stopPropagation();
            e.currentTarget.value = String(value);
            e.currentTarget.blur();
          }
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        onBlur={(e) => {
          const el = e.currentTarget;
          const next = typeof value === 'number' ? el.valueAsNumber : el.value;
          if (typeof next === 'number' && (!Number.isFinite(next) || Math.abs(next) >= 1e8)) {
            el.value = String(value);
            return;
          }
          if (next !== value) commit(next);
        }}
      />
    </label>
  );
}
