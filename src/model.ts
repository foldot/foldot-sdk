import { LoroDoc, LoroMap } from 'loro-crdt/base64';
import { createHistory } from './history';
import type { BoardTable } from './canvas-table';

export const kinds = [
  'frame',
  'rect',
  'diamond',
  'line',
  'arrow',
  'stack',
  'ellipse',
  'text',
  'note',
  'button',
  'image',
  'path',
  'table',
  'embed',
] as const;
export type Kind = (typeof kinds)[number];
export type Shape = {
  id: string;
  kind: Kind;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  z: number;
  fill: string;
  ink: string;
  text: string;
  size: number;
  parent?: string;
  to?: string;
  source?: string;
  points?: number[][];
  table?: BoardTable;
  layout?: 'free' | 'vertical' | 'horizontal' | 'grid';
  component?: string;
  props?: Record<string, string>;
  style?: string;
  page?: string;
  group?: string;
  locked?: boolean;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  font?: 'Helvetica' | 'Georgia' | 'monospace';
  weight?: number;
  reverse?: boolean;
  flip?: boolean;
  outline?: boolean;
};
export type Sheet = { id: string; name: string };
export type DocumentData = {
  version: 1;
  title: string;
  shapes: Shape[];
  pages?: Sheet[];
  paper?: string;
  grid?: 'plain' | 'grid' | 'dots';
};
export const firstSheet: Sheet = { id: 'first', name: 'Page 1' };
export const uid = () => crypto.randomUUID();
export function shape(kind: Kind, x: number, y: number, options: Partial<Shape> = {}): Shape {
  const [width, height] = (
    {
      frame: [308, 464],
      note: [192, 192],
      stack: [240, 320],
      line: [168, 1],
      arrow: [168, 1],
      text: [220, 42],
      button: [184, 48],
      ellipse: [140, 140],
      table: [360, 180],
    } as Partial<Record<Kind, number[]>>
  )[kind] || [188, 116];
  const fill =
    (
      {
        frame: '#ffffff',
        note: '#fff1a8',
        stack: '#fff1a8',
        line: '#171717',
        arrow: '#171717',
        text: '#ffffff',
        button: '#5346df',
        path: '#252432',
      } as Partial<Record<Kind, string>>
    )[kind] || '#dcd9ff';
  return {
    id: uid(),
    kind,
    x,
    y,
    width,
    height,
    angle: 0,
    z: Date.now(),
    fill,
    ink: kind === 'button' ? '#ffffff' : '#252432',
    text:
      kind === 'stack' ? 'Sticky notes' : kind === 'frame' ? 'Frame' : kind === 'button' ? 'Continue' : '',
    size: kind === 'text' || kind === 'note' || kind === 'stack' ? 24 : 17,
    ...options,
  };
}
const key = (k: unknown) =>
  typeof k === 'string' &&
  /^[\w.-]{1,128}$/.test(k) &&
  !['constructor', 'prototype', '__proto__'].includes(k);
const color = (s: unknown) => typeof s === 'string' && /^#[a-f0-9]{6}$/i.test(s);
const number = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1e8;
const fields = new Set(
  'id kind x y width height angle z fill ink text size parent to source points table layout component props style page group locked align bold weight reverse flip outline font'.split(
    ' ',
  ),
);
const strings = (o: unknown) =>
  o && typeof o === 'object' && !Array.isArray(o) && Object.values(o).every((v) => typeof v === 'string');
export function validate(data: DocumentData) {
  if (
    !data ||
    data.version !== 1 ||
    typeof data.title !== 'string' ||
    !Array.isArray(data.shapes) ||
    data.shapes.length > 50000
  )
    throw Error('Unsupported board');
  if (
    (data.grid !== undefined && !['plain', 'grid', 'dots'].includes(data.grid)) ||
    (data.paper !== undefined && !color(data.paper))
  )
    throw Error('Invalid paper settings');
  if (data.pages !== undefined) {
    if (
      !Array.isArray(data.pages) ||
      !data.pages.length ||
      data.pages.length > 1000 ||
      data.pages.some((p) => !p || !key(p.id) || typeof p.name !== 'string') ||
      new Set(data.pages.map((p) => p.id)).size !== data.pages.length
    )
      throw Error('Invalid pages');
  }
  const seen = new Set<string>();
  for (const s of data.shapes) {
    if (
      !s ||
      Object.keys(s).some((k) => !fields.has(k)) ||
      !key(s.id) ||
      seen.has(s.id) ||
      !kinds.includes(s.kind) ||
      typeof s.text !== 'string' ||
      !Number.isFinite(s.z) ||
      ![s.x, s.y, s.width, s.height, s.size, s.angle].every(number) ||
      Math.min(s.size, s.width, s.height) <= 0 ||
      s.size > 500 ||
      !color(s.fill) ||
      !color(s.ink) ||
      (s.font !== undefined && !['Helvetica', 'Georgia', 'monospace'].includes(s.font)) ||
      (s.align !== undefined && !['left', 'center', 'right'].includes(s.align)) ||
      [s.locked, s.bold, s.reverse, s.flip, s.outline].some(
        (v) => v !== undefined && typeof v !== 'boolean',
      ) ||
      (s.weight !== undefined && (!number(s.weight) || s.weight < 1 || s.weight > 40)) ||
      [s.parent, s.to, s.style, s.component, s.page, s.group].some((k) => k !== undefined && !key(k)) ||
      (s.kind === 'frame' && s.parent) ||
      (s.layout !== undefined && !['free', 'horizontal', 'vertical', 'grid'].includes(s.layout)) ||
      (s.props !== undefined && !strings(s.props)) ||
      (s.source !== undefined &&
        (typeof s.source !== 'string' ||
          !/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(s.source))) ||
      (s.points !== undefined &&
        (!Array.isArray(s.points) ||
          s.points.length > 50000 ||
          !s.points.every((p) => Array.isArray(p) && p.length === 2 && p.every(number))))
    )
      throw Error('Invalid shape');
    const t = s.table;
    if (
      t !== undefined &&
      (!t ||
        !Array.isArray(t.columns) ||
        t.columns.length > 100 ||
        !t.columns.length ||
        !t.columns.every((c) => c && key(c.id) && typeof c.title === 'string') ||
        !Number.isInteger(t.rowCount) ||
        t.rowCount < 1 ||
        t.rowCount > 1000 ||
        !strings(t.cells))
    )
      throw Error('Invalid table');
    seen.add(s.id);
  }
  return data;
}
const geometry = ({ x, y, width, height, angle }: Shape) => ({ x, y, width, height, angle });
function write(map: LoroMap, s: Shape, before?: Shape) {
  const { id, x, y, width, height, angle, text, ...rest } = s;
  if (
    !before ||
    x !== before.x ||
    y !== before.y ||
    width !== before.width ||
    height !== before.height ||
    angle !== before.angle
  )
    map.set('geometry', geometry(s));
  if (before?.text !== text || !before) map.ensureMergeableText('text').update(text);
  for (const name of new Set([...Object.keys(before || {}), ...Object.keys(rest)])) {
    if (
      [
        'geometry',
        'id',
        'x',
        'y',
        'width',
        'height',
        'angle',
        'text',
        '__proto__',
        'constructor',
        'prototype',
      ].includes(name)
    )
      continue;
    const value = rest[name as keyof typeof rest];
    if (before && before[name as keyof Shape] === value) continue;
    if (value === undefined) map.delete(name);
    else map.set(name, value);
  }
}
// Separate page entries keep simultaneous page additions from overwriting one another.
function writePages(doc: LoroDoc, pages: Sheet[], before: Sheet[] = []) {
  const rows = doc.getMap('pages');
  const old = new Map(before.map((p, i) => [p.id, { name: p.name, position: i }]));
  const ids = new Set(pages.map((p) => p.id));
  for (const id of old.keys()) if (!ids.has(id)) rows.delete(id);
  pages.forEach(({ id, name }, position) => {
    const prev = old.get(id);
    if (!prev || prev.name !== name || prev.position !== position) rows.set(id, { name, position });
  });
}
function readPages(doc: LoroDoc) {
  const pages = Object.entries(doc.getMap('pages').toJSON()).map(([id, row]) => ({
    id,
    ...(row as { name: string; position: number }),
  }));
  return pages.length
    ? {
        pages: pages
          .sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : 1))
          .map(({ id, name }) => ({ id, name })),
      }
    : {};
}
function project(doc: LoroDoc): DocumentData {
  const meta = doc.getMap('meta');
  const shapes = Object.entries(doc.getMap('shapes').toJSON()).map(([id, obj]) => {
    const { geometry, ...fields } = obj as Record<string, unknown>;
    return { ...fields, ...(geometry as object), id } as Shape;
  });
  return validate({
    ...readPages(doc),
    ...(meta.get('grid') ? { grid: meta.get('grid') as DocumentData['grid'] } : {}),
    ...(meta.get('paper') ? { paper: meta.get('paper') as string } : {}),
    title: meta.get('title') as string,
    version: meta.get('version') as 1,
    shapes: shapes.sort((a, b) => a.z - b.z || (a.id < b.id ? -1 : 1)),
  });
}
export class Board {
  static replica() {
    return new Board(null);
  }
  private doc = new LoroDoc();
  private listeners = new Set<() => void>();
  private current: DocumentData;
  private history: ReturnType<typeof createHistory>;
  constructor(initial: DocumentData | Uint8Array | null = { version: 1, title: 'Untitled', shapes: [] }) {
    if (initial === null) {
      this.current = { version: 1, title: 'Connecting', shapes: [] };
      this.history = createHistory(this.doc);
      return;
    }
    if (initial instanceof Uint8Array) this.doc.import(initial);
    else {
      validate(initial);
      const meta = this.doc.getMap('meta');
      meta.set('version', 1);
      if (initial.grid) meta.set('grid', initial.grid);
      if (initial.paper) meta.set('paper', initial.paper);
      meta.set('title', initial.title);
      if (initial.pages) writePages(this.doc, initial.pages);
      const shapes = this.doc.getMap('shapes');
      for (const s of initial.shapes) write(shapes.setContainer(s.id, new LoroMap()), s);
      this.doc.commit();
    }
    this.current = project(this.doc);
    this.history = createHistory(this.doc);
  }
  get = () => this.current;
  isReady() {
    return this.doc.getMap('meta').get('version') === 1;
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private refresh() {
    this.current = project(this.doc);
    this.listeners.forEach((fn) => fn());
  }
  edit(changes: Shape[], removed: string[] = [], title?: string, pages?: Sheet[]) {
    validate({ version: 1, title: title ?? this.current.title, shapes: changes, pages });
    const before = new Map(this.current.shapes.map((s) => [s.id, s]));
    const remaining = new Set(before.keys());
    for (const id of removed) remaining.delete(id);
    for (const s of changes) remaining.add(s.id);
    if (remaining.size > 50000) throw Error('Board is full');
    if (this.doc.getMap('meta').get('version') !== 1) throw Error('Waiting for initial sync');
    const rows = this.doc.getMap('shapes');
    if (pages) writePages(this.doc, pages, this.current.pages);
    if (title !== undefined) this.doc.getMap('meta').set('title', title);
    for (const id of removed) rows.delete(id);
    for (const s of changes) {
      const row = rows.get(s.id) as LoroMap | undefined;
      write(row || rows.setContainer(s.id, new LoroMap()), s, row ? before.get(s.id) : undefined);
    }
    this.doc.commit();
    this.refresh();
  }
  setPaper(change: Pick<DocumentData, 'grid' | 'paper'>) {
    if (!this.isReady()) throw Error('Waiting for initial sync');
    validate({ version: 1, title: '', shapes: [], grid: change.grid, paper: change.paper });
    const meta = this.doc.getMap('meta');
    if (change.grid) meta.set('grid', change.grid);
    if (change.paper) meta.set('paper', change.paper);
    this.doc.commit();
    this.refresh();
  }
  undo() {
    if (this.history.undo()) this.refresh();
  }
  redo() {
    if (this.history.redo()) this.refresh();
  }
  canUndo() {
    return this.history.canUndo();
  }
  canRedo() {
    return this.history.canRedo();
  }
  snapshot() {
    return this.doc.export({ mode: 'snapshot' });
  }
  onLocal(fn: (data: Uint8Array) => void) {
    return this.doc.subscribeLocalUpdates(fn);
  }
  merge(bytes: Uint8Array) {
    const draft = this.doc.fork();
    try {
      if (draft.import(bytes).pending?.size) throw Error('Incomplete update');
      project(draft);
    } finally {
      draft.free();
    }
    this.doc.import(bytes);
    this.refresh();
  }
  // Reconnect by sending only operations absent from the durable server state.
  join(snapshot: Uint8Array) {
    const peer = new LoroDoc();
    try {
      peer.import(snapshot);
      this.merge(snapshot);
      if (this.doc.version().compare(peer.version()) !== 0)
        return this.doc.export({ mode: 'update', from: peer.version() });
    } finally {
      peer.free();
    }
  }
  destroy() {
    this.history.free();
    this.doc.free();
    this.listeners.clear();
  }
}
