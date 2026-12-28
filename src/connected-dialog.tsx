import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpLeft, ChevronDown, Network, Route, Waypoints, X } from 'kubai-icons-react/line';
import type { Board, Shape } from './model';
import { connectionIndex, type ConnectedSelection, type ConnectionScope } from './connected-selection';
import { renderVector } from './scene';
import type { diagramPaths } from './connector';
import { shortcutLabel } from './controls';

export const connectionScopes = [
  { id: 'all', label: 'Entire flow', icon: Network, key: 'C', tip: 'Follow connectors in either direction.' },
  {
    id: 'upstream',
    label: 'Upstream',
    icon: ArrowUpLeft,
    key: 'U',
    tip: 'Follow incoming connectors back to earlier steps.',
  },
  {
    id: 'downstream',
    label: 'Downstream',
    icon: ArrowDownRight,
    key: 'D',
    tip: 'Follow outgoing connectors to later steps.',
  },
  {
    id: 'neighbors',
    label: 'One hop',
    icon: Waypoints,
    key: 'H',
    tip: 'Include only direct neighbors and the links to them.',
  },
  {
    id: 'between',
    label: 'Shortest paths',
    icon: Route,
    key: 'B',
    tip: 'Keep every shortest path in either direction.',
  },
] as const;
type Mode = (typeof connectionScopes)[number];

function title(s: Shape) {
  const label = s.text.trim() || s.name?.trim() || s.kind;
  return Array.from(label.replace(/\s+/gu, ' ')).slice(0, 68).join('');
}
export function ConnectedDialog({
  board,
  seeds,
  initial,
  world,
  routes,
  close,
  apply,
}: {
  board: Board;
  seeds: string[];
  initial: ConnectionScope;
  world: ReadonlyMap<string, Shape>;
  routes: ReturnType<typeof diagramPaths>;
  close: () => void;
  apply: (selection: ConnectedSelection, lines: boolean, zoom: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [revision, refresh] = useState(board.get);
  const [scope, setScope] = useState(initial);
  const [zoom, setZoom] = useState(false);
  const [end, setEnd] = useState(seeds[1] ?? '');
  const stale = board.get() !== revision;
  const graph = useMemo(() => connectionIndex(revision.shapes, seeds[0]), [revision, seeds]);
  const endpoints = scope === 'between';
  const choices = useMemo(
    () =>
      endpoints && seeds.length === 1
        ? graph.select(seeds, 'all').ids.filter((id) => !seeds.includes(id))
        : [],
    [endpoints, graph, seeds],
  );
  const ready = !stale && seeds.every((id) => graph.steps.has(id) && world.has(id));
  const selection = useMemo(
    () => (ready ? graph.select(endpoints ? [seeds[0], end] : seeds, scope) : { ids: [], wires: [] }),
    [graph, scope, endpoints, end, seeds, ready],
  );
  const { ids, wires } = selection;
  const preview = useMemo(() => {
    if (!wires.length || ids.length + wires.length > 600 || ids.some((id) => !world.has(id))) return;
    const lines = new Set(wires);
    const localRoutes = new Map([...routes].filter(([id]) => lines.has(id)));
    const shapes = ids.map((id) => ({ ...world.get(id)!, parent: undefined }));
    const links = revision.shapes.filter((s) => lines.has(s.id));
    const svg = renderVector([...shapes, ...links], localRoutes).svg;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }, [revision, world, routes, ids, wires]);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  const current = connectionScopes.find((x) => x.id === scope)!;
  const hint = stale
    ? 'The board changed. Refresh before selecting.'
    : !ready
      ? 'The original steps are no longer available.'
      : endpoints && seeds.length === 1 && !choices.length
        ? 'No other steps are connected.'
        : endpoints && !end
          ? 'Choose a second step.'
          : !wires.length
            ? endpoints
              ? 'No path connects these steps.'
              : 'No other steps in this direction.'
            : current.tip;
  function choose(item: Mode) {
    if (item.id === 'between' && seeds.length > 2) return;
    setScope(item.id);
  }
  function commit(lines: boolean) {
    if (board.get() !== revision || !wires.length) return;
    apply(selection, lines, zoom);
  }
  return (
    <dialog
      ref={ref}
      className="pr-insert-step pr-connected"
      aria-label="Select connected"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing) return;
        if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey) {
          const option = connectionScopes.find((x) => 'Key' + x.key === e.code);
          if (option) {
            e.preventDefault();
            choose(option);
            if (option.id !== 'between' || seeds.length <= 2)
              ref.current?.querySelector<HTMLButtonElement>('[data-scope="' + option.id + '"]')?.focus();
          }
        }
      }}
    >
      <header>
        <h2>Select connected</h2>
        <button type="button" onClick={close} title="Close · Esc" aria-label="Close connected selection">
          <X trigger="auto" />
        </button>
      </header>
      <div className="pr-step-body">
        <div role="group" aria-label="Connection scope" className="pr-connection-scopes">
          {connectionScopes.map((item) => (
            <button
              type="button"
              key={item.id}
              data-scope={item.id}
              aria-pressed={item === current}
              disabled={item.id === 'between' && seeds.length > 2}
              title={
                item.id === 'between' && seeds.length > 2
                  ? 'Select one or two steps'
                  : item.tip + ' · ' + shortcutLabel('Alt Shift ' + item.key)
              }
              onClick={(e) => {
                e.currentTarget.focus({ preventScroll: true });
                choose(item);
              }}
              onKeyDown={(e) => {
                if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key))
                  return;
                const buttons = Array.from(
                  e.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
                );
                const index = buttons.indexOf(e.currentTarget);
                const offset = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
                e.preventDefault();
                const next =
                  e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? buttons.length - 1
                      : (index + offset + buttons.length) % buttons.length;
                buttons[next]?.click();
              }}
            >
              <item.icon aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>
        <div className="pr-connected-result">
          {endpoints && seeds.length === 1 && (
            <label className="pr-step-name">
              Connect to
              <span className="pr-existing-choice">
                <select
                  aria-label="Connect to"
                  value={choices.includes(end) ? end : ''}
                  disabled={stale || !choices.length}
                  onChange={(e) => setEnd(e.target.value)}
                >
                  <option value="" disabled>
                    Choose a step
                  </option>
                  {choices.map((id, i) => (
                    <option key={id} value={id}>
                      {i + 1} · {title(graph.steps.get(id)!)}
                    </option>
                  ))}
                </select>
                <ChevronDown trigger="parent" aria-hidden="true" />
              </span>
            </label>
          )}
          <div className="pr-step-picture">
            {preview ? (
              <img alt="Connected steps and their wires" src={preview} />
            ) : (
              <p>
                {stale
                  ? 'Preview paused'
                  : wires.length
                    ? 'Too many objects to preview. The full selection is available.'
                    : 'No preview'}
              </p>
            )}
          </div>
          <div role="status" className="pr-connected-summary">
            <strong>
              {ids.length} {ids.length === 1 ? 'step' : 'steps'} · {wires.length}{' '}
              {wires.length === 1 ? 'connector' : 'connectors'}
              {selection.distance !== undefined
                ? ' · ' + selection.distance + (selection.distance === 1 ? ' hop' : ' hops')
                : ''}
            </strong>
            <p>{hint}</p>
          </div>
        </div>
        <label className="pr-connected-zoom">
          <input type="checkbox" checked={zoom} onChange={(e) => setZoom(e.target.checked)} />
          Zoom to selection
        </label>
        <p className="pr-connected-note">
          Skips hidden, locked and grouped steps. Follows diagram connectors only.
        </p>
      </div>
      <footer>
        {stale ? (
          <button type="submit" onClick={() => refresh(board.get())}>
            Refresh preview
          </button>
        ) : (
          <>
            <button type="button" disabled={!wires.length} onClick={() => commit(true)}>
              Select connectors
            </button>
            <button type="submit" disabled={!wires.length} onClick={() => commit(false)}>
              Select steps
            </button>
          </>
        )}
      </footer>
    </dialog>
  );
}
