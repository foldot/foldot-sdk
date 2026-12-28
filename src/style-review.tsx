import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { X, Eye } from 'kubai-icons-react/line';
import type { Board } from './model';
import { firstSheet } from './contract';
import { appearanceLabels } from './screen-design';
import { appearanceValue, reviewScreenStyles } from './screen-styles';
import { ScreenPreview } from './design-review';
import { shortcutLabel } from './controls';

export function StyleReview({
  board,
  frameId,
  done,
}: {
  board: Board;
  frameId: string;
  done: (layers: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [base, refresh] = useState(board.get);
  const stale = board.get() !== base;
  const plan = useMemo(() => {
    if (stale) return;
    try {
      return reviewScreenStyles(board, frameId);
    } catch {
      return;
    }
  }, [board, frameId, base, stale]);
  const [active, focus] = useState(frameId);
  const [scope, filterScreen] = useState('');
  const [field, filterField] = useState('');
  const [selectedOnly, showSelected] = useState(false);
  const [chosen, choose] = useState(new Set<string>());
  const [limit, more] = useState(40);
  const [error, warn] = useState('');
  const changes = plan?.changes ?? [];
  const screens = plan?.screens ?? [];
  const fields = [...new Set(changes.map((c) => c.field))];
  const visible = changes.filter((c) =>
    selectedOnly ? chosen.has(c.id) : (!scope || scope === c.screen) && (!field || field === c.field),
  );
  const available = visible.filter((c) => !c.blocked);
  const selected = changes.filter((c) => chosen.has(c.id));
  const hidden = selected.length - visible.filter((c) => chosen.has(c.id)).length;
  const count = new Set(selected.map((c) => c.screen)).size;
  const grouped = new Map<string, typeof visible>();
  for (const row of visible.slice(0, limit)) {
    if (!grouped.has(row.screen)) grouped.set(row.screen, []);
    grouped.get(row.screen)!.push(row);
  }
  const current =
    screens.find(
      (s) =>
        s.id === (selectedOnly ? active : scope || active) &&
        (!visible.length || visible.some((c) => c.screen === s.id)),
    ) ??
    screens.find((s) => s.id === visible[0]?.screen) ??
    screens[0];
  const pair = useMemo(() => current && plan?.preview(current.id, [...chosen]), [current, plan, chosen]);
  const pages = new Map((base.pages ?? [firstSheet]).map((p) => [p.id, p.name]));
  const caption = (s: typeof current) =>
    (pages.get(s.page ?? firstSheet.id) ?? 'Page') + ' / ' + (s.text.trim() || 'Untitled screen');
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    const selector = stale ? '[data-refresh]' : plan?.changes.length ? 'select' : 'header button';
    dialog.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  }, [plan, stale]);
  function submit() {
    if (stale) {
      choose(new Set());
      showSelected(false);
      filterField('');
      filterScreen('');
      more(40);
      warn('');
      refresh(board.get());
      return;
    }
    if (!plan || !selected.length) return;
    try {
      done(plan.apply([...chosen]));
    } catch (e) {
      warn(e instanceof Error ? e.message : 'Could not reset these styles.');
    }
  }
  return (
    <dialog
      ref={dialog}
      className="pr-story-review pr-style-review"
      aria-label="Compare screen styles"
      onCancel={(e) => {
        e.preventDefault();
        done(0);
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
          e.preventDefault();
          if (!e.repeat && !e.nativeEvent.isComposing) submit();
        }
      }}
      onCopy={(e) => e.stopPropagation()}
      onPaste={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
    >
      <header>
        <div>
          <h2>Compare screen styles</h2>
          {plan && (
            <p>
              {plan.original.text || 'Design'} · {screens.length} linked{' '}
              {screens.length === 1 ? 'screen' : 'screens'}
            </p>
          )}
        </div>
        <button aria-label="Close style review" onClick={() => done(0)}>
          <X trigger="auto" />
        </button>
      </header>
      <div className="pr-story-body">
        {stale ? (
          <p role="alert">The board changed. Refresh to review the latest values and select again.</p>
        ) : !plan ? (
          <p role="alert">This design or its linked screens are unavailable.</p>
        ) : !changes.length ? (
          <p role="status">No local styles to reset on visible layers.</p>
        ) : (
          <>
            <div className="pr-style-filters">
              <select
                aria-label="Filter by screen"
                value={selectedOnly ? '' : scope}
                onChange={(e) => {
                  showSelected(false);
                  filterScreen(e.target.value);
                  more(40);
                }}
              >
                <option value="">All screens</option>
                {screens.map((s) => (
                  <option key={s.id} value={s.id}>
                    {caption(s)}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by property"
                value={selectedOnly ? '' : field}
                onChange={(e) => {
                  showSelected(false);
                  filterField(e.target.value);
                  more(40);
                }}
              >
                <option value="">All properties</option>
                {fields.map((key) => (
                  <option key={key} value={key}>
                    {appearanceLabels[key]}
                  </option>
                ))}
              </select>
            </div>
            <div className="pr-style-columns">
              {current && pair && (
                <div className="pr-style-preview">
                  <strong>{caption(current)}</strong>
                  <div className="pr-structure-pair">
                    <ScreenPreview label="Current" items={pair.before} screen={current} />
                    <ScreenPreview label="After reset" items={pair.after} screen={current} />
                  </div>
                </div>
              )}
              <div className="pr-style-options">
                <div className="pr-style-tools">
                  {selectedOnly ? (
                    <button
                      onClick={() => {
                        showSelected(false);
                        more(40);
                      }}
                    >
                      Back to matches
                    </button>
                  ) : (
                    <button
                      disabled={!available.length}
                      onClick={() => choose(new Set([...chosen, ...available.map((c) => c.id)]))}
                    >
                      Select matches ({available.length})
                    </button>
                  )}
                  <button
                    disabled={!chosen.size}
                    onClick={() => {
                      choose(new Set());
                      showSelected(false);
                    }}
                  >
                    Clear all
                  </button>
                </div>
                {!visible.length && <p role="status">No local styles match these filters.</p>}
                {screens.map((screen) => {
                  const rows = grouped.get(screen.id);
                  if (!rows) return null;
                  return (
                    <section key={screen.id} aria-label={caption(screen)}>
                      <button
                        className="pr-style-screen"
                        aria-pressed={screen === current}
                        onClick={() => {
                        focus(screen.id);
                        const preview = dialog.current?.querySelector('.pr-style-preview');
                        if (preview && getComputedStyle(preview).position === 'static')
                          preview.scrollIntoView({ block: 'nearest' });
                      }}
                      >
                        <Eye trigger="auto" aria-hidden="true" />
                        <span>{caption(screen)}</span>
                      </button>
                      {rows.map((row) => (
                        <label key={row.id} data-checked={chosen.has(row.id) || undefined}>
                          <input
                            type="checkbox"
                            disabled={!!row.blocked}
                            checked={chosen.has(row.id)}
                            onFocus={() => focus(row.screen)}
                            onChange={(e) => {
                              const next = new Set(chosen);
                              if (e.target.checked) next.add(row.id);
                              else next.delete(row.id);
                              if (!next.size) showSelected(false);
                              choose(next);
                              focus(row.screen);
                            }}
                          />
                          <span>
                            <b>{row.label}</b> · {appearanceLabels[row.field]}
                            <small>
                              {appearanceValue(row.field, row.current)} →{' '}
                              {appearanceValue(row.field, row.design)}
                              {row.blocked ? ' · ' + row.blocked : ''}
                            </small>
                          </span>
                        </label>
                      ))}
                    </section>
                  );
                })}
                {visible.length > limit && <button onClick={() => more(limit + 40)}>Show more</button>}
              </div>
            </div>
            {error && <p role="alert">{error}</p>}
          </>
        )}
      </div>
      <footer>
        {!!plan?.changes.length && (
          <p role="status">
            {selected.length} selected · {count} {count === 1 ? 'screen' : 'screens'}
            {hidden ? ' · ' + hidden + ' outside filter' : ''}
          </p>
        )}
        {!!plan?.changes.length && (
          <button
            className="pr-style-selected"
            disabled={!chosen.size}
            aria-pressed={selectedOnly}
            onClick={() => {
              showSelected(!selectedOnly);
              more(40);
              dialog.current?.querySelector('.pr-story-body')?.scrollTo(0, 0);
            }}
          >
            Selected only
          </button>
        )}
        <button onClick={() => done(0)}>Cancel</button>
        {stale ? (
          <button className="pr-story-apply" data-refresh="" onClick={submit}>
            Refresh preview
          </button>
        ) : (
          !!plan?.changes.length && (
            <button
              className="pr-story-apply"
              disabled={!selected.length}
              onClick={submit}
              title={shortcutLabel('Ctrl Enter')}
            >
              Reset styles
            </button>
          )
        )}
      </footer>
    </dialog>
  );
}
