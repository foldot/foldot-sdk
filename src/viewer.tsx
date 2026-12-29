import { Minus, Plus } from 'kubai-icons-react/line';
import { WorkspacePicker } from './controls';
import { useInterfaceTheme, useWorkspaceColor, type WorkspaceColor, type InterfaceTheme } from './theme';
import { Player } from './player';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useHoverLabels } from './hover-labels';
import { firstSheet, fromGraph, type DocumentData } from './contract';
import { projectScene, vector } from './scene';
import type { SyncStatus } from './sync';
export function watchBoard(
  endpoint: string,
  token: string,
  receive: (data: DocumentData) => void,
  status: (value: SyncStatus) => void,
) {
  let stopped = false,
    timer: number,
    socket: WebSocket;
  function open() {
    status('Connecting');
    const ws = (socket = new WebSocket(endpoint));
    ws.onopen = () => ws.send('view:' + token);
    ws.onmessage = (e) => {
      if (stopped) return;
      try {
        receive(fromGraph(JSON.parse(e.data)));
        status('Live');
      } catch {
        ws.close(4000);
      }
    };
    ws.onclose = (e) => {
      if (stopped) return;
      if ([1008, 4000].includes(e.code)) {
        status('Unavailable');
        return;
      }
      status('Offline');
      timer = window.setTimeout(open, 1800);
    };
  }
  open();
  return () => {
    stopped = true;
    clearTimeout(timer);
    socket.close();
  };
}

export function BoardViewer({
  theme: preference,
  workspaceColor,
  onWorkspaceColorChange,
  data,
  status,
  initialFlow,
}: {
  data: DocumentData;
  theme?: InterfaceTheme;
  workspaceColor?: WorkspaceColor;
  onWorkspaceColorChange?: (mode: WorkspaceColor) => void;
  status?: SyncStatus;
  initialFlow?: string;
}) {
  const theme = useInterfaceTheme(preference);
  const pages = data.pages ?? [firstSheet];
  const [entry] = useState(
    () =>
      initialFlow &&
      data.shapes.find(
        (s) => s.id === initialFlow && s.kind === 'frame' && !s.parent && !s.hidden && s.flowName,
      ),
  );
  const [id, choose] = useState(entry ? (entry.page ?? firstSheet.id) : pages[0].id);
  const page = pages.find((p) => p.id === id) ?? pages[0];
  const [playing, play] = useState<string | undefined>(entry ? entry.id : undefined);
  const [scale, zoom] = useState(1);
  const scroller = useRef<HTMLDivElement>(null);
  const viewer = useRef<HTMLElement>(null);
  useHoverLabels(viewer);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [size, resize] = useState({ width: 1, height: 1 });
  useLayoutEffect(() => {
    const el = scroller.current!;
    resize({ width: el.clientWidth, height: el.clientHeight });
    const observer = new ResizeObserver(() => resize({ width: el.clientWidth, height: el.clientHeight }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const scene = useMemo(
    () => projectScene(data.shapes.filter((s) => (s.page ?? firstSheet.id) === page.id)),
    [data, page.id],
  );
  const { workspace, tone, changeWorkspace } = useWorkspaceColor(
    scene,
    theme,
    data.paper,
    workspaceColor,
    onWorkspaceColorChange,
  );
  const { svg, w, h } = useMemo(() => vector(scene), [scene]);
  const url = useMemo(() => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), [svg]);
  const factor = Math.min(size.width / w, size.height / h) * scale;
  return (
    <section
      className="pr-viewer"
      ref={viewer}
      data-foldot-theme={theme}
      tabIndex={0}
      aria-label="Board review"
      onKeyDown={(e) => {
        if (
          !changeWorkspace ||
          playing !== undefined ||
          e.nativeEvent.isComposing ||
          e.ctrlKey ||
          e.metaKey ||
          !e.altKey ||
          !e.shiftKey ||
          e.code !== 'KeyW'
        )
          return;
        e.preventDefault();
        e.currentTarget.querySelector<HTMLSelectElement>('.pr-workspace-color select')?.focus();
      }}
    >
      <header>
        <strong>{data.title}</strong>
        <span>View only</span>
        <span role="status">{status}</span>
        {initialFlow && !entry && <span>Flow unavailable</span>}
        {scene.some((s) => s.kind === 'frame' && !s.parent && !s.hidden) && (
          <button onClick={() => play('')}>Present</button>
        )}
        {changeWorkspace && <WorkspacePicker workspace={workspace} changeWorkspace={changeWorkspace} />}
        {pages.length > 1 && (
          <select
            value={page.id}
            aria-label="View page"
            onChange={(e) => {
              choose(e.target.value);
              zoom(1);
            }}
          >
            {pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        <div className="pr-review-zoom" role="group" aria-label="Review zoom">
          <button aria-label="Zoom out" disabled={scale <= 1} onClick={() => zoom(Math.max(1, scale / 1.5))}>
            <Minus trigger="auto" size={16} />
          </button>
          <button onClick={() => zoom(1)}>Fit</button>
          <button aria-label="Zoom in" disabled={scale >= 20} onClick={() => zoom(Math.min(20, scale * 1.5))}>
            <Plus trigger="auto" size={16} />
          </button>
        </div>
      </header>
      <div
        ref={scroller}
        data-workspace={data.paper ? undefined : tone}
        style={{ backgroundColor: data.paper ?? 'var(--fd-ui-stage)' }}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch') return;
          const el = e.currentTarget;
          el.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d) e.currentTarget.scrollTo(d.left + d.x - e.clientX, d.top + d.y - e.clientY);
        }}
        onLostPointerCapture={() => (drag.current = null)}
      >
        <img draggable={false} alt={page.name} src={url} style={{ width: w * factor, height: h * factor }} />
      </div>
      {playing !== undefined && (
        <Player
          theme={theme}
          variables={data.variables}
          scene={scene}
          initial={playing || undefined}
          onClose={() => play(undefined)}
        />
      )}
    </section>
  );
}
