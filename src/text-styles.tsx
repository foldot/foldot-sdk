import { useState } from 'react';
import type { Board, Shape } from './model';

export function TextStylePicker({ board, items }: { board: Board; items: readonly Shape[] }) {
  const styles = board.get().textStyles ?? [];
  if (!styles.length) return null;
  const value = items[0]?.textStyle;
  const mixed = items.some((s) => s.textStyle !== value);
  return (
    <select
      aria-label="Text style"
      value={mixed ? '/mixed' : (value ?? '')}
      onChange={(e) =>
        board.applyTextStyle(
          e.target.value || undefined,
          items.map((item) => item.id),
        )
      }
    >
      {mixed && (
        <option disabled value="/mixed">
          Mixed styles
        </option>
      )}
      <option value="">Independent</option>
      {styles.map((t) => (
        <option key={t.id} value={t.id}>
          {t.name} · {t.size}
        </option>
      ))}
    </select>
  );
}
export function TextStyles({ board, item }: { board: Board; item: Shape }) {
  const [name, change] = useState('');
  const [rename, renaming] = useState<{ id: string; text: string }>();
  const [deleting, confirm] = useState<string>();
  const styles = board.get().textStyles ?? [];
  const current = styles.find((t) => t.id === item.textStyle);
  const count = current ? board.query({ textStyle: current.id }).length : 0;
  return (
    <>
      <hr />
      <b>Text styles</b>
      <TextStylePicker board={board} items={[item]} />
      {current && (
        <>
          <small>
            Typography changes update {count} linked {count === 1 ? 'object' : 'objects'} across pages.
          </small>
          {rename?.id === current.id ? (
            <form
              className="pr-color-create"
              onSubmit={(e) => {
                e.preventDefault();
                if (rename.text.trim()) board.renameTextStyle(current.id, rename.text);
                renaming(undefined);
              }}
            >
              <input
                aria-label="New style name"
                maxLength={100}
                autoFocus
                value={rename.text}
                onChange={(e) => renaming({ ...rename, text: e.target.value })}
              />
              <button disabled={!rename.text.trim()}>Rename</button>
            </form>
          ) : (
            <button onClick={() => renaming({ id: current.id, text: current.name })}>
              Rename text style
            </button>
          )}
          <button onClick={() => board.applyTextStyle(undefined, [item.id])}>Detach text style</button>
          {deleting === current.id ? (
            <>
              <small>Remove {current.name} from the board? Linked objects will keep their appearance.</small>
              <div className="pr-inspect-grid">
                <button onClick={() => confirm(undefined)}>Cancel</button>
                <button
                  onClick={() => {
                    board.removeTextStyle(current.id);
                    confirm(undefined);
                  }}
                >
                  Remove style
                </button>
              </div>
            </>
          ) : (
            <button onClick={() => confirm(current.id)}>Remove text style</button>
          )}
        </>
      )}
      <form
        className="pr-color-create"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || styles.length >= 1000) return;
          board.saveTextStyle(name, item);
          change('');
          confirm(undefined);
        }}
      >
        <input
          aria-label="Text style name"
          placeholder="Name this style"
          maxLength={100}
          value={name}
          onChange={(e) => change(e.target.value)}
        />
        <button disabled={!name.trim() || styles.length >= 1000}>Save text style</button>
      </form>
    </>
  );
}
