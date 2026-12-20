import {
  useState,
  useRef,
  useMemo,
  useEffect,
  useLayoutEffect,
  useSyncExternalStore,
  useId,
  memo,
  type ReactNode,
  type ComponentType,
  type PointerEvent as Pointer,
} from 'react';
import {
  MousePointer2,
  Hand,
  StickyNote,
  Frame,
  Type,
  Square,
  Circle,
  Pencil,
  ImagePlus,
  Table2,
  RectangleHorizontal,
  MoveUpRight,
  Minus,
  Plus,
  Undo2,
  Redo2,
  Play,
  Copy,
  Trash2,
  ArrowRight,
  ArrowLeft,
  X,
  Download,
  Grid2X2,
  RotateCw,
  GitFork,
  Unlink,
  Palette,
  Scan,
  Layers,
  Link2,
  Search,
} from 'lucide-react';
import { Board, shape, validate, type Shape, type Kind, type DocumentData } from './model';
import { canvasZoom, canvasOverviewBounds, canvasNodeWindow, mouseWheelDetector } from './viewport';
import { arrangeFlow, readingOrder } from './layout';
import { arrangeBoxes, noteLines } from './arrange';
import { projectScene, copyShapes, connector, download, savePicture } from './scene';
import { cellKey, normalizeBoardTable, pasteBoardTableRange, tableCSV } from './canvas-table';

export type Components = Record<string, ComponentType<{ shape: Shape; playing: boolean }>>;
export interface PinraftProps {
  board?: Board;
  initial?: DocumentData;
  components?: Components;
  start?: ReactNode;
  end?: ReactNode;
  onExportHTML?: (doc: DocumentData) => void;
  onChange?: (doc: DocumentData) => void;
}
type Tool = Kind | 'select' | 'pan' | 'connect';
const tools: [Tool, string, typeof MousePointer2, string][] = [
  ['select', 'Select', MousePointer2, 'V'],
  ['pan', 'Pan', Hand, 'H'],
  ['note', 'Sticky note', StickyNote, 'N'],
  ['text', 'Text', Type, 'T'],
  ['rect', 'Rectangle', Square, 'R'],
  ['ellipse', 'Ellipse', Circle, 'O'],
  ['path', 'Pen', Pencil, 'P'],
  ['frame', 'Frame', Frame, 'F'],
  ['button', 'Button', RectangleHorizontal, 'B'],
  ['connect', 'Connect', MoveUpRight, 'L'],
  ['table', 'Table', Table2, ''],
  ['image', 'Image', ImagePlus, ''],
];
const colors = ['#ffe893', '#ffb19b', '#dbd5ff', '#9be6d1', '#b0d7ff', '#ffffff', '#5346df', '#152f32'];
function Btn({
  label,
  run,
  active,
  disabled,
  children,
}: {
  label: string;
  run: () => void;
  active?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={active ? 'pr-active' : ''}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={run}
    >
      {children}
    </button>
  );
}
const Visual = memo(function Visual({
  s,
  components,
  playing = false,
}: {
  s: Shape;
  components?: Components;
  playing?: boolean;
}) {
  if (s.kind === 'image') return <img draggable={false} src={s.source} alt={s.text} />;
  if (s.kind === 'path')
    return (
      <svg width="100%" height="100%" viewBox={'0 0 ' + s.width + ' ' + s.height} preserveAspectRatio="none">
        <polyline
          strokeLinejoin="round"
          strokeLinecap="round"
          fill="none"
          strokeWidth="3"
          stroke={s.fill}
          points={s.points?.map((p) => p.join(',')).join(' ')}
        />
      </svg>
    );
  if (s.kind === 'table' && s.table) {
    const t = s.table;
    return (
      <div className="pr-cells" style={{ gridTemplateColumns: 'repeat(' + t.columns.length + ',1fr)' }}>
        {Array.from({ length: t.rowCount }, (_, i) =>
          t.columns.map((c, j) => <span key={i + ':' + j}>{t.cells[cellKey(i, c.id)]}</span>),
        )}
      </div>
    );
  }
  if (s.kind === 'embed' && s.component && components && Object.hasOwn(components, s.component)) {
    const C = components[s.component];
    return <C shape={s} playing={playing} />;
  }
  return <span>{s.text}</span>;
});
function box(s: Shape) {
  return {
    left: s.x,
    top: s.y,
    width: s.width,
    height: s.height,
    fontSize: s.size,
    color: s.ink,
    background: s.kind === 'text' || s.kind === 'path' || s.kind === 'image' ? 'transparent' : s.fill,
    transform: 'rotate(' + s.angle + 'rad)',
  };
}
const center = { scrollX: 0, scrollY: 0, zoom: { value: 1 } };
type Point = { x: number; y: number };
type Drag = { at: Point; move: (p: Point) => void; end: () => void };
const pt = (e: Pointer) => ({ x: e.clientX, y: e.clientY });
const shift = (a: Point, b: Point, z: number) => ({ x: (a.x - b.x) / z, y: (a.y - b.y) / z });
const bounds = (a: Point, b: Point) => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  width: Math.abs(a.x - b.x),
  height: Math.abs(a.y - b.y),
});
const editable = (s: Shape) => !['path', 'image', 'embed'].includes(s.kind);
export function Pinraft({
  board: provided,
  initial,
  components,
  start,
  end,
  onExportHTML,
  onChange,
}: PinraftProps) {
  const [local] = useState(() => provided ?? new Board(initial));
  const board = provided ?? local;
  const doc = useSyncExternalStore(board.subscribe, board.get, board.get);
  const root = useRef<HTMLDivElement>(null),
    file = useRef<HTMLInputElement>(null),
    drag = useRef<Drag | null>(null),
    space = useRef(false);
  const [size, setSize] = useState({ width: 0, height: 0 }),
    [cam, camera] = useState(center),
    [tool, setTool] = useState<Tool>('select');
  const [selected, select] = useState<string[]>([]),
    [ed, setEd] = useState<string>(),
    [temp, preview] = useState<Shape[]>([]);
  const [port, link] = useState<string>(),
    [play, show] = useState<string>(),
    [panel, panelTo] = useState(''),
    [query, search] = useState('');
  const [marquee, mark] = useState<ReturnType<typeof bounds>>(),
    [message, tell] = useState('');
  const arrow = useId().replaceAll(':', '');
  const scene = useMemo(() => {
    const draft = new Map(temp.map((s) => [s.id, s]));
    const merged = doc.shapes.map((s) => {
      const next = draft.get(s.id);
      draft.delete(s.id);
      return next || s;
    });
    return projectScene([...merged, ...draft.values()]).sort(
      (a, b) => Number(b.kind === 'frame') - Number(a.kind === 'frame'),
    );
  }, [doc, temp]);
  const ids = useMemo(() => new Map(scene.map((s) => [s.id, s])), [scene]);
  const frames = useMemo(() => readingOrder(scene.filter((s) => s.kind === 'frame')), [scene]);
  const selection = useMemo(() => new Set(selected), [selected]);
  const picked = useMemo(() => doc.shapes.filter((s) => selection.has(s.id)), [selection, doc]);
  const only = picked.length === 1 ? picked[0] : undefined;
  const canArrange = picked.length > 1 && picked.every((s) => s.parent === picked[0].parent);
  const page = play && ids.get(play);
  const z = cam.zoom.value;
  const visible = canvasNodeWindow({ ...size, x: cam.scrollX, y: cam.scrollY, zoom: z });
  const fit = (shapes = scene, area = size) => {
    const b = canvasOverviewBounds(shapes);
    const v = shapes.length
      ? Math.max(
          0.1,
          Math.min(
            1.25,
            (area.width - (area.width < 680 ? 56 : 190)) / b.width,
            (area.height - 186) / b.height,
          ),
        )
      : 1;
    camera({
      scrollX: area.width / (2 * v) - b.x - b.width / 2,
      scrollY: (area.height / 2 + 5) / v - b.y - b.height / 2,
      zoom: { value: v },
    });
  };
  const world = (p: Point) => {
    const r = root.current!.getBoundingClientRect();
    return { x: (p.x - r.left) / z - cam.scrollX, y: (p.y - r.top) / z - cam.scrollY };
  };
  const zoom = (factor: number) => camera((v) => canvasZoom({ ...v, ...size }, v.zoom.value * factor));
  const set = (s: Shape, patch: Partial<Shape>) => {
    const current = board.get().shapes.find((t) => t.id === s.id);
    if (current) board.edit([{ ...current, ...patch }]);
  };
  const mode = (t: Tool) => {
    setTool(t);
    link(undefined);
    panelTo('');
    if (t !== 'connect') select([]);
  };
  const reset = () => {
    drag.current = null;
    preview([]);
    mark(undefined);
    setEd(undefined);
    show(undefined);
    mode('select');
    tell('');
  };
  function group() {
    const roots = new Set(selected);
    return doc.shapes.filter((s) => roots.has(s.id) || (s.parent && roots.has(s.parent)));
  }
  function remove() {
    const gone = new Set(group().map((s) => s.id));
    board.edit(
      doc.shapes
        .filter((s) => s.to && gone.has(s.to) && !gone.has(s.id))
        .map((s) => ({ ...s, to: undefined })),
      [...gone],
    );
    select([]);
    link(undefined);
  }
  function insert(items: Shape[]) {
    board.edit(items);
    mode('select');
    select(items.map((s) => s.id));
  }
  function duplicate() {
    const copy = copyShapes(group(), 28, 28);
    insert(copy);
    select(copy.filter((c) => !copy.some((p) => p.id === c.parent)).map((c) => c.id));
  }
  function color(fill: string) {
    const styles = new Set(picked.map((s) => s.style).filter(Boolean));
    board.edit(
      doc.shapes
        .filter((s) => selection.has(s.id) || (s.style && styles.has(s.style)))
        .map((s) =>
          s.kind === 'text'
            ? { ...s, ink: fill }
            : { ...s, fill, ink: ['#152f32', '#5346df'].includes(fill) ? '#ffffff' : '#252432' },
        ),
    );
  }
  function addImage(f: File) {
    if (f.size > 3500000 || !/^image\/(png|gif|webp|jpeg)$/.test(f.type))
      return tell('Choose a PNG, JPEG, GIF or WebP under 3.5 MB');
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const width = Math.min(440, image.naturalWidth),
          height = (width * image.naturalHeight) / image.naturalWidth;
        insert([
          shape(
            'image',
            size.width / 2 / z - cam.scrollX - width / 2,
            size.height / 2 / z - cam.scrollY - height / 2,
            { source: image.src, width, height },
          ),
        ]);
      };
      image.onerror = () => tell('Unable to read image');
      image.src = String(reader.result);
    };
    reader.readAsDataURL(f);
  }
  const owner = (p: Point) =>
    frames.findLast((f) => p.x > f.x && p.x < f.x + f.width && p.y > f.y && p.y < f.y + f.height);
  function place(s: Shape): Shape {
    const f = s.kind !== 'frame' && owner({ x: s.x + s.width / 2, y: s.y + s.height / 2 });
    return f ? { ...s, parent: f.id, x: s.x - f.x, y: s.y - f.y } : { ...s, parent: undefined };
  }
  function begin(e: Pointer) {
    if (e.button > 1 || drag.current || play || !board.isReady()) return;
    e.preventDefault();
    root.current!.focus({ preventScroll: true });
    (e.target as Element).setPointerCapture(e.pointerId);
    panelTo('');
    tell('');
    const at = pt(e),
      a = world(at),
      target = e.target as HTMLElement;
    const id = target.closest<HTMLElement>('[data-shape]')?.dataset.shape;
    const item = id && ids.get(id);
    const track = (move: Drag['move'], end: Drag['end'] = () => {}) => (drag.current = { at, move, end });
    if (
      space.current ||
      e.button === 1 ||
      tool === 'pan' ||
      (!item && e.pointerType === 'touch' && tool === 'select')
    ) {
      track((p) => {
        const d = shift(p, at, z);
        camera({ ...cam, scrollX: cam.scrollX + d.x, scrollY: cam.scrollY + d.y });
      });
      return;
    }
    if (tool === 'connect' || port) {
      if (!item) {
        link(undefined);
        return;
      }
      if (!port) {
        link(item.id);
        select([item.id]);
        return;
      }
      const source = doc.shapes.find((s) => s.id === port);
      const destination =
        source?.kind === 'button' && item.parent && item.parent !== source.parent ? item.parent : item.id;
      if (source && destination !== port) {
        set(source, { to: destination });
        mode('select');
        select([source.id]);
      }
      return;
    }
    if (tool !== 'select') {
      let s = shape(tool, a.x, a.y);
      if (tool === 'table') s = { ...s, table: normalizeBoardTable({}) };
      const points = [a];
      track(
        (p) => {
          const b = world(p);
          if (tool === 'path') {
            if (points.length >= 50000) return;
            points.push(b);
            const x = Math.min(s.x, b.x),
              y = Math.min(s.y, b.y),
              width = Math.max(s.x + s.width, b.x) - x,
              height = Math.max(s.y + s.height, b.y) - y;
            s = { ...s, x, y, width, height, points: points.map((p) => [p.x - x, p.y - y]) };
          } else {
            const box = bounds(a, b);
            if (Math.max(box.width, box.height) > 6)
              s = { ...s, ...box, width: Math.max(32, box.width), height: Math.max(24, box.height) };
          }
          preview([s]);
        },
        () => {
          if (tool === 'path' && points.length === 1) return;
          insert([place(s)]);
          if (editable(s) && s.kind !== 'table') setEd(s.id);
        },
      );
      if (tool === 'path') s = { ...s, width: 1, height: 1 };
      return;
    }
    if (!item) {
      const keep = e.shiftKey ? selected : [];
      select(keep);
      track((p) => {
        const m = bounds(a, world(p));
        mark(m);
        select([
          ...new Set([
            ...keep,
            ...scene
              .filter(
                (s) =>
                  s.x >= m.x &&
                  s.y >= m.y &&
                  s.x + s.width <= m.x + m.width &&
                  s.y + s.height <= m.y + m.height,
              )
              .map((s) => s.id),
          ]),
        ]);
      });
      return;
    }
    const next = e.shiftKey
      ? selected.includes(item.id)
        ? selected.filter((v) => v !== item.id)
        : [...selected, item.id]
      : selected.includes(item.id)
        ? selected
        : [item.id];
    select(next);
    const moving = doc.shapes.filter((s) => next.includes(s.id) && !(s.parent && next.includes(s.parent)));
    const resize = target.hasAttribute('data-resize');
    let delta: Point | undefined;
    const changes = (d: Point) =>
      moving.map((s) => {
        if (!resize) {
          const f = s.parent && ids.get(s.parent);
          const item = ids.get(s.id)!;
          return { ...s, x: item.x - (f ? f.x : 0) + d.x, y: item.y - (f ? f.y : 0) + d.y };
        }
        const width = Math.max(24, s.width + d.x),
          height = Math.max(20, s.height + d.y);
        return {
          ...s,
          width,
          height,
          points: s.points?.map((p) => [(p[0] * width) / s.width, (p[1] * height) / s.height]),
        };
      });
    track(
      (p) => {
        if (Math.hypot(p.x - at.x, p.y - at.y) < 3) return;
        delta = shift(p, at, z);
        preview(changes(delta));
      },
      () => {
        if (!delta) return;
        const updates = changes(delta).flatMap<Shape>((s) => {
          const current = board.get().shapes.find((t) => t.id === s.id);
          if (!current) return [];
          const next = { ...current, x: s.x, y: s.y, width: s.width, height: s.height, points: s.points };
          if (resize || s.kind === 'frame') return [next];
          const parent = s.parent && ids.get(s.parent);
          return [place(parent ? { ...next, x: s.x + parent.x, y: s.y + parent.y } : next)];
        });
        board.edit(updates);
      },
    );
  }
  const initialized = useRef(false);
  const wasEmpty = useRef(!scene.length);
  useLayoutEffect(() => {
    if (wasEmpty.current && scene.length > 1 && size.width)
      fit(size.width < 680 && frames.length ? [frames[0]] : scene);
    wasEmpty.current = !scene.length;
  }, [doc]);
  useLayoutEffect(() => {
    const box = root.current;
    if (!box) return;
    const resize = () => {
      const area = { width: box.clientWidth, height: box.clientHeight };
      setSize(area);
      if (!initialized.current && area.width) {
        fit(area.width < 680 && frames.length ? [frames[0]] : scene, area);
        initialized.current = true;
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(box);
    const discrete = mouseWheelDetector();
    const wheel = (e: WheelEvent) => {
      if (!(e.target as Element).closest('.pr-stage')) return;
      e.preventDefault();
      const r = box.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey || discrete(e))
        camera((v) =>
          canvasZoom(
            { ...v, width: r.width, height: r.height },
            v.zoom.value * Math.exp(-e.deltaY * 0.004),
            e.clientX - r.left,
            e.clientY - r.top,
          ),
        );
      else
        camera((v) => ({
          ...v,
          scrollX: v.scrollX - e.deltaX / v.zoom.value,
          scrollY: v.scrollY - e.deltaY / v.zoom.value,
        }));
    };
    box.addEventListener('wheel', wheel, { passive: false });
    return () => {
      ro.disconnect();
      box.removeEventListener('wheel', wheel);
    };
  }, [board, board.isReady()]);
  useEffect(() => (onChange ? board.subscribe(() => onChange(board.get())) : undefined), [board, onChange]);
  useEffect(() => {
    const keyboard = (e: KeyboardEvent) => {
      if (
        !board.isReady() ||
        e.isComposing ||
        (!root.current?.contains(e.target as Node) &&
          !(e.target === document.body && document.querySelectorAll('.pr-root').length === 1))
      )
        return;
      if ((e.target as HTMLElement).matches('input,textarea,[contenteditable],select')) return;
      const key = e.key.toLowerCase(),
        mod = e.ctrlKey || e.metaKey;
      if (key === 'escape') return reset();
      if (page) {
        if (['arrowright', 'arrowleft'].includes(key)) step(key === 'arrowleft' ? -1 : 1);
        return;
      }
      if (key === ' ') {
        space.current = true;
        e.preventDefault();
        return;
      }
      if (mod && ['z', 'a', 'd', 'y', 'f'].includes(key)) {
        e.preventDefault();
        if (key === 'a') select(doc.shapes.map((s) => s.id));
        if (key === 'f') panelTo('layers');
        if (key === 'd') duplicate();
        if (key === 'z' || key === 'y') key === 'y' || e.shiftKey ? board.redo() : board.undo();
        return;
      }
      if (mod || e.altKey) return;
      if (key === 'backspace' || key === 'delete') {
        e.preventDefault();
        remove();
      }
      if (key === 'enter' && only && editable(only)) setEd(only.id);
      if (key === '1') fit();
      const t = tools.find((t) => t[3] && t[3].toLowerCase() === key);
      if (t) mode(t[0]);
    };
    const up = () => (space.current = false);
    window.addEventListener('keydown', keyboard);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', up);
    return () => {
      window.removeEventListener('keydown', keyboard);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', up);
    };
  });
  function step(d: number) {
    const index = frames.findIndex((f) => f.id === play);
    show(frames[(index + d + frames.length) % frames.length]?.id);
  }
  const scale = page ? Math.min((size.width - 50) / page.width, (size.height - 135) / page.height) : 1;
  if (!board.isReady())
    return (
      <div className="pr-root">
        <div className="pr-bar pr-top">Opening board… {end}</div>
      </div>
    );
  const name = doc.title.replace(/[^a-zA-Z0-9\u4e00-\u9fff -]/g, '').slice(0, 90) || 'Pinraft';
  return (
    <div
      className="pr-root"
      tabIndex={0}
      ref={root}
      onCopy={(e) => {
        if (!picked.length || (e.target as Element).matches('textarea,input')) return;
        const copied = group();
        e.clipboardData.setData('text/plain', copied.map((s) => s.text).join('\n'));
        e.clipboardData.setData(
          'application/x-pinraft',
          JSON.stringify({ version: 1, title: 'Clipboard', shapes: copied }),
        );
        e.preventDefault();
      }}
      onPaste={(e) => {
        if ((e.target as Element).matches('textarea,input') || play) return;
        const clip = e.clipboardData.getData('application/x-pinraft');
        if (clip) {
          e.preventDefault();
          try {
            const items = validate(JSON.parse(clip)).shapes;
            insert(copyShapes(items, 28, 28));
          } catch {
            tell('Invalid clipboard contents');
          }
          return;
        }
        if (e.clipboardData.files[0]) return addImage(e.clipboardData.files[0]);
        const text = e.clipboardData.getData('text/plain');
        if (!text || text.length > 100000) return;
        e.preventDefault();
        const x = size.width / 2 / z - cam.scrollX,
          y = size.height / 2 / z - cam.scrollY;
        if (text.includes('\t')) {
          const table = pasteBoardTableRange(
            normalizeBoardTable({}),
            { row: 0, endRow: 0, column: 0, endColumn: 0 },
            text,
          );
          insert([
            shape('table', x - 180, y - 90, {
              table,
              width: table.columns.length * 155,
              height: table.rowCount * 38,
            }),
          ]);
          return;
        }
        const lines = noteLines(text),
          cols = Math.ceil(Math.sqrt(lines.length));
        if (lines.length)
          insert(
            lines.map((line, i) =>
              shape('note', x - cols * 100 + (i % cols) * 200, y - cols * 90 + Math.floor(i / cols) * 180, {
                text: line,
              }),
            ),
          );
        else insert([shape('text', x - 130, y - 40, { text, width: 260, height: 100 })]);
      }}
    >
      <div
        className={'pr-stage pr-tool-' + tool}
        style={{
          backgroundSize: Math.max(14, 24 * z) + 'px ' + Math.max(14, 24 * z) + 'px',
          backgroundPosition: cam.scrollX * z + 'px ' + cam.scrollY * z + 'px',
        }}
        onPointerDown={begin}
        onPointerMove={(e) => drag.current?.move(pt(e))}
        onPointerUp={() => {
          drag.current?.end();
          drag.current = null;
          preview([]);
          mark(undefined);
        }}
        onPointerCancel={reset}
        onDoubleClick={(e) => {
          const id = (e.target as HTMLElement).closest<HTMLElement>('[data-shape]')?.dataset.shape;
          if (id && editable(ids.get(id)!)) setEd(id);
        }}
      >
        <div
          className="pr-world"
          style={{ transform: 'scale(' + z + ') translate(' + cam.scrollX + 'px,' + cam.scrollY + 'px)' }}
        >
          {scene
            .filter((s) => visible(s) || s.id === ed)
            .map((s) => (
              <div
                key={s.id}
                data-shape={s.id}
                data-kind={s.kind}
                className={'pr-item pr-' + s.kind + (selection.has(s.id) ? ' pr-picked' : '')}
                style={box(s)}
              >
                {ed === s.id ? (
                  <textarea
                    aria-label="Edit content"
                    autoFocus
                    defaultValue={
                      s.table
                        ? Array.from({ length: s.table.rowCount }, (_, i) =>
                            s.table!.columns.map((c) => s.table!.cells[cellKey(i, c.id)] || '').join('\t'),
                          ).join('\n')
                        : s.text
                    }
                    onPointerDown={(e) => e.stopPropagation()}
                    onFocus={(e) => e.target.select()}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing) return;
                      if (e.key === 'Escape') {
                        e.currentTarget.dataset.cancel = 'yes';
                        setEd(undefined);
                      }
                      if (e.key === 'Enter' && !e.shiftKey && !s.table) {
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                    }}
                    onBlur={(e) => {
                      setEd(undefined);
                      if (e.target.dataset.cancel) return;
                      const value = e.target.value;
                      if (s.table)
                        set(s, {
                          table: pasteBoardTableRange(
                            { ...s.table, cells: {} },
                            { row: 0, column: 0, endRow: 0, endColumn: 0 },
                            value,
                          ),
                        });
                      else if (value !== s.text) set(s, { text: value });
                    }}
                  />
                ) : (
                  <Visual s={s} components={components} />
                )}
                {only?.id === s.id && !ed && <i data-resize="" style={{ scale: 1 / z }} />}
              </div>
            ))}
          <svg className="pr-wires" width="1" height="1">
            <defs>
              <marker id={arrow} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path fill="#6757ea" d="M0 0L8 4 0 8Z" />
              </marker>
            </defs>
            {scene.map((s) =>
              s.to && ids.has(s.to) ? (
                <path
                  key={s.id}
                  fill="none"
                  stroke="#6757ea"
                  strokeWidth={Math.min(3, 2 / z)}
                  d={connector(s, ids.get(s.to)!, ids)}
                  markerEnd={'url(#' + arrow + ')'}
                />
              ) : null,
            )}
          </svg>
          {marquee && (
            <div
              className="pr-marquee"
              style={{ left: marquee.x, top: marquee.y, width: marquee.width, height: marquee.height }}
            />
          )}
        </div>
      </div>
      <div className="pr-bar pr-top">
        {start}
        <input
          aria-label="Board name"
          key={doc.title}
          defaultValue={doc.title}
          maxLength={100}
          onBlur={(e) => {
            const title = e.target.value.trim() || 'Untitled';
            e.target.value = title;
            if (title !== doc.title) board.edit([], [], title);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
        />
        <Btn label="Layers" run={() => panelTo(panel === 'layers' ? '' : 'layers')}>
          <Layers />
        </Btn>
        <Btn label="Undo" disabled={!board.canUndo()} run={() => board.undo()}>
          <Undo2 />
        </Btn>
        <Btn label="Redo" disabled={!board.canRedo()} run={() => board.redo()}>
          <Redo2 />
        </Btn>
      </div>
      <div className="pr-bar pr-actions">
        {end}
        <Btn label="Export" run={() => panelTo(panel === 'export' ? '' : 'export')}>
          <Download />
        </Btn>
        <Btn
          active
          label="Present"
          disabled={!frames.length}
          run={() => show(only?.kind === 'frame' ? only.id : frames[0].id)}
        >
          <Play />
          <b>Present</b>
        </Btn>
      </div>
      <div className="pr-bar pr-tools">
        {tools.map(([t, label, Icon, k]) => (
          <Btn
            key={t}
            label={label + (k ? ' (' + k + ')' : '')}
            active={tool === t}
            run={() => (t === 'image' ? file.current?.click() : mode(t))}
          >
            <Icon />
          </Btn>
        ))}
      </div>
      <input
        hidden
        ref={file}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => {
          if (e.target.files?.[0]) addImage(e.target.files[0]);
          e.target.value = '';
        }}
      />
      <div className="pr-bar pr-zoom">
        <Btn label="Zoom out" run={() => zoom(0.8)}>
          <Minus />
        </Btn>
        <Btn label="Actual size" run={() => zoom(1 / z)}>
          {Math.round(z * 100)}%
        </Btn>
        <Btn label="Zoom in" run={() => zoom(1.25)}>
          <Plus />
        </Btn>
        <Btn label="Fit board (1)" run={() => fit()}>
          <Scan />
        </Btn>
      </div>
      {picked.length > 0 && !ed && !port && tool === 'select' && (
        <div className="pr-bar pr-options">
          <Palette />
          {colors.map((c) => (
            <button
              type="button"
              aria-label={'Color ' + c}
              key={c}
              className="pr-swatch"
              style={{ background: c }}
              onClick={() => color(c)}
            />
          ))}
          {only && (
            <Btn label="Link to object" run={() => link(only.id)}>
              <Link2 />
            </Btn>
          )}
          {only?.to && (
            <Btn label="Remove link" run={() => set(only, { to: undefined })}>
              <Unlink />
            </Btn>
          )}
          {only && only.kind !== 'frame' && (
            <Btn label="Rotate 15 degrees" run={() => set(only, { angle: only.angle + Math.PI / 12 })}>
              <RotateCw />
            </Btn>
          )}
          {only?.kind === 'frame' && (
            <select
              aria-label="Frame layout"
              value={only.layout || 'free'}
              onChange={(e) => set(only, { layout: e.target.value as Shape['layout'] })}
            >
              {['free', 'horizontal', 'vertical', 'grid'].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          )}
          {canArrange && (
            <>
              <Btn
                label="Arrange grid"
                run={() => insert([...arrangeBoxes(picked, 'grid', 0, 24).values()] as Shape[])}
              >
                <Grid2X2 />
              </Btn>
              <Btn
                label="Arrange flow"
                run={() =>
                  insert(
                    arrangeFlow(
                      picked,
                      picked.flatMap((s) => (s.to ? [{ from: s.id, to: s.to }] : [])),
                    ),
                  )
                }
              >
                <GitFork />
              </Btn>
            </>
          )}
          {only?.table && (
            <Btn label="Download CSV" run={() => download(new Blob([tableCSV(only.table!)]), name + '.csv')}>
              <Download />
            </Btn>
          )}
          <Btn label="Duplicate" run={duplicate}>
            <Copy />
          </Btn>
          <Btn label="Delete" run={remove}>
            <Trash2 />
          </Btn>
        </div>
      )}
      {(port || tool === 'connect' || message) && (
        <div className="pr-toast">
          {message || (port ? 'Choose a destination · Esc to cancel' : 'Select a source, then a destination')}
        </div>
      )}
      {panel === 'export' && (
        <div className="pr-pop pr-export">
          <button
            onClick={() =>
              download(new Blob([JSON.stringify(doc)], { type: 'application/json' }), name + '.pinraft')
            }
          >
            Save .pinraft
          </button>
          {onExportHTML && <button onClick={() => onExportHTML(doc)}>Editable HTML</button>}
          <button onClick={() => savePicture(scene, name, false)}>Export SVG</button>
          <button onClick={() => savePicture(scene, name, true)}>Export PNG</button>
        </div>
      )}
      {panel === 'layers' && (
        <div className="pr-pop pr-layers">
          <label>
            <Search />
            <input placeholder="Find on board" value={query} onChange={(e) => search(e.target.value)} />
          </label>
          {scene
            .filter((s) => (s.kind + ' ' + s.text).toLowerCase().includes(query.toLowerCase()))
            .map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  fit([s]);
                  select([s.id]);
                  panelTo('');
                }}
              >
                {s.text || s.kind}
              </button>
            ))}
        </div>
      )}
      {page && (
        <div className="pr-play">
          <div
            className="pr-screen"
            style={{ width: page.width * scale, height: page.height * scale, background: page.fill }}
          >
            <div className="pr-world" style={{ transform: 'scale(' + scale + ')' }}>
              {scene
                .filter((s) => s.parent === page.id)
                .map((s) => (
                  <div
                    key={s.id}
                    className={'pr-item pr-' + s.kind}
                    style={{
                      ...box(s),
                      left: s.x - page.x,
                      top: s.y - page.y,
                      cursor: s.to ? 'pointer' : 'default',
                    }}
                    onClick={() => {
                      const dest = s.to && ids.get(s.to);
                      if (dest) {
                        const frame = dest.kind === 'frame' ? dest : dest.parent && ids.get(dest.parent);
                        if (frame) show(frame.id);
                        else {
                          show(undefined);
                          fit([dest]);
                        }
                      }
                    }}
                  >
                    <Visual s={s} components={components} playing />
                  </div>
                ))}
            </div>
          </div>
          <div className="pr-bar">
            <Btn label="Previous" run={() => step(-1)}>
              <ArrowLeft />
            </Btn>
            {page.text} · {frames.indexOf(page) + 1} / {frames.length}
            <Btn label="Next" run={() => step(1)}>
              <ArrowRight />
            </Btn>
            <Btn label="Exit presentation" run={() => show(undefined)}>
              <X />
            </Btn>
          </div>
        </div>
      )}
    </div>
  );
}
