import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Check, ChevronLeft, ChevronRight, Search, X } from 'kubai-icons-react/line';
import type { Shape } from './contract';

// Use the scoped frames supplied by the player. A lookup never broadens
// playback to include unrelated frames, overlays or hidden artwork.
export function screenTitles(frames: readonly Shape[], scene: readonly Shape[]) {
  const candidates = new Map<string, Shape>();
  for (const layer of scene) {
    if (
      !layer.parent ||
      layer.hidden ||
      layer.opacity === 0 ||
      layer.kind !== 'text' ||
      !layer.text.trim() ||
      layer.displayVariable
    )
      continue;
    if (layer.storySlot?.role === 'index' || /^\d+$/.test(layer.text.trim())) continue;
    const prior = candidates.get(layer.parent);
    if (
      !prior ||
      layer.storySlot?.role === 'title' ||
      (prior.storySlot?.role !== 'title' && layer.size > prior.size)
    )
      candidates.set(layer.parent, layer);
  }
  return frames.map((f) => candidates.get(f.id)?.text.trim() || f.text || 'Untitled screen');
}

const perPage = 8;
export function ScreenFinder({
  frames,
  scene,
  index,
  choose,
  restart,
  close,
}: {
  frames: readonly Shape[];
  scene: readonly Shape[];
  index: number;
  choose: (index: number) => void;
  restart?: () => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, search] = useState('');
  const [page, go] = useState(Math.floor(index / perPage));
  const titles = useMemo(() => screenTitles(frames, scene), [frames, scene]);
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    const number = /^#?\d+$/.test(term) ? Number(term.replace('#', '')) : undefined;
    return frames.flatMap((f, i) => {
      if (number !== undefined) return number === i + 1 ? [i] : [];
      return !term || titles[i].toLowerCase().includes(term) || f.text.toLowerCase().includes(term)
        ? [i]
        : [];
    });
  }, [frames, titles, query]);
  const pages = Math.ceil(matches.length / perPage);
  const current = Math.max(0, Math.min(page, pages - 1));
  const start = current * perPage;
  const visible = matches.slice(start, start + perPage);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    input.current?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    const list = ref.current?.querySelector('nav');
    if (list) list.scrollTop = 0;
  }, [current, query]);
  function visit(i: number) {
    close();
    choose(i);
  }
  return (
    <dialog
      ref={ref}
      className="pr-screen-finder"
      aria-label="Go to screen"
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing) {
          if (e.key === 'Enter') e.preventDefault();
          return;
        }
        const buttons = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('nav button') ?? []);
        const row = buttons.indexOf(e.target as HTMLButtonElement);
        if (e.key === 'Enter' && e.target === input.current) {
          e.preventDefault();
          if (visible.length) visit(visible[0]);
          return;
        }
        if (e.key === 'PageUp' || e.key === 'PageDown') {
          e.preventDefault();
          go(Math.max(0, Math.min(pages - 1, current + (e.key === 'PageUp' ? -1 : 1))));
          input.current?.focus();
          return;
        }
        if (
          (e.target === input.current || row >= 0) &&
          buttons.length &&
          ['ArrowDown', 'ArrowUp'].includes(e.key)
        ) {
          e.preventDefault();
          const next =
            row < 0
              ? e.key === 'ArrowDown'
                ? 0
                : buttons.length - 1
              : row + (e.key === 'ArrowDown' ? 1 : -1);
          (buttons[next] ?? input.current)?.focus();
        }
      }}
    >
      <header>
        <h2>Go to screen</h2>
        <button type="button" aria-label="Close screen finder" title="Close · Esc" onClick={close}>
          <X trigger="auto" />
        </button>
      </header>
      <label>
        <Search trigger="auto" aria-hidden="true" />
        <input
          ref={input}
          type="search"
          autoComplete="off"
          aria-label="Find a screen"
          placeholder="Screen number or title"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            go(0);
          }}
        />
      </label>
      <nav aria-label="Matching screens">
        {visible.map((i) => (
          <button
            type="button"
            key={frames[i].id}
            aria-current={index === i ? 'step' : undefined}
            onClick={() => visit(i)}
          >
            <b>{String(i + 1).padStart(2, '0')}</b>
            <span title={titles[i]}>{titles[i]}</span>
            {index === i && <Check trigger="parent" aria-hidden="true" />}
          </button>
        ))}
        {!visible.length && <p>No matching screens. Try another number or title.</p>}
      </nav>
      <footer>
        {restart && (
          <button
            type="button"
            aria-label="Restart prototype"
            title="Restart prototype"
            onClick={() => {
              close();
              restart();
            }}
          >
            <RotateCcw trigger="auto" />
          </button>
        )}
        <span role="status">
          {matches.length
            ? start + 1 + '–' + (start + visible.length) + ' of ' + matches.length
            : '0 results'}
        </span>
        <button
          type="button"
          aria-label="Previous results"
          title="Previous · Page Up"
          disabled={current === 0}
          onClick={() => go(current - 1)}
        >
          <ChevronLeft trigger="parent" />
        </button>
        <button
          type="button"
          aria-label="Next results"
          title="Next · Page Down"
          disabled={current + 1 >= pages}
          onClick={() => go(current + 1)}
        >
          <ChevronRight trigger="parent" />
        </button>
      </footer>
    </dialog>
  );
}
