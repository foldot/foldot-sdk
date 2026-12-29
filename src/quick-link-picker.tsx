import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { connectionSides, type ConnectionSide, type ConnectionPort, type Shape } from './contract';
import { ChevronDown, ChevronLeft, ChevronRight } from 'kubai-icons-react/line';
import { dashChoices, Sample } from './line-settings';
import { routes } from './route-controls';
import type { FlowLineStyle } from './wire-style';
import type { reviewQuickLinks } from './quick-link';

type Review = ReturnType<typeof reviewQuickLinks>;
export type QuickLinkRoute = FlowLineStyle & {
  fromPort?: ConnectionPort;
  toPort?: ConnectionPort;
  routing: NonNullable<Shape['routing']>;
};
const pathNames = { curve: 'Bézier', straight: 'Straight', elbow: 'Elbow' };
const kindName = (kind: string) =>
  kind === 'rect' ? 'Rectangle' : kind === 'note' ? 'Sticky note' : kind[0].toUpperCase() + kind.slice(1);

export function lineShortcut(e: React.KeyboardEvent, current: Shape['dash']) {
  if (e.nativeEvent.isComposing || !e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
  if (e.code === 'Digit1') return { routing: 'straight' } as const;
  if (e.code === 'Digit2') return { routing: 'curve' } as const;
  if (e.code === 'Digit3') return { routing: 'elbow' } as const;
  if (e.code !== 'Digit4') return;
  const index = dashChoices.findIndex(([dash]) => dash === (current ?? 'solid'));
  return { dash: dashChoices[(index + 1) % dashChoices.length][0] };
}

export function QuickPattern({
  value = 'solid',
  change,
  restore,
  reset,
  swap,
}: {
  value: Shape['dash'];
  change: (dash: Shape['dash']) => void;
  restore?: () => void;
  reset?: () => void;
  swap?: () => void;
}) {
  const label = dashChoices.find(([dash]) => dash === value)?.[1];
  return (
    <span className="pr-quick-pattern" title={'Line pattern · ' + label + ' · Alt 4'}>
      <Sample dash={value} color="currentColor" width={36} />
      <ChevronDown trigger="parent" aria-hidden="true" />
      <select
        aria-label="Line pattern"
        aria-keyshortcuts={restore ? 'Alt+4 Alt+0 Alt+8 Alt+9' : reset ? 'Alt+4 Alt+0 Alt+9' : 'Alt+4'}
        value={value}
        onChange={(e) => {
          const choice = e.currentTarget.value;
          if (choice === 'reset') reset?.();
          else if (choice === 'match') restore?.();
          else if (choice === 'swap') swap?.();
          else change(choice as Shape['dash']);
        }}
      >
        {dashChoices.map(([dash, name]) => (
          <option value={dash} key={dash}>
            {name}
          </option>
        ))}
        {reset && (
          <optgroup label="Line style">
            {swap && <option value="swap">Swap tips</option>}
            <option value="reset">Reset line style</option>
            {restore && <option value="match">Match incoming line</option>}
          </optgroup>
        )}
      </select>
    </span>
  );
}

export function QuickPath({
  value,
  change,
}: {
  value: QuickLinkRoute['routing'];
  change: (routing: QuickLinkRoute['routing']) => void;
}) {
  return (
    <select
      aria-label="Connector path"
      aria-keyshortcuts="Alt+1 Alt+2 Alt+3"
      title="Straight · Alt 1, Bézier · Alt 2, Elbow · Alt 3"
      value={value}
      onChange={(e) => change(e.currentTarget.value as QuickLinkRoute['routing'])}
    >
      {routes.map((route) => (
        <option key={route} value={route}>
          {pathNames[route]}
        </option>
      ))}
    </select>
  );
}

export function QuickLinkPicker({
  review,
  editPoint,
  route,
  changeRoute,
  destination,
  choose,
  error,
  labelErrorId,
  submit,
  back,
  reload,
  enabled,
}: {
  review: Review;
  editPoint: (end: 'fromPort' | 'toPort') => void;
  route: QuickLinkRoute;
  changeRoute: (route: QuickLinkRoute) => void;
  enabled: boolean;
  destination?: string;
  choose: (id?: string) => void;
  error?: string;
  labelErrorId?: string;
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
      data-stale={stale || undefined}
      role="group"
      aria-label="Connect to existing step"
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing) return;
        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
          e.preventDefault();
          if (ready && !e.repeat) submit();
        } else if (e.key === 'Escape') {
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
              if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey) return;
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
          <div className="pr-link-results">
            {results.length > batch && (
              <button
                type="button"
                aria-label="Previous"
                title="Previous results"
                disabled={!start}
                onClick={() => choose(results[start - batch].id)}
              >
                <ChevronLeft trigger="parent" />
              </button>
            )}
            <div
              ref={list}
              id={id}
              role="listbox"
              aria-label="Existing steps"
              style={{ maxHeight: Math.max(1, Math.min(3, results.length - start)) * 56 }}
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
              <button
                type="button"
                aria-label="Next"
                title="Next results"
                disabled={start + batch >= results.length}
                onClick={() => choose(results[start + batch].id)}
              >
                <ChevronRight trigger="parent" />
              </button>
            )}
          </div>
          {results.length > 0 && (
            <div className="pr-link-route" role="group" aria-label="Connector settings">
              {(['fromPort', 'toPort'] as const).map((key) => (
                <label key={key}>
                  {key === 'fromPort' ? 'Start' : 'End'}
                  <select
                    aria-label={key === 'fromPort' ? 'Start side' : 'End side'}
                    aria-keyshortcuts={key === 'fromPort' ? 'Alt+5' : 'Alt+6'}
                    value={typeof route[key] === 'object' ? 'point' : String(route[key] ?? '')}
                    onChange={(e) => {
                      const value = e.currentTarget.value;
                      if (value === 'custom') editPoint(key);
                      else
                        changeRoute({ ...route, [key]: (value || undefined) as ConnectionSide | undefined });
                    }}
                  >
                    <option value="">Auto</option>
                    {connectionSides.map((side) => (
                      <option key={side} value={side}>
                        {side[0].toUpperCase() + side.slice(1)}
                      </option>
                    ))}
                    {typeof route[key] === 'object' && (
                      <option value="point" disabled>
                        Point
                      </option>
                    )}
                    <option value="custom" disabled={!enabled}>
                      {typeof route[key] === 'object' ? 'Edit point…' : 'Custom…'}
                    </option>
                  </select>
                </label>
              ))}
              <label>
                Path
                <QuickPath value={route.routing} change={(routing) => changeRoute({ ...route, routing })} />
              </label>
            </div>
          )}
          {labelErrorId ? (
            <small id={labelErrorId} role="alert">
              Use 25 characters or fewer.
            </small>
          ) : error ? (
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
          <button
            type="button"
            aria-keyshortcuts="Control+Enter Meta+Enter"
            disabled={!ready}
            onClick={submit}
          >
            Connect
          </button>
        )}
      </div>
    </div>
  );
}
