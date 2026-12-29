import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Layers, X, CircleAlert, Move, Undo2, Check } from 'kubai-icons-react/line';
import { firstSheet, type Board, type Shape } from './model';
import { reviewDesignLayers, type DesignChange } from './design-changes';
import { frameScene, projectScene, vector } from './scene';

type Highlight = ReturnType<Plan['preview']>['highlights'][number];

function overlay({ outline, regions, x, y, placed }: Highlight) {
  const path = (rings: Highlight['outline']) =>
    rings.flatMap((p) => p.map((r) => 'M' + r.map(([x, y]) => x + ' ' + y).join('L') + 'Z')).join(' ');
  const color = placed ? '#00796d' : '#bb430a';
  return `<g transform="translate(${x} ${y})" pointer-events="none">
    <path d="${path(outline)}" stroke="${color}" stroke-width="1.5" stroke-dasharray="${placed ? 'none' : '5 3'}" vector-effect="non-scaling-stroke" fill="${color}" fill-opacity="0.07" fill-rule="evenodd"/>
    <path d="${path(regions)}" fill="#ee651a" fill-opacity="0.32" fill-rule="evenodd"/>
  </g>`;
}

export function ScreenPreview({
  label,
  items,
  screen,
  highlight,
}: {
  label: string;
  items: Shape[];
  screen: Shape;
  highlight?: Highlight;
}) {
  const url = useMemo(() => {
    const visible = frameScene(projectScene(items), screen).map((s) =>
      s.kind === 'wire' ? s : { ...s, to: undefined, interaction: undefined, condition: undefined },
    );
    const svg = vector(visible, screen).svg;
    const annotated = highlight
      ? svg.slice(0, svg.lastIndexOf('</svg>')) + overlay(highlight) + '</svg>'
      : svg;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(annotated);
  }, [items, screen, highlight]);
  return (
    <figure>
      <figcaption>
        {label}
        {highlight && (
          <span className="pr-review-key" data-placed={highlight.placed}>
            {highlight.placed ? 'New position' : 'Conflict'}
          </span>
        )}
      </figcaption>
      <img alt={label + ' · ' + screen.text} src={url} />
    </figure>
  );
}

type Plan = ReturnType<typeof reviewDesignLayers>;
const verbs = { add: 'Add', move: 'Move', remove: 'Remove' };

function Decisions({
  plan,
  initial,
  screens,
  board,
  done,
}: {
  plan: Plan;
  initial: string;
  screens: Shape[];
  board: Board;
  done: (n: number) => void;
}) {
  const [active, focus] = useState(initial);
  const [all, batch] = useState(false);
  const [chosen, setChosen] = useState(() => new Set(plan.selected));
  const [placed, place] = useState(() => new Set<string>());
  const pair = useRef<HTMLDivElement>(null);
  const [inspected, inspect] = useState<string>();
  const [noSpace, miss] = useState<string>();
  const [kept, keep] = useState(() => new Set<string>());
  const [error, warn] = useState('');
  const current = screens.find((s) => s.id === active)!;
  const pages = board.get().pages ?? [firstSheet];
  const group = plan.changes.filter((c) => c.screen === active);
  const targets = plan.changes.filter((c) => all || c.screen === active);
  const selected = targets.filter((c) => chosen.has(c.id)).map((c) => c.id);
  const retained = targets.filter((c) => kept.has(c.id)).map((c) => c.id);
  const count = selected.length + retained.length;
  const view = useMemo(() => plan.preview(active, [...chosen], [...placed]), [plan, active, chosen, placed]);
  const highlight = view.highlights.find((v) => v.id === inspected) ?? view.highlights[0];
  function position(c: DesignChange) {
    inspect(c.id);
    miss(undefined);
    const next = new Set(placed);
    if (placed.has(c.id)) next.delete(c.id);
    else {
      if (!plan.suggest(c.id)) {
        miss(c.id);
        return;
      }
      change(c, true);
      next.add(c.id);
    }
    place(next);
    if (pair.current && pair.current.getBoundingClientRect().top < 0)
      pair.current.scrollIntoView({ block: 'nearest' });
  }
  function change(c: DesignChange, checked: boolean) {
    inspect(c.id);
    miss(undefined);
    const next = new Set(chosen);
    if (checked) {
      next.add(c.id);
      const local = new Set(kept);
      local.delete(c.id);
      keep(local);
    } else {
      next.delete(c.id);
      for (const row of plan.changes) if (row.requires && !next.has(row.requires)) next.delete(row.id);
    }
    if (!checked) place(new Set([...placed].filter((id) => next.has(id))));
    setChosen(next);
  }
  function apply() {
    try {
      done(plan.apply(selected, retained, [...placed]));
    } catch (e) {
      warn(e instanceof Error ? e.message : 'Unable to update these screens.');
    }
  }
  const removals = targets.filter((c) => c.kind === 'remove' && chosen.has(c.id)).length;
  return (
    <>
      <div className="pr-story-body" tabIndex={0} role="region" aria-label="Design changes">
        <div className="pr-structure-scope">
          <select aria-label="Review screen" value={active} onChange={(e) => focus(e.target.value)}>
            {screens.map((s, i) => (
              <option key={s.id} value={s.id}>
                {pages.find((p) => p.id === (s.page ?? firstSheet.id))?.name} /{' '}
                {s.text || 'Screen ' + (i + 1)}
              </option>
            ))}
          </select>
          {screens.length > 1 && (
            <label>
              <input type="checkbox" checked={all} onChange={(e) => batch(e.target.checked)} />
              Include all {screens.length} screens
            </label>
          )}
        </div>
        <div className="pr-structure-columns">
          <div ref={pair} className="pr-structure-pair">
            <ScreenPreview label="Before" items={view.before} screen={current} />
            <ScreenPreview label="After" items={view.after} screen={current} highlight={highlight} />
          </div>
          <div>
            <h3>Layers on {current.text || 'this screen'}</h3>
            {!group.length && <p>No layer changes on this screen.</p>}
            <ul>
              {group.map((c) => {
                const needsParent = c.requires && !chosen.has(c.requires);
                const point = placed.has(c.id) ? plan.suggest(c.id) : undefined;
                const label = verbs[c.kind] + ' ' + c.label;
                return (
                  <li
                    key={c.id}
                    data-inspecting={highlight?.id === c.id || undefined}
                    onFocus={() => inspect(c.id)}
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse') inspect(c.id);
                    }}
                  >
                    <label>
                      <input
                        type="checkbox"
                        aria-label={label}
                        checked={chosen.has(c.id)}
                        disabled={!!c.blocked || !!needsParent}
                        onChange={(e) => change(c, e.target.checked)}
                      />
                      <span>{label}</span>
                    </label>
                    <small>
                      {c.blocked
                        ? 'Keep · ' + c.blocked
                        : needsParent
                          ? 'Include the parent frame first'
                          : c.detail}
                    </small>
                    {point ? (
                      <small className="pr-space-found" aria-live="polite">
                        <Check trigger="parent" />
                        Local position · X {Math.round(point.x)}, Y {Math.round(point.y)}
                      </small>
                    ) : (
                      c.warning && (
                        <small className="pr-structure-warning">
                          <CircleAlert trigger="auto" />
                          {c.warning}
                        </small>
                      )
                    )}
                    {c.warning && c.kind !== 'remove' && !c.blocked && (
                      <button type="button" disabled={!!needsParent} onClick={() => position(c)}>
                        {point ? (
                          <>
                            <Undo2 trigger="auto" />
                            Use original position
                          </>
                        ) : (
                          <>
                            <Move trigger="auto" />
                            Find space
                          </>
                        )}
                      </button>
                    )}
                    {c.id === noSpace && (
                      <small role="alert">
                        No clear space found. Leave this layer unchecked or adjust the design.
                      </small>
                    )}
                    {c.kind === 'remove' && !c.blocked && (
                      <button
                        aria-pressed={kept.has(c.id)}
                        onClick={() => {
                          const local = new Set(kept);
                          if (local.has(c.id)) local.delete(c.id);
                          else {
                            local.add(c.id);
                            change(c, false);
                          }
                          keep(local);
                        }}
                      >
                        {kept.has(c.id) ? 'Keeping as local' : 'Keep as local'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        {all && (
          <div className="pr-structure-queue">
            {screens.map((s, i) => {
              const rows = targets.filter((c) => c.screen === s.id);
              const n = rows.filter((c) => chosen.has(c.id) || kept.has(c.id)).length;
              const alerts = rows.filter(
                (c) =>
                  c.blocked || (c.warning && !placed.has(c.id) && (c.kind !== 'remove' || chosen.has(c.id))),
              ).length;
              return (
                <button key={s.id} aria-pressed={active === s.id} onClick={() => focus(s.id)}>
                  {s.text || 'Screen ' + (i + 1)} · {n} selected{alerts > 0 && <CircleAlert trigger="auto" />}
                </button>
              );
            })}
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <footer>
        <p role="status">
          {count} selected · {all ? screens.length : 1} {all ? 'screens' : 'screen'}
          {removals > 0 ? ' · ' + removals + ' to remove' : ''}
        </p>
        <button onClick={() => done(0)}>Cancel</button>
        <button className="pr-story-apply" disabled={!count} onClick={apply}>
          Apply changes
        </button>
      </footer>
    </>
  );
}

export function DesignReview({
  board,
  frameId,
  done,
}: {
  board: Board;
  frameId: string;
  done: (n: number) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [revision, read] = useState(() => board.get());
  const stale = board.get() !== revision;
  const review = useMemo(() => {
    const items = revision.shapes;
    const f = items.find((s) => s.id === frameId);
    if (!f || f.hidden || f.parent) return;
    const design = f.instanceOf ?? f.id;
    const screens = items.filter(
      (s) => s.kind === 'frame' && !s.parent && !s.hidden && s.instanceOf === design,
    );
    if (!screens.length || !items.some((s) => s.id === design && !s.hidden && !s.parent)) return;
    try {
      return {
        initial: screens.some((s) => s.id === frameId) ? frameId : screens[0].id,
        screens,
        plan: reviewDesignLayers(
          board,
          screens.map((s) => s.id),
        ),
      };
    } catch {
      return;
    }
  }, [revision, board, frameId]);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="pr-story-review pr-structure"
      aria-label="Review design layers"
      onCancel={() => done(0)}
      onClick={(e) => {
        if (e.target === e.currentTarget) done(0);
      }}
      onKeyDown={(e) => e.stopPropagation()}
      onPaste={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
      onCopy={(e) => e.stopPropagation()}
    >
      <header>
        <span className="pr-story-icon">
          <Layers trigger="auto" />
        </span>
        <div>
          <h2>Review design layers</h2>
          <p>Find space for conflicts before applying. Removals are off by default.</p>
        </div>
        <button aria-label="Close layer review" onClick={() => done(0)}>
          <X trigger="auto" />
        </button>
      </header>
      {stale || !review ? (
        <>
          <div className="pr-story-body">
            <p role="status">
              {stale
                ? 'The board changed. Refresh to see the latest layers.'
                : 'Choose an available design and linked screens.'}
            </p>
          </div>
          <footer>
            <button onClick={() => done(0)}>Cancel</button>
            {stale && (
              <button className="pr-story-apply" onClick={() => read(board.get())}>
                Refresh preview
              </button>
            )}
          </footer>
        </>
      ) : (
        <Decisions {...review} board={board} done={done} />
      )}
    </dialog>
  );
}
