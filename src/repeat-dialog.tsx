import { LayersPlus as CopyPlus, Grid as Grid2X2, X } from 'kubai-icons-react/line';
import { useLayoutEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { Board } from './model';
import type { ConnectionRule } from './connections';
import { copyRoots, planCopies, type CopyStep } from './repeat-copies';
import { workspaceTone } from './theme';
import { canvasOverviewBounds } from './viewport';

const number = (s: string) => (s.trim() ? Number(s) : NaN);
const show = (value: number) => String(Number(value.toFixed(6)));

export function RepeatDialog({
  board,
  seeds,
  initial,
  theme,
  rule,
  close,
  applied,
}: {
  board: Board;
  seeds: string[];
  initial?: CopyStep;
  theme: 'light' | 'dark';
  rule?: ConnectionRule;
  close: () => void;
  applied: (sources: string[], sets: string[][], grid: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [revision, refresh] = useState(board.get);
  const [grid, arrange] = useState(false);
  const [count, many] = useState('3');
  const selected = useMemo(() => {
    const ids = new Set(seeds);
    return copyRoots(revision.shapes.filter((s) => ids.has(s.id)));
  }, [revision, seeds]);
  const tone = workspaceTone(selected, theme, 'auto', revision.paper);
  const [x, horizontal] = useState(() => show(initial?.dx ?? canvasOverviewBounds(selected).width + 24));
  const [y, vertical] = useState(() => show(initial?.dy ?? 0));
  const [degrees, turn] = useState(() => show(initial?.degrees ?? 0));
  const [cols, columns] = useState('2');
  const [gx, across] = useState('24'),
    [gy, down] = useState('24');
  const [error, warn] = useState('');
  const stale = board.get() !== revision;
  const plan = useMemo(() => {
    if (stale) return;
    const common = { count: number(count), rule };
    return planCopies(
      board,
      seeds,
      grid
        ? { ...common, mode: 'grid', columns: number(cols), columnGap: number(gx), rowGap: number(gy) }
        : { ...common, dx: number(x), dy: number(y), degrees: number(degrees) },
    );
  }, [board, seeds, revision, stale, count, grid, x, y, degrees, cols, gx, gy, rule]);
  const picture = useMemo(() => {
    if (!plan?.ok || plan.objectCount > 400) return;
    try {
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(plan.previewSVG());
    } catch {
      return;
    }
  }, [plan]);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLInputElement>('input')?.select();
    return () => el.close();
  }, []);
  const message = stale
    ? 'The board changed. Refresh before repeating.'
    : error || (plan && !plan.ok ? plan.reason : '');
  function field(
    label: string,
    value: string,
    set: Dispatch<SetStateAction<string>>,
    unit = '',
    min?: number,
  ) {
    return (
      <label>
        {label}
        <span>
          <input
            type="number"
            value={value}
            min={min}
            step={unit ? 'any' : 1}
            aria-label={label}
            inputMode={unit ? 'decimal' : 'numeric'}
            aria-invalid={
              !Number.isFinite(number(value)) ||
              (!unit && !Number.isInteger(number(value))) ||
              (min !== undefined && number(value) < min)
            }
            onChange={(e) => {
              set(e.currentTarget.value);
              warn('');
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
              e.preventDefault();
              const d = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1);
              set(show(Math.max(min ?? -Infinity, (Number(value) || 0) + d)));
              warn('');
            }}
          />
          {unit && <small>{unit}</small>}
        </span>
      </label>
    );
  }
  return (
    <dialog
      ref={ref}
      className="pr-insert-step pr-arrange pr-repeat"
      aria-label="Repeat copies"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => e.stopPropagation()}
      onPaste={(e) => e.stopPropagation()}
      onCopy={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (stale) {
            refresh(board.get());
            warn('');
            return;
          }
          if (!plan?.ok) return;
          const result = plan.apply();
          if (!result.ok) warn(result.reason);
          else applied(plan.sources, plan.sets, grid);
        }}
      >
        <header>
          <h2>Repeat copies</h2>
          <button type="button" aria-label="Close repeat copies" title="Close · Esc" onClick={close}>
            <X trigger="auto" />
          </button>
        </header>
        <div className="pr-step-body">
          <div className="pr-arrange-diagram">
            <div
              className="pr-step-picture"
              data-workspace={tone}
              style={{ backgroundColor: picture ? (revision.paper ?? 'var(--fd-ui-stage)') : undefined }}
            >
              {picture ? (
                <img src={picture} alt="Original and proposed copies" />
              ) : (
                <p>
                  {stale
                    ? 'Preview paused'
                    : plan?.ok
                      ? 'Large selection · see dimensions below'
                      : 'Check the copy settings.'}
                </p>
              )}
            </div>
            {plan?.ok && (
              <div className="pr-arrange-summary" role="status">
                <strong>
                  Original + {plan.count} {plan.count === 1 ? 'copy' : 'copies'}
                </strong>
                <span>
                  {show(plan.extent.width)} × {show(plan.extent.height)} px
                </span>
              </div>
            )}
            {plan?.ok && plan.overflow && (
              <p className="pr-copy-warning">Some copies extend past the frame edge.</p>
            )}
          </div>
          <div className="pr-arrange-settings">
            <div className="pr-copy-modes" role="group" aria-label="Repeat mode">
              <button
                type="button"
                aria-pressed={!grid}
                onClick={() => {
                  arrange(false);
                  warn('');
                }}
              >
                <CopyPlus trigger="auto" />
                Offset
              </button>
              <button
                type="button"
                aria-pressed={grid}
                onClick={() => {
                  arrange(true);
                  warn('');
                }}
              >
                <Grid2X2 trigger="auto" />
                Grid
              </button>
            </div>
            <div className="pr-arrange-gaps">
              {field('Copies', count, many, '', 1)}
              {grid ? (
                field('Columns', cols, columns, '', 1)
              ) : selected.length === 1 && !['frame', 'topic'].includes(selected[0].kind) ? (
                field('Rotation', degrees, turn, '°')
              ) : (
                <span />
              )}
              {grid ? field('Column gap', gx, across, 'px', 0) : field('X offset', x, horizontal, 'px')}
              {grid ? field('Row gap', gy, down, 'px', 0) : field('Y offset', y, vertical, 'px')}
            </div>
            <p>
              {grid
                ? 'The original stays in the first cell. Gaps use the visible edges.'
                : 'Each step starts at the previous copy. Negative offsets move left or up.'}
            </p>
          </div>
          {message && <p role="alert">{message}</p>}
        </div>
        <footer>
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button type="submit" disabled={!stale && !plan?.ok}>
            {stale ? 'Refresh preview' : 'Create copies'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
