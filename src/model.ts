import { resolveSwitch } from './variants';
import { projectScene } from './projection';
import { constrainedEdits } from './constraints';
import { ancestors, maxBoardShapes } from './contract';
import { LoroDoc, LoroMap } from 'loro-crdt/base64';
import { createHistory } from './history';
import {
  validate,
  formats,
  validRange,
  type Format,
  project,
  projectShape,
  compareShapes,
  checkRelations,
  hasProjectedConflicts,
  toGraph,
  fromGraph,
  inherited,
  linkedLayoutFields,
  type LayoutLink,
  type Graph,
  type ColorStyle,
  type ColorMode,
  type PrototypeVariable,
  type VariableValue,
  variableBindings,
  ruleUses,
  frameColorMode,
  type VariantSet,
  type TextStyle,
  typographyFields,
  textAppearance,
  supportsTextStyle,
  uid,
  type Shape,
  type DocumentData,
  type Sheet,
} from './contract';
export * from './contract';
const geometry = ({ x, y, width, height, angle }: Shape) => ({ x, y, width, height, angle });
const geometryKeys = new Set(['x', 'y', 'width', 'height', 'angle']);
function geometryOnly(before: Shape | undefined, next: Shape) {
  if (!before) return false;
  for (const k of new Set([...Object.keys(before), ...Object.keys(next)])) {
    if (!geometryKeys.has(k) && before[k as keyof Shape] !== next[k as keyof Shape]) return false;
  }
  return true;
}
function write(map: LoroMap, s: Shape, before?: Shape) {
  const { id, x, y, width, height, angle, text, ...rest } = s;
  // Projection hides fields a peer changed while a card was changing kind.
  // A later explicit switch starts from the preview, not those dormant values.
  if (before && before.kind !== s.kind) {
    for (const field of ['fitText', 'sides', 'innerRadius', 'displayVariable'] as const)
      if (before[field] === undefined && s[field] === undefined && map.get(field) !== undefined)
        map.delete(field);
  }
  // Projected tombstones hide obsolete settings without modifying history.
  // A fresh link or standalone action must replace the old pair explicitly.
  if (before && !before.condition && !s.condition && s.to && map.get('condition') !== undefined)
    map.delete('condition');
  if (before && !before.to && !before.interaction) {
    if (s.to && !s.interaction && map.get('interaction') !== undefined) map.delete('interaction');
    if (!s.to && s.interaction && map.get('to') !== undefined) map.delete('to');
  }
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
  // Equal offsets may describe newly inserted characters. Reapply explicitly
  // supplied ranges after a text edit, leaving borrowed CRDT anchors alone.
  if (
    before?.marks !== s.marks &&
    (before?.text !== text || JSON.stringify(before?.marks) !== JSON.stringify(s.marks))
  ) {
    const value = map.ensureMergeableText('text');
    if (before?.marks && text.length)
      for (const key of formats) value.unmark({ start: 0, end: text.length }, key);
    for (const { start, end, format } of s.marks ?? []) value.mark({ start, end }, format, true);
    map.set('rich', true);
  }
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
        'marks',
        '__proto__',
        'constructor',
        'prototype',
      ].includes(name)
    )
      continue;
    if (
      name === 'overrides' &&
      s.overrides &&
      (!before?.overrides || map.get('overrides') instanceof LoroMap)
    ) {
      const keys = map.ensureMergeableMap('overrides');
      for (const key of before?.overrides ?? []) if (!s.overrides.includes(key)) keys.delete(key);
      for (const key of s.overrides) if (!before?.overrides?.includes(key)) keys.set(key, true);
      continue;
    }
    if (name === 'layoutLink' && s.layoutLink && (!before?.layoutLink || map.get(name) instanceof LoroMap)) {
      if (before?.layoutLink === s.layoutLink) continue;
      const link = map.ensureMergeableMap(name);
      for (const field of new Set([
        ...Object.keys(before?.layoutLink ?? {}),
        ...Object.keys(s.layoutLink),
      ]) as Set<keyof LayoutLink>) {
        const value = s.layoutLink[field];
        if (value === undefined) link.delete(field);
        else if (before?.layoutLink?.[field] !== value) link.set(field, value);
      }
      continue;
    }
    if (name === 'props' && s.props && (!before?.props || map.get('props') instanceof LoroMap)) {
      if (before?.props === s.props) continue;
      const props = map.ensureMergeableMap('props');
      for (const key of new Set([...Object.keys(before?.props ?? {}), ...Object.keys(s.props)])) {
        if (!Object.hasOwn(s.props, key)) props.delete(key);
        else if (before?.props?.[key] !== s.props[key]) props.set(key, s.props[key]);
      }
      continue;
    }
    // Nested maps give each cell its own merge and undo history. Retain
    // legacy atomic tables in existing snapshots until a new board is created.
    if (name === 'table' && s.table && (!before?.table || map.get('table') instanceof LoroMap)) {
      const prev = before?.table,
        next = s.table;
      if (prev === next) continue;
      const table = map.ensureMergeableMap('table');
      for (const key of ['columns', 'rowCount', 'rowIds'] as const) {
        if (prev && JSON.stringify(prev[key]) === JSON.stringify(next[key])) continue;
        const value = next[key];
        if (value === undefined) table.delete(key);
        else table.set(key, value);
      }
      const cells = table.ensureMergeableMap('cells');
      for (const key of new Set([...Object.keys(prev?.cells ?? {}), ...Object.keys(next.cells)])) {
        if (prev?.cells[key] === next.cells[key]) continue;
        if (Object.hasOwn(next.cells, key)) cells.set(key, next.cells[key]);
        else cells.delete(key);
      }
      continue;
    }
    const value = rest[name as keyof typeof rest];
    if (before && before[name as keyof Shape] === value) continue;
    if (value === undefined) map.delete(name);
    else map.set(name, value);
  }
}
// Separate page entries keep simultaneous page additions from overwriting one another.
function writePages(doc: LoroDoc, pages: Sheet[], before: Sheet[] = []) {
  // Each guide has an independent register. Renaming or reordering the page
  // cannot overwrite an unrelated guide move from another collaborator.
  if (pages.some((p) => p.guides?.length) || before.some((p) => p.guides?.length)) {
    const guides = doc.getMap('guides');
    const previous = new Map(
      before.flatMap((p) => (p.guides ?? []).map((g) => [p.id + ':' + g.id, g] as const)),
    );
    try {
      for (const page of pages)
        for (const { id, axis, position, locked } of page.guides ?? []) {
          const key = page.id + ':' + id,
            prior = previous.get(key);
          previous.delete(key);
          if (prior && prior.axis === axis && prior.position === position && prior.locked === locked)
            continue;
          guides.set(key, { axis, position, ...(locked !== undefined ? { locked } : {}) });
        }
      for (const key of previous.keys()) guides.delete(key);
    } finally {
      guides.free();
    }
  }
  const rows = doc.getMap('pages');
  const old = new Map(before.map((p, i) => [p.id, { name: p.name, position: i }]));
  const ids = new Set(pages.map((p) => p.id));
  for (const id of old.keys()) if (!ids.has(id)) rows.delete(id);
  pages.forEach(({ id, name }, position) => {
    const prev = old.get(id);
    if (!prev || prev.name !== name || prev.position !== position) rows.set(id, { name, position });
  });
}
// Store independently editable attributes so a size change and tracking change
// from different collaborators can both survive on the same named style.
function writeTextStyles(doc: LoroDoc, next: TextStyle[], previous: TextStyle[] = []) {
  const table = doc.getMap('textStyles');
  const prior = new Map(previous.map((t) => [t.id, t]));
  try {
    for (const style of next) {
      const before = prior.get(style.id);
      prior.delete(style.id);
      if (before === style) continue;
      const row = table.ensureMergeableMap(style.id);
      try {
        for (const k of ['name', ...typographyFields] as const) {
          const value = style[k];
          if (before && value === before[k]) continue;
          if (value === undefined) row.delete(k);
          else row.set(k, value);
        }
      } finally {
        row.free();
      }
    }
    for (const id of prior.keys()) table.delete(id);
  } finally {
    table.free();
  }
}
function writeColorModes(doc: LoroDoc, modes: ColorMode[], previous: ColorMode[] = []) {
  const root = doc.getMap('colorModes');
  const prior = new Map(previous.map((mode) => [mode.id, mode]));
  try {
    for (const mode of modes) {
      const old = prior.get(mode.id);
      prior.delete(mode.id);
      if (old === mode) continue;
      const row = root.ensureMergeableMap(mode.id);
      try {
        if (old?.name !== mode.name) row.set('name', mode.name);
        const values = row.ensureMergeableMap('values');
        try {
          for (const id of new Set([...Object.keys(old?.values ?? {}), ...Object.keys(mode.values)])) {
            if (!Object.hasOwn(mode.values, id)) values.delete(id);
            else if (mode.values[id] !== old?.values[id]) values.set(id, mode.values[id]);
          }
        } finally {
          values.free();
        }
      } finally {
        row.free();
      }
    }
    for (const id of prior.keys()) root.delete(id);
  } finally {
    root.free();
  }
}
function writeVariables(doc: LoroDoc, variables: PrototypeVariable[], prior: PrototypeVariable[] = []) {
  const root = doc.getMap('variables');
  const before = new Map(prior.map((v) => [v.id, v]));
  try {
    for (const v of variables) {
      const old = before.get(v.id);
      before.delete(v.id);
      if (v === old) continue;
      const row = root.ensureMergeableMap(v.id);
      try {
        if (v.name !== old?.name) row.set('name', v.name);
        if (v.initial !== old?.initial) row.set('initial', v.initial);
        if (v.labels?.on !== old?.labels?.on || v.labels?.off !== old?.labels?.off) {
          if (v.labels) row.set('labels', v.labels);
          else row.delete('labels');
        }
      } finally {
        row.free();
      }
    }
    for (const id of before.keys()) root.delete(id);
  } finally {
    root.free();
  }
}
function writeSets(doc: LoroDoc, sets: VariantSet[], previous: VariantSet[] = []) {
  const rows = doc.getMap('variantSets');
  const before = new Map(previous.map((set) => [set.id, set]));
  try {
    for (const set of sets) {
      const { id, ...definition } = set;
      if (before.get(id) !== set) rows.set(id, definition);
      before.delete(id);
    }
    for (const id of before.keys()) rows.delete(id);
  } finally {
    rows.free();
  }
}
export class Board {
  static replica() {
    return new Board(null);
  }
  private doc = new LoroDoc();
  private listeners = new Set<() => void>();
  private current: DocumentData;
  private history: ReturnType<typeof createHistory>;
  constructor(
    initial: DocumentData | Graph | Uint8Array | null = { version: 1, title: 'Untitled', shapes: [] },
  ) {
    this.doc.configTextStyle(Object.fromEntries(formats.map((k) => [k, { expand: 'after' as const }])));
    if (initial === null) {
      this.current = { version: 1, title: 'Connecting', shapes: [] };
      this.history = createHistory(this.doc);
      return;
    }
    if (initial instanceof Uint8Array) this.doc.import(initial);
    else {
      if ('contract' in initial) initial = fromGraph(initial);
      validate(initial);
      if (initial.variables) writeVariables(this.doc, initial.variables);
      if (initial.colorModes) writeColorModes(this.doc, initial.colorModes);
      if (initial.variantSets) writeSets(this.doc, initial.variantSets);
      if (initial.textStyles) writeTextStyles(this.doc, initial.textStyles);
      const meta = this.doc.getMap('meta');
      meta.set('version', 1);
      if (initial.grid) meta.set('grid', initial.grid);
      if (initial.paper) meta.set('paper', initial.paper);
      meta.set('title', initial.title);
      for (const { id, name, fill } of initial.styles ?? [])
        this.doc.getMap('styles').set(id, { name, fill });
      if (initial.pages) writePages(this.doc, initial.pages);
      const shapes = this.doc.getMap('shapes');
      for (const s of initial.shapes) write(shapes.setContainer(s.id, new LoroMap()), s);
      this.doc.commit();
    }
    this.current = project(this.doc);
    this.history = createHistory(this.doc);
  }
  get = () => this.current;
  graph() {
    return toGraph(this.current);
  }
  query(
    filter: Partial<
      Pick<
        Shape,
        | 'page'
        | 'kind'
        | 'parent'
        | 'component'
        | 'style'
        | 'textStyle'
        | 'group'
        | 'colorMode'
        | 'variantSet'
        | 'instanceOf'
        | 'anchor'
        | 'replyTo'
      >
    > = {},
  ) {
    return this.current.shapes.filter((s) =>
      Object.entries(filter).every(
        ([k, v]) => (k === 'page' ? (s.page ?? 'first') : s[k as keyof Shape]) === v,
      ),
    );
  }
  transaction(run: (draft: Map<string, Shape>) => void) {
    const before = new Map(this.current.shapes.map((s) => [s.id, s]));
    const draft = structuredClone(before);
    const result = run(draft) as unknown;
    if (result instanceof Promise) throw Error('Transactions must be synchronous');
    const changed: Shape[] = [];
    for (const [id, item] of draft) {
      if (item.id !== id) throw Error('Cannot change shape identity');
      if (JSON.stringify(before.get(id)) !== JSON.stringify(item)) changed.push(item);
    }
    this.edit(
      changed,
      [...before.keys()].filter((k) => !draft.has(k)),
    );
  }
  update(id: string, patch: Partial<Omit<Shape, 'id' | 'kind'>>) {
    const s = this.current.shapes.find((item) => item.id === id);
    if (!s) throw Error('Unknown shape');
    const unlink = s.to && 'to' in patch && !patch.to ? { interaction: undefined, condition: undefined } : {};
    this.edit([{ ...s, ...unlink, ...patch, id, kind: s.kind }]);
  }

  format(id: string, start: number, end: number, key: Format, enabled = true) {
    const s = this.current.shapes.find((v) => v.id === id);
    if (!s || !formats.includes(key) || !validRange(s.text, start, end)) throw Error('Invalid text range');
    if (s.locked || ancestors(s, new Map(this.current.shapes.map((v) => [v.id, v]))).some((f) => f.locked))
      throw Error('Locked');
    const row = this.doc.getMap('shapes').get(s.id) as LoroMap;
    if (s.instanceOf && !s.overrides?.includes('marks')) {
      const raw = projectShape(id, row.toJSON(), () => row);
      write(
        row,
        {
          ...s,
          instanceOf: raw.instanceOf,
          overrides: [...new Set([...(s.overrides ?? []), 'text', 'marks'])],
        },
        raw,
      );
    }
    const text = row.ensureMergeableText('text');
    if (enabled) text.mark({ start, end }, key, true);
    else text.unmark({ start, end }, key);
    if (!row.get('rich')) row.set('rich', true);
    this.doc.commit();
    this.refreshHistory(new Set([id]));
  }
  isReady() {
    const meta = this.doc.getMap('meta');
    try {
      return meta.get('version') === 1;
    } finally {
      meta.free();
    }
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
  switchVariant(ids: readonly string[], patch: Readonly<Record<string, string>>) {
    if (!this.isReady()) throw Error('Waiting for initial sync');
    const changes = resolveSwitch(this, ids, patch);
    if (!changes.length) return;
    const rows = this.doc.getMap('shapes');
    try {
      for (const change of changes) {
        const row = rows.get(change.id) as LoroMap;
        try {
          const picks = row.ensureMergeableMap('variantPicks');
          try {
            for (const [axis, value] of change.fields) picks.set(String(axis), [change.set, value]);
          } finally {
            picks.free();
          }
          if (row.get('style') !== undefined) row.delete('style');
        } finally {
          row.free();
        }
      }
    } finally {
      rows.free();
    }
    this.doc.commit();
    this.refresh();
  }
  private editModes(modes: ColorMode[], changes: Shape[] = []) {
    this.edit(changes, [], undefined, undefined, undefined, undefined, undefined, modes);
  }
  renameColorMode(id: string, name: string) {
    const modes = this.current.colorModes ?? [];
    if (!modes.some((m) => m.id === id)) throw Error('Unknown color mode');
    this.editModes(modes.map((m) => (m.id === id ? { ...m, name: name.trim() } : m)));
  }
  createColorMode(name: string, frames: readonly string[] = [], from?: string) {
    const modes = this.current.colorModes ?? [];
    const copy = from ? modes.find((m) => m.id === from) : undefined;
    if (from && !copy) throw Error('Unknown color mode');
    const id = uid();
    const changes = this.modeTargets(frames, id);
    this.editModes([...modes, { id, name: name.trim(), values: { ...copy?.values } }], changes);
    return id;
  }
  private modeTargets(ids: readonly string[], mode?: string) {
    const all = new Map(this.current.shapes.map((s) => [s.id, s]));
    return [...new Set(ids)].map((id) => {
      const s = all.get(id);
      if (!s || s.kind !== 'frame' || s.locked || ancestors(s, all).some((p) => p.locked))
        throw Error('Choose an unlocked frame');
      return { ...s, colorMode: mode };
    });
  }
  applyColorMode(id: string | undefined, frames: readonly string[]) {
    this.edit(this.modeTargets(frames, id));
  }
  setModeColor(mode: string, style: string, fill: string | undefined) {
    const modes = this.current.colorModes ?? [];
    const current = modes.find((m) => m.id === mode);
    if (!current || !this.current.styles?.some((s) => s.id === style)) throw Error('Unknown mode or color');
    const values = { ...current.values };
    if (fill === undefined) delete values[style];
    else values[style] = fill;
    this.editModes(modes.map((m) => (m === current ? { ...m, values } : m)));
  }
  removeColorMode(id: string) {
    const modes = this.current.colorModes ?? [];
    if (!modes.some((m) => m.id === id)) throw Error('Unknown color mode');
    this.editModes(
      modes.filter((m) => m.id !== id),
      this.query({ colorMode: id }).map((s) => ({ ...s, colorMode: undefined })),
    );
  }
  saveColor(name: string, fill: string, targets: readonly string[] = [], id: string = uid()) {
    const styles = [
      ...(this.current.styles ?? []).filter((v) => v.id !== id),
      { id, name: name.trim(), fill },
    ];
    const selected = new Set(targets);
    const changes = this.current.shapes
      .filter((s) => selected.has(s.id))
      .map((s) => ({ ...s, style: id, outline: false }));
    this.edit(changes, [], undefined, undefined, styles);
    return id;
  }
  removeColor(id: string) {
    const current = this.current.styles ?? [];
    if (!current.some((v) => v.id === id)) throw Error('Unknown color style');
    this.edit(
      this.current.shapes.filter((s) => s.style === id).map((s) => ({ ...s, style: undefined })),
      [],
      undefined,
      undefined,
      current.filter((v) => v.id !== id),
    );
  }
  saveTextStyle(name: string, source: Shape, targets: readonly string[] = [source.id], id: string = uid()) {
    const styles = [
      ...(this.current.textStyles ?? []).filter((style) => style.id !== id),
      { id, name: name.trim(), ...textAppearance(source) },
    ];
    const ids = new Set(targets);
    const changes = this.current.shapes.filter((s) => ids.has(s.id));
    if (changes.length !== ids.size || !changes.every(supportsTextStyle))
      throw Error('Choose text or labeled objects');
    this.edit(
      changes.map((s) => ({ ...s, textStyle: id })),
      [],
      undefined,
      undefined,
      undefined,
      styles,
    );
    return id;
  }
  applyTextStyle(id: string | undefined, targets: readonly string[]) {
    if (id !== undefined && !this.current.textStyles?.some((t) => t.id === id))
      throw Error('Unknown text style');
    const ids = new Set(targets);
    const items = this.current.shapes.filter((v) => ids.has(v.id));
    if (items.length !== ids.size || !items.every(supportsTextStyle))
      throw Error('Choose text or labeled objects');
    const changes = items.filter((item) => item.textStyle !== id).map((item) => ({ ...item, textStyle: id }));
    if (changes.length) this.edit(changes);
  }
  renameTextStyle(id: string, name: string) {
    const current = this.current.textStyles ?? [];
    if (!current.some((t) => t.id === id)) throw Error('Unknown text style');
    this.edit(
      [],
      [],
      undefined,
      undefined,
      undefined,
      current.map((t) => (t.id === id ? { ...t, name: name.trim() } : t)),
    );
  }
  removeTextStyle(id: string) {
    const styles = this.current.textStyles ?? [];
    if (!styles.some((t) => t.id === id)) throw Error('Unknown text style');
    this.edit(
      this.query({ textStyle: id }).map((s) => ({ ...s, textStyle: undefined })),
      [],
      undefined,
      undefined,
      undefined,
      styles.filter((t) => t.id !== id),
    );
  }
  private editVariables(variables: PrototypeVariable[], changes: Shape[] = []) {
    this.edit(changes, [], undefined, undefined, undefined, undefined, undefined, undefined, variables);
  }
  createVariable(name: string, initial: VariableValue, id = uid(), labels?: PrototypeVariable['labels']) {
    const current = this.current.variables ?? [];
    if (current.some((v) => v.name === name.trim() || v.id === id)) throw Error('Variable already exists');
    this.editVariables([...current, { id, name: name.trim(), initial, ...(labels && { labels }) }]);
    return id;
  }
  updateVariable(id: string, patch: Partial<Pick<PrototypeVariable, 'name' | 'initial' | 'labels'>>) {
    const variables = this.current.variables ?? [];
    const old = variables.find((v) => v.id === id);
    if (!old) throw Error('Unknown variable');
    const next = {
      id,
      name: patch.name === undefined ? old.name : patch.name.trim(),
      initial: patch.initial === undefined ? old.initial : patch.initial,
      labels: 'labels' in patch ? patch.labels : old.labels,
    };
    if (typeof next.initial !== typeof old.initial) throw Error('Variable type cannot change');
    if (variables.some((v) => v.id !== id && v.name === next.name)) throw Error('Variable already exists');
    this.editVariables(variables.map((v) => (v === old ? next : v)));
  }
  removeVariable(id: string) {
    const variables = this.current.variables ?? [];
    if (!variables.some((v) => v.id === id)) throw Error('Unknown variable');
    const changes = this.current.shapes
      .filter((s) => ruleUses(s, id))
      .map((s) => ({ ...s, ...variableBindings(s, (key) => (key === id ? undefined : key)) }));
    this.editVariables(
      variables.filter((v) => v.id !== id),
      changes,
    );
  }
  edit(
    changes: Shape[],
    removed: string[] = [],
    title?: string,
    pages?: Sheet[],
    styles?: ColorStyle[],
    textStyles?: TextStyle[],
    variantSets?: VariantSet[],
    colorModes?: ColorMode[],
    variables?: PrototypeVariable[],
  ) {
    const before = new Map(this.current.shapes.map((s) => [s.id, s]));
    // A changed source, parent or explicit detach ends the layout link. Keep
    // displayed coordinates so the layer stays in place after detaching.
    changes = changes.map((s) => {
      const prior = before.get(s?.id);
      if (!prior || (prior.parent === s.parent && prior.instanceOf === s.instanceOf)) return s;
      if (prior.designChange === 'moved' && !s.designChange && prior.instanceOf === s.instanceOf) return s;
      if (!prior.layoutLink && !prior.designChange) return s;
      return { ...s, layoutLink: undefined, designChange: undefined };
    });
    // Marks carried through a text replacement use the previous coordinate system.
    // Let the CRDT shift those anchors before reading the normalized ranges.
    const checked = changes.map((s) =>
      s?.marks && s.marks === before.get(s.id)?.marks && s.text !== before.get(s.id)?.text
        ? { ...s, marks: undefined }
        : s,
    );
    validate({ version: 1, title: title ?? this.current.title, shapes: checked, pages });
    if (new Set(changes.map((s) => s.id)).size !== changes.length) throw Error('Duplicate shape');
    const constrained = constrainedEdits(this.current.shapes, changes, removed);
    // A linked layout can change many layers from a single geometry edit.
    // Other boards can still commit only the changed geometry registers.
    if (
      changes.length &&
      !removed.length &&
      title === undefined &&
      !styles &&
      !textStyles &&
      !variantSets &&
      !colorModes &&
      !variables &&
      !pages &&
      !hasProjectedConflicts(this.current) &&
      !this.current.shapes.some((s) => s.layoutLink) &&
      constrained.every((s) => geometryOnly(before.get(s.id), s))
    ) {
      if (!this.isReady()) throw Error('Waiting for initial sync');
      if (constrained !== changes) validate({ version: 1, title: this.current.title, shapes: constrained });
      const rows = this.doc.getMap('shapes');
      for (const s of constrained) {
        const prior = before.get(s.id)!;
        if (
          s.x === prior.x &&
          s.y === prior.y &&
          s.width === prior.width &&
          s.height === prior.height &&
          s.angle === prior.angle
        )
          continue;
        const bounds = geometry(s);
        (rows.get(s.id) as LoroMap).set('geometry', bounds);
        before.set(s.id, { ...prior, ...bounds });
      }
      this.doc.commit();
      this.current = { ...this.current, shapes: [...before.values()] };
      this.listeners.forEach((fn) => fn());
      return;
    }
    changes = constrained;
    // Older instances copied the master's style reference. An instance color
    // override must leave the shared palette and all other objects unchanged.
    changes = changes.map((item) => {
      if (!item.style) return item;
      const old = before.get(item.id);
      const field = item.kind === 'text' ? 'ink' : 'fill';
      return old?.instanceOf && old.style === item.style && (!item.instanceOf || old[field] !== item[field])
        ? { ...item, style: undefined }
        : item;
    });
    if (!styles && this.current.styles?.length) {
      const fills = new Map<string, string>();
      const updates = new Map<string, Record<string, string>>();
      for (const item of changes) {
        const old = before.get(item.id);
        if (!old || !item.style || old.style !== item.style) continue;
        const field = item.kind === 'text' ? 'ink' : 'fill';
        if (old[field] === item[field]) continue;
        const scope = this.current.colorModes?.length ? frameColorMode(old, before) : undefined;
        if (!scope) fills.set(item.style, item[field]);
        else if (this.current.styles.some((t) => t.id === item.style)) {
          if (!updates.has(scope)) updates.set(scope, {});
          updates.get(scope)![item.style] = item[field];
        }
      }
      if (updates.size)
        colorModes = this.current.colorModes!.map((m) =>
          updates.has(m.id) ? { ...m, values: { ...m.values, ...updates.get(m.id) } } : m,
        );
      if (fills.size)
        styles = this.current.styles.map((v) => (fills.has(v.id) ? { ...v, fill: fills.get(v.id)! } : v));
    }
    if (!textStyles && this.current.textStyles?.length) {
      const updates = new Map<string, ReturnType<typeof textAppearance>>();
      for (const item of changes) {
        const prior = before.get(item.id);
        if (
          item.textStyle &&
          prior?.textStyle === item.textStyle &&
          typographyFields.some((k) => item[k] !== prior[k])
        )
          updates.set(item.textStyle, textAppearance(item));
      }
      if (updates.size)
        textStyles = this.current.textStyles.map((t) =>
          updates.has(t.id) ? { id: t.id, name: t.name, ...updates.get(t.id)! } : t,
        );
    }
    if (styles && this.current.colorModes?.length) {
      const valid = new Set(styles.map((v) => v.id));
      colorModes = (colorModes ?? this.current.colorModes).map((m) => {
        const values = Object.entries(m.values);
        if (values.every(([id]) => valid.has(id))) return m;
        return { ...m, values: Object.fromEntries(values.filter(([id]) => valid.has(id))) };
      });
    }
    if (styles || textStyles || variantSets || colorModes || variables)
      validate({
        version: 1,
        title: this.current.title,
        shapes: [],
        styles,
        textStyles,
        variantSets,
        colorModes,
        variables,
      });
    const next = new Map(before);
    const gone = new Set(removed);
    if (gone.size) for (const s of before.values()) if (s.replyTo && gone.has(s.replyTo)) gone.add(s.id);
    const edits = new Map(changes.map((s) => [s.id, s]));
    // Retargeting a wire and removing its old endpoint can be one edit.
    // Explicit removals still win, and changes that leave dangling ends fail.
    if (gone.size)
      for (const old of before.values()) {
        if (old.kind !== 'wire') continue;
        const edge = edits.get(old.id) ?? old;
        if (gone.has(edge.from!) || gone.has(edge.to!)) gone.add(old.id);
      }
    for (const id of gone) next.delete(id);
    for (const item of changes) {
      if (gone.has(item.id)) throw Error('Conflicting operation');
      next.set(item.id, item);
    }
    // Before changing membership, freeze the selected masters of that set.
    // Later renames or removals must not silently retarget other instances.
    const rebase = new Set<string>();
    for (const s of changes) {
      const old = before.get(s.id);
      if (
        old?.variantSet !== s.variantSet ||
        JSON.stringify(old?.variantValues) !== JSON.stringify(s.variantValues)
      ) {
        if (old?.variantSet) rebase.add(old.variantSet);
        if (s.variantSet) rebase.add(s.variantSet);
      }
    }
    for (const id of gone) {
      const family = before.get(id)?.variantSet;
      if (family) rebase.add(family);
    }
    let world: Map<string, Shape> | undefined;
    for (const item of next.values()) {
      let s = item;
      if (s.anchor && gone.has(s.anchor)) {
        world ??= new Map(projectScene(this.current.shapes).map((item) => [item.id, item]));
        const point = world.get(s.id) ?? s;
        s = { ...s, x: point.x, y: point.y, anchor: undefined, pin: undefined };
      }
      if (s.sourceNote && gone.has(s.sourceNote)) s = { ...s, sourceNote: undefined };
      if (s.storyRoot && gone.has(s.storyRoot)) s = { ...s, sourceNote: undefined, storyRoot: undefined };
      const prior = before.get(s.id);
      if (
        s.storySlot &&
        prior &&
        (prior.parent !== s.parent ||
          (s.storySlot.role === 'action' &&
            prior.to !== s.to &&
            (prior.storySlot === s.storySlot || !s.to || s.storySlot.value !== s.text)))
      )
        s = { ...s, storySlot: undefined };
      if (
        s.sourceWire &&
        (gone.has(s.sourceWire) ||
          (prior?.storySlot && !s.storySlot) ||
          (s.parent && gone.has(s.parent)) ||
          (s.to && gone.has(s.to)))
      )
        s = { ...s, sourceWire: undefined };
      if (s.branchOf && gone.has(s.branchOf)) s = { ...s, branchOf: undefined };
      if ((s.to && gone.has(s.to)) || (s.condition && gone.has(s.condition.otherwise)))
        s = { ...s, to: undefined, interaction: undefined, condition: undefined };
      if (
        s.condition &&
        !s.to &&
        before.get(s.id)?.to &&
        !item.to &&
        before.get(s.id)?.condition === s.condition
      )
        s = { ...s, condition: undefined };
      if (s.parent && gone.has(s.parent)) {
        const f = before.get(s.parent);
        const outer = f ? [f, ...ancestors(f, before)] : [];
        let x = s.x,
          y = s.y,
          parent: string | undefined;
        for (const frame of outer) {
          if (!gone.has(frame.id)) {
            parent = frame.id;
            break;
          }
          x += frame.x;
          y += frame.y;
        }
        s = { ...s, x, y, parent };
      }
      if (s.instanceOf) {
        const family = before.get(s.instanceOf)?.variantSet;
        if (family && rebase.has(family)) edits.set(s.id, s);
        const master = next.get(s.instanceOf);
        const source = before.get(s.instanceOf);
        const parent = s.parent && next.get(s.parent);
        if (!master && gone.has(s.instanceOf)) {
          // A disconnected screen remains editable. Only mark a missing layer
          // when its linked screen is still present, never an arbitrary instance.
          const root = parent && (ancestors(parent, next).at(-1) ?? parent);
          const origin = source && (ancestors(source, before).at(-1) ?? source);
          const removed =
            root && root.instanceOf && !gone.has(root.instanceOf) && root.instanceOf === origin?.id;
          s = {
            ...s,
            instanceOf: undefined,
            overrides: undefined,
            layoutLink: undefined,
            designChange: removed ? 'removed' : undefined,
          };
        } else if (master) {
          const old = before.get(s.id);
          // Keep the last displayed position until a reparent is reviewed.
          if (
            parent &&
            parent.instanceOf &&
            old?.instanceOf === master.id &&
            source?.parent !== master.parent &&
            (parent.instanceOf === source?.parent || old.designChange === 'moved')
          ) {
            s = { ...s, designChange: parent.instanceOf === master.parent ? undefined : 'moved' };
          }
          // Only edited dimensions become local. A source change never writes
          // to the copy and cannot win a concurrent edit to a different field.
          if (old?.layoutLink && s.layoutLink && edits.has(s.id) && old.parent === s.parent) {
            const link = { ...s.layoutLink };
            for (const field of linkedLayoutFields(s)) {
              if (s[field] !== old[field] && s.layoutLink[field] === old.layoutLink[field])
                link[field] = s[field];
            }
            s = { ...s, layoutLink: link };
          }
          const overrides = new Set(s.overrides);
          // Detaching the master's named color freezes its local paint. Only
          // instances showing a different mode need an explicit paint override.
          const paint = s.kind === 'text' ? 'ink' : 'fill';
          if (
            old?.instanceOf === master.id &&
            before.get(master.id)?.style &&
            !master.style &&
            !overrides.has(paint) &&
            s[paint] !== master[paint]
          )
            overrides.add(paint);
          if (
            old?.instanceOf === master.id &&
            edits.has(s.id) &&
            JSON.stringify(old.overrides) === JSON.stringify(s.overrides)
          ) {
            for (const k of inherited)
              if (JSON.stringify(old[k as keyof Shape]) !== JSON.stringify(s[k as keyof Shape]))
                overrides.add(k);
          }
          if (overrides.has('marks')) overrides.add('text');
          if (overrides.size !== (s.overrides?.length ?? 0)) s = { ...s, overrides: [...overrides] };
        }
      }
      if (s !== item) {
        next.set(s.id, s);
        edits.set(s.id, s);
      }
    }
    changes = [...edits.values()];
    validate({
      version: 1,
      title: title ?? this.current.title,
      shapes: changes.map((s) =>
        s.marks && s.marks === before.get(s.id)?.marks ? { ...s, marks: undefined } : s,
      ),
      pages,
    });
    if (
      !variantSets &&
      this.current.variantSets?.length &&
      (gone.size || changes.some((s) => s.variantSet !== before.get(s.id)?.variantSet))
    ) {
      const used = new Set([...next.values()].map((s) => s.variantSet));
      const remaining = this.current.variantSets.filter((set) => used.has(set.id));
      if (remaining.length !== this.current.variantSets.length) variantSets = remaining;
    }
    checkRelations(
      next,
      pages ?? this.current.pages,
      textStyles ?? this.current.textStyles,
      variantSets ?? this.current.variantSets,
      colorModes ?? this.current.colorModes,
      variables ?? this.current.variables,
    );
    if (next.size > maxBoardShapes) throw Error('Board is full');
    if (!this.isReady()) throw Error('Waiting for initial sync');
    const rows = this.doc.getMap('shapes');
    if (variables) writeVariables(this.doc, variables, this.current.variables);
    if (colorModes) writeColorModes(this.doc, colorModes, this.current.colorModes);
    if (variantSets) writeSets(this.doc, variantSets, this.current.variantSets);
    if (textStyles) writeTextStyles(this.doc, textStyles, this.current.textStyles);
    if (styles) {
      const palette = this.doc.getMap('styles'),
        prior = new Map(this.current.styles?.map((v) => [v.id, v]));
      for (const { id, name, fill } of styles) {
        const previous = prior.get(id);
        if (!previous || previous.fill !== fill || previous.name !== name) palette.set(id, { name, fill });
        prior.delete(id);
      }
      for (const key of prior.keys()) palette.delete(key);
    }
    if (pages) writePages(this.doc, pages, this.current.pages);
    if (title !== undefined) this.doc.getMap('meta').set('title', title);
    for (const id of gone) rows.delete(id);
    for (const s of changes) {
      const row = rows.get(s.id) as LoroMap | undefined;
      const prev = before.get(s.id);
      if (row && prev?.style && prev.style !== s.style) {
        const field = s.kind === 'text' ? 'ink' : 'fill';
        row.set(field, s[field]);
      }
      if (row && prev?.textStyle && !s.textStyle) {
        // Detachment freezes the displayed fields, even when the style has
        // changed since this particular layer was last written.
        for (const key of typographyFields) {
          const v = s[key];
          if (v === undefined) row.delete(key);
          else row.set(key, v);
        }
      }
      if (row && prev?.instanceOf) {
        const raw = projectShape(s.id, row.toJSON(), () => row);
        const next = { ...s };
        const family = before.get(prev.instanceOf)?.variantSet;
        if (prev.instanceOf !== s.instanceOf || (family && rebase.has(family))) {
          const picks = row.get('variantPicks');
          if (picks instanceof LoroMap) {
            try {
              for (const k of picks.keys()) picks.delete(k);
            } finally {
              picks.free();
            }
          }
        } else next.instanceOf = raw.instanceOf;
        if (s.instanceOf) {
          if (s.layoutLink && prev.layoutLink && s.designChange !== 'moved') {
            for (const field of linkedLayoutFields(s)) next[field] = raw[field];
          }
          for (const field of inherited) {
            if (s.overrides?.includes(field) || (field === 'marks' && s.overrides?.includes('text')))
              continue;
            Object.assign(next, { [field]: raw[field as keyof Shape] });
          }
          if (next.text !== prev.text && next.marks === prev.marks && s.overrides?.includes('text'))
            next.marks = undefined;
        }
        write(row, next, raw);
      } else write(row || rows.setContainer(s.id, new LoroMap()), s, row ? prev : undefined);
    }
    this.doc.commit();
    // Re-read committed rows so Loro text and optional-field normalization stay canonical.
    // For history, remote merges and page changes the affected set isn't known here.
    if (
      colorModes ||
      variables ||
      variantSets ||
      styles ||
      textStyles ||
      this.current.styles?.length ||
      this.current.colorModes?.length ||
      this.current.variables?.length ||
      this.current.textStyles?.length ||
      pages ||
      hasProjectedConflicts(this.current) ||
      [...next.values()].some((s) => s.instanceOf)
    ) {
      this.refresh();
      return;
    }
    for (const { id } of changes)
      next.set(
        id,
        projectShape(id, (rows.get(id) as LoroMap).toJSON(), () => rows.get(id)),
      );
    this.current = {
      ...this.current,
      title: title ?? this.current.title,
      shapes: [...next.values()].sort(compareShapes),
    };
    this.listeners.forEach((fn) => fn());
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
  private refreshHistory(changed: boolean | Set<string> | { geometry: Set<string> }) {
    if (!changed) return;
    if (typeof changed === 'object' && 'geometry' in changed) {
      if (hasProjectedConflicts(this.current) || this.current.shapes.some((s) => s.layoutLink)) {
        this.refresh();
        return;
      }
      const rows = this.doc.getMap('shapes');
      const next: Shape[] = [];
      for (const item of this.current.shapes) {
        if (!changed.geometry.has(item.id)) {
          next.push(item);
          continue;
        }
        const row = rows.get(item.id);
        const transform = row instanceof LoroMap && row.get('geometry');
        if (!transform || typeof transform !== 'object') {
          this.refresh();
          return;
        }
        next.push({ ...item, ...geometry(transform as Shape) });
      }
      this.current = { ...this.current, shapes: next };
      this.listeners.forEach((fn) => fn());
      return;
    }
    if (
      changed === true ||
      this.current.styles?.length ||
      this.current.colorModes?.length ||
      this.current.variables?.length ||
      this.current.textStyles?.length ||
      hasProjectedConflicts(this.current) ||
      this.current.shapes.some((s) => s.instanceOf)
    ) {
      this.refresh();
      return;
    }
    const rows = this.doc.getMap('shapes');
    const shapes = this.current.shapes.map((s) =>
      changed.has(s.id) ? projectShape(s.id, (rows.get(s.id) as LoroMap).toJSON(), () => rows.get(s.id)) : s,
    );
    this.current = { ...this.current, shapes: shapes.sort(compareShapes) };
    this.listeners.forEach((fn) => fn());
  }
  undo() {
    this.refreshHistory(this.history.undo());
  }
  redo() {
    this.refreshHistory(this.history.redo());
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
      const local = this.doc.version(),
        remote = peer.version();
      try {
        if (local.compare(remote) !== 0) return this.doc.export({ mode: 'update', from: remote });
      } finally {
        local.free();
        remote.free();
      }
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
