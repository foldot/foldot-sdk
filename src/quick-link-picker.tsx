import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { reviewQuickLinks } from './quick-link';

type Review = ReturnType<typeof reviewQuickLinks>;
const kindName = (kind: string) =>
  kind === 'rect' ? 'Rectangle' : kind === 'note' ? 'Sticky note' : kind[0].toUpperCase() + kind.slice(1);

export function QuickLinkPicker({
  review,
  destination,
  choose,
  error,
  submit,
  back,
  reload,
  enabled,
}: {
  review: Review;
  enabled: boolean;
  destination?: string;
  choose: (id?: string) => void;
  error?: string;
  submit: () => void;
  back: () => void;
  reload: () => void;
}) {
  const [query, search] = useState('');
  const batch = 40;
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const results = useMemo(() => {
    if (!query.trim()) return review.targets;
    const words = query.toLowerCase().trim().split(/\s+/u);
    return review.targets.filter((t) => {
      const text = [t.title, t.name, t.frame, t.kind, kindName(t.kind)].join(' ').toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [query, review]);
  useLayoutEffect(() => {
    if (results[0]?.id !== destination) choose(results[0]?.id);
  }, [results]);
  const stale = !review.current();
  const index = results.findIndex((t) => t.id === destination);
  const start = Math.floor(Math.max(0, index) / batch) * batch;
  const ready = enabled && !stale && index >= 0 && !error;
  const refresh = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (stale) refresh.current?.focus();
  }, [stale]);
  useLayoutEffect(() => {
    if (index === start) list.current?.scrollTo(0, 0);
    list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  }, [index, query]);
  return (
    <div
      className="pr-link-picker"
      role="group"
      aria-label="Connect to existing step"
      onKeyDown={(e) => {
        e.stopPropagation();
        if (!e.nativeEvent.isComposing && e.key === 'Escape') {
          e.preventDefault();
          back();
        }
      }}
    >
      {stale ? (
        <small role="alert">The board changed. Review the destinations again.</small>
      ) : (
        <>
          <input
            type="search"
            aria-label="Find existing step"
            role="combobox"
            aria-expanded={true}
            aria-controls={id}
            aria-autocomplete="list"
            aria-activedescendant={index >= 0 ? id + '-' + index : undefined}
            placeholder="Search steps or frames"
            maxLength={256}
            value={query}
            onChange={(e) => search(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'Enter') {
                e.preventDefault();
                if (ready && !e.repeat) submit();
              } else if (['ArrowDown', 'ArrowUp'].includes(e.key) && results.length) {
                e.preventDefault();
                const next =
                  (index + (e.key === 'ArrowUp' ? (index < 0 ? 0 : -1) : 1) + results.length) %
                  results.length;

                choose(results[next].id);
              }
            }}
          />
          <div
            ref={list}
            id={id}
            role="listbox"
            aria-label="Existing steps"
            style={{ maxHeight: Math.max(1, Math.min(3, results.length)) * 56 }}
          >
            {results.slice(start, start + batch).map((t, i) => (
              <div
                title={[t.title, t.frame, t.name].filter(Boolean).join(' · ')}
                role="option"
                id={id + '-' + (start + i)}
                key={t.id}
                aria-selected={t.id === destination}
                aria-setsize={results.length}
                aria-posinset={start + i + 1}
                onClick={() => choose(t.id)}
              >
                <span>{t.title}</span>
                <small>
                  {[
                    t.frame,
                    t.name !== t.title ? t.name : '',
                    kindName(t.kind),
                    Math.round(t.x) + ', ' + Math.round(t.y),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </div>
            ))}
          </div>
          {results.length > batch && (
            <div className="pr-link-pages">
              <button type="button" disabled={!start} onClick={() => choose(results[start - batch].id)}>
                Previous
              </button>
              <button
                type="button"
                disabled={start + batch >= results.length}
                onClick={() => choose(results[start + batch].id)}
              >
                Next
              </button>
            </div>
          )}
          {error ? (
            <small role="alert">{error}</small>
          ) : (
            <small role="status">
              {!results.length
                ? review.targets.length
                  ? 'No matching steps'
                  : 'No other available steps on this page'
                : results.length === 1
                  ? '1 matching step'
                  : index + 1 + ' of ' + results.length + ' · ↑ ↓ to preview'}
            </small>
          )}
        </>
      )}
      <div>
        <button type="button" onClick={back}>
          Back
        </button>
        {stale ? (
          <button ref={refresh} type="button" onClick={reload}>
            Refresh
          </button>
        ) : (
          <button type="button" disabled={!ready} onClick={submit}>
            Connect
          </button>
        )}
      </div>
    </div>
  );
}
