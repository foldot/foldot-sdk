import { useState } from 'react';
import type { Board, Shape } from './model';
export function Colors({ board, item }: { board: Board; item: Shape }) {
  const [name, change] = useState('');
  const styles = board.get().styles ?? [];
  const current = styles.find((c) => c.id === item.style);
  const fill = item.kind === 'text' ? item.ink : item.fill;
  const users = current ? board.query({ style: current.id }).length : 0;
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
            Editing this color updates {users} linked {users === 1 ? 'object' : 'objects'} across pages.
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
