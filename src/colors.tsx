import { useState } from 'react';
import { frameColorMode, type Board, type Shape } from './model';
export function Colors({ board, item }: { board: Board; item: Shape }) {
  const [name, change] = useState('');
  const styles = board.get().styles ?? [];
  const current = styles.find((c) => c.id === item.style);
  const fill = item.kind === 'text' ? item.ink : item.fill;
  const modes = board.get().colorModes ?? [];
  const items = new Map(board.get().shapes.map((s) => [s.id, s]));
  const scope = frameColorMode(item, items);
  const mode = modes.find((m) => m.id === scope);
  const users = current
    ? board.query({ style: current.id }).filter((s) => {
        const assigned = frameColorMode(s, items);
        if (scope) return assigned === scope;
        const mode = modes.find((m) => m.id === assigned);
        return !mode || !Object.hasOwn(mode.values, current.id);
      }).length
    : 0;
  return (
    <>
      <hr />
      <b>Color styles</b>
      {styles.length > 0 && (
        <select
          aria-label="Color style"
          value={current?.id ?? ''}
          onChange={(e) => board.update(item.id, { style: e.target.value || undefined, outline: false })}
        >
          <option value="">Independent</option>
          {styles.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      )}
      {current && (
        <>
          <small>
            {mode ? 'Editing ' + mode.name + ' updates' : 'Editing this color updates'} {users} linked{' '}
            {users === 1 ? 'object' : 'objects'} across pages.
          </small>
          <button onClick={() => board.update(item.id, { style: undefined })}>Detach color</button>
          <button onClick={() => board.removeColor(current.id)}>Remove style from board</button>
        </>
      )}
      <form
        className="pr-color-create"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && styles.length < 1000) {
            board.saveColor(name, fill, [item.id]);
            change('');
          }
        }}
      >
        <input
          placeholder="Name this color"
          aria-label="Color style name"
          maxLength={100}
          value={name}
          onChange={(e) => change(e.target.value)}
        />
        <button disabled={!name.trim() || styles.length >= 1000}>Save color</button>
      </form>
    </>
  );
}

export function ColorModes({ board, selection }: { board: Board; selection: readonly Shape[] }) {
  const [name, change] = useState('');
  const [rename, renaming] = useState(false);
  const [confirm, remove] = useState(false);
  const [filter, search] = useState('');
  const [limit, more] = useState(12);
  const [error, report] = useState('');
  const modes = board.get().colorModes ?? [];
  const frames = selection.map((s) => s.id);
  const id = selection[0].colorMode;
  const mixed = selection.some((s) => s.colorMode !== id);
  const mode = mixed ? undefined : modes.find((m) => m.id === id);
  const palette = board.get().styles ?? [];
  const matches = palette
    .filter((s) => s.name.toLowerCase().includes(filter.trim().toLowerCase()))
    .sort(
      (a, b) =>
        Number(!!mode && Object.hasOwn(mode.values, b.id)) -
          Number(!!mode && Object.hasOwn(mode.values, a.id)) || a.name.localeCompare(b.name),
    );
  const run = (action: () => void) => {
    try {
      action();
      report('');
      remove(false);
      renaming(false);
      change('');
    } catch (e) {
      report(e instanceof Error ? e.message : 'Unable to update this mode.');
    }
  };
  return (
    <div className="pr-modes">
      <b>Color mode</b>
      <select
        aria-label="Color mode"
        value={mixed ? '/mixed' : (id ?? '')}
        onChange={(e) => run(() => board.applyColorMode(e.target.value || undefined, frames))}
      >
        {mixed && (
          <option value="/mixed" disabled>
            Mixed modes
          </option>
        )}
        <option value="">{selection.some((s) => s.parent) ? 'Inherit' : 'Base colors'}</option>
        {modes.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
      {mode && (
        <>
          <small>Changes apply to all frames using {mode.name}. Unset values follow base colors.</small>
          {palette.length > 8 && (
            <input
              type="search"
              aria-label="Filter mode colors"
              placeholder="Find color"
              value={filter}
              onChange={(e) => {
                search(e.target.value);
                more(12);
              }}
            />
          )}
          {matches.slice(0, limit).map((s) => {
            const custom = Object.hasOwn(mode.values, s.id);
            const value = custom ? mode.values[s.id] : s.fill;
            return (
              <div className="pr-mode-row" key={s.id}>
                <label>
                  <input
                    aria-label={'Mode color ' + s.name}
                    type="color"
                    value={value}
                    onChange={(e) => board.setModeColor(mode.id, s.id, e.target.value)}
                  />
                  <span>
                    {s.name}
                    <small>{value.toUpperCase()}</small>
                  </span>
                </label>
                {custom ? (
                  <button
                    aria-label={'Reset ' + s.name}
                    onClick={() => board.setModeColor(mode.id, s.id, undefined)}
                  >
                    Reset
                  </button>
                ) : (
                  <small>Base</small>
                )}
              </div>
            );
          })}
          {!palette.length && <small>Save a named color in Color styles to edit it here.</small>}
          {matches.length > limit && <button onClick={() => more(limit + 12)}>More colors</button>}
          {confirm ? (
            <>
              <small>Remove {mode.name} from all frames? They will use inherited or base colors.</small>
              <div className="pr-inspect-grid">
                <button onClick={() => remove(false)}>Cancel</button>
                <button onClick={() => run(() => board.removeColorMode(mode.id))}>Remove</button>
              </div>
            </>
          ) : (
            <div className="pr-inspect-grid">
              <button
                onClick={() => {
                  renaming(!rename);
                  change(rename ? '' : mode.name);
                }}
              >
                {rename ? 'Cancel' : 'Rename mode'}
              </button>
              <button onClick={() => remove(true)}>Delete mode</button>
            </div>
          )}
        </>
      )}
      <form
        className="pr-color-create"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          if (rename && mode) run(() => board.renameColorMode(mode.id, name));
          else run(() => board.createColorMode(name, frames, mode?.id));
        }}
      >
        <input
          aria-label="Mode name"
          maxLength={80}
          value={name}
          onChange={(e) => change(e.target.value)}
          placeholder="Mode name"
        />
        <button disabled={!name.trim() || (!rename && modes.length >= 100)}>
          {mode ? (rename ? 'Rename' : 'Duplicate') : 'New mode'}
        </button>
      </form>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
