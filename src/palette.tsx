import { useRef, useState, useLayoutEffect } from 'react';
import { shortcutLabel } from './controls';
import { Search } from 'kubai-icons-react/line';
export type QuickAction = {
  label: string;
  hint?: string;
  swatch?: string;
  run: () => void;
  disabled?: boolean;
};
export function Palette({
  actions,
  close,
  title = 'Quick actions',
  prompt = 'Find tools and actions',
}: {
  actions: QuickAction[];
  close: () => void;
  title?: string;
  prompt?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, search] = useState('');
  const [index, highlight] = useState(0);
  const matches = actions.filter(
    (a) =>
      !a.disabled &&
      query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((word) => a.label.toLowerCase().includes(word)),
  );
  const active = Math.min(index, matches.length - 1);
  useLayoutEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useLayoutEffect(() => {
    dialog.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  }, [active, query]);
  function choose(a: QuickAction) {
    close();
    a.run();
  }
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className="pr-quick-actions"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing || !matches.length) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          choose(matches[active]);
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          highlight((active + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
        }
      }}
    >
      <label>
        <Search trigger="auto" size={18} />
        <input
          autoFocus
          placeholder={prompt + '…'}
          aria-label={prompt}
          value={query}
          onChange={(e) => {
            search(e.target.value);
            highlight(0);
          }}
        />
      </label>
      <div role="listbox" aria-label={title === 'Quick actions' ? 'Available actions' : title}>
        {matches.map((a, i) => (
          <button key={a.label + i} role="option" aria-selected={active === i} onClick={() => choose(a)}>
            {a.swatch ? (
              <span className="pr-layer-pick">
                <i aria-hidden="true" style={{ background: a.swatch }} />
                <span>{a.label}</span>
              </span>
            ) : (
              a.label
            )}
            <kbd aria-hidden="true">{a.hint && shortcutLabel(a.hint)}</kbd>
          </button>
        ))}
        {!matches.length && <p>{title === 'Quick actions' ? 'No matching actions' : 'No matching layers'}</p>}
      </div>
    </dialog>
  );
}
