import { frameLayout } from './frame-layout.js';
import type { BoardTable } from './canvas-table.js';
type Source = {
  getMap(name: string): {
    free?(): void;
    get(key: string): unknown;
    getLastEditor?(key: string): string | undefined;
    toJSON(): Record<string, unknown>;
  };
};

export const maxBoardShapes = 50000;
export const kinds = [
  'frame',
  'rect',
  'diamond',
  'triangle',
  'star',
  'polygon',
  'compound',
  'topic',
  'chevron',
  'callout',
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
  'comment',
  'wire',
] as const;
export type Kind = (typeof kinds)[number];
export const diagramKinds = [
  'rect',
  'ellipse',
  'diamond',
  'triangle',
  'polygon',
  'star',
  'chevron',
  'callout',
] as const satisfies readonly Kind[];
export type DiagramKind = (typeof diagramKinds)[number];
export const isDiagramKind = (kind: Kind): kind is DiagramKind =>
  (diagramKinds as readonly Kind[]).includes(kind);
export const canDisplayVariable = (kind: Kind) =>
  ['text', 'button', 'note', 'rect', 'ellipse'].includes(kind);
export const formats = ['bold', 'italic', 'underline', 'strike'] as const;
export type Format = (typeof formats)[number];
export type Mark = { start: number; end: number; format: Format };
export function validRange(text: string, start: number, end: number) {
  return (
    Number.isInteger(start) &&
    Number.isInteger(end) &&
    start >= 0 &&
    start < end &&
    end <= text.length &&
    !/[\uDC00-\uDFFF]/.test(text.charAt(start)) &&
    !/[\uDC00-\uDFFF]/.test(text.charAt(end))
  );
}
export const constraints = ['start', 'center', 'end', 'stretch', 'scale'] as const;
export type Constraint = (typeof constraints)[number];
export const overlayPositions = ['center', 'top', 'right', 'bottom', 'left'] as const;
export const transitionEffects = [
  'fade',
  'move-left',
  'move-right',
  'move-up',
  'move-down',
  'zoom',
  'smart',
] as const;
export type PrototypeTransition = {
  effect: (typeof transitionEffects)[number];
  duration: number;
  easing: 'ease-out' | 'ease-in-out' | 'linear';
};
export type Overlay = {
  transition?: PrototypeTransition;
  action: 'overlay' | 'swap';
  position?: (typeof overlayPositions)[number];
  dismissOutside?: boolean;
};
type Navigate = { action: 'navigate'; transition: PrototypeTransition };
export type Interaction = Overlay | Navigate | { action: 'close' | 'back' };
export function isOverlay(action: Interaction): action is Overlay {
  return action.action === 'overlay' || action.action === 'swap';
}
export function usesDestination(action: Interaction): action is Overlay | Navigate {
  return action.action === 'navigate' || isOverlay(action);
}
function validTransition(t: PrototypeTransition) {
  return (
    !!t &&
    typeof t === 'object' &&
    !Array.isArray(t) &&
    Object.keys(t).length === 3 &&
    transitionEffects.includes(t.effect) &&
    Number.isInteger(t.duration) &&
    t.duration >= 50 &&
    t.duration <= 2000 &&
    ['ease-out', 'ease-in-out', 'linear'].includes(t.easing)
  );
}
function validInteraction(value: Interaction) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  if (!usesDestination(value))
    return (value.action === 'close' || value.action === 'back') && Object.keys(value).length === 1;
  if (value.action === 'navigate')
    return Object.keys(value).length === 2 && validTransition(value.transition);
  return (
    (value.transition === undefined ||
      (validTransition(value.transition) && value.transition.effect !== 'smart')) &&
    Object.keys(value).every((k) => ['action', 'position', 'dismissOutside', 'transition'].includes(k)) &&
    (value.position === undefined || overlayPositions.includes(value.position)) &&
    (value.dismissOutside === undefined || typeof value.dismissOutside === 'boolean')
  );
}
export type Sizing = 'fixed' | 'fill' | 'hug';
export type VariableValue = string | number | boolean;
export type BooleanLabels = { on: string; off: string };
export type PrototypeVariable = { id: string; name: string; initial: VariableValue; labels?: BooleanLabels };
export type VariableWrite = { variable: string } & (
  { op: 'set'; value: VariableValue } | { op: 'add'; value: number } | { op: 'toggle' }
);
export type Assignment = VariableWrite & { then?: VariableWrite[] };
export type VariableTest = {
  variable: string;
  op: 'eq' | 'ne' | 'lt' | 'lte' | 'gt' | 'gte';
  value: VariableValue;
};
export type Condition = VariableTest & {
  otherwise: string;
  match?: 'all' | 'any';
  tests?: VariableTest[];
};

export const maxRuleSteps = 16;

/** Keep the first operation in its original slot for single-step documents. */
export function assignmentSteps(assignment?: Assignment): VariableWrite[] {
  if (!assignment) return [];
  const { then, ...first } = assignment;
  return [first, ...(then ?? [])];
}
export function conditionTests(condition?: Condition): VariableTest[] {
  if (!condition) return [];
  const { otherwise, match, tests, ...first } = condition;
  return [first, ...(tests ?? [])];
}
export function orderedAssignment(steps: readonly VariableWrite[]): Assignment {
  if (!steps.length || steps.length > maxRuleSteps) throw Error('Invalid assignment count');
  const [first, ...then] = steps;
  return { ...first, ...(then.length && { then }) };
}
export function branchCondition(
  tests: readonly VariableTest[],
  otherwise: string,
  match: 'all' | 'any' = 'all',
): Condition {
  if (!tests.length || tests.length > maxRuleSteps) throw Error('Invalid test count');
  const [first, ...rest] = tests;
  return { ...first, otherwise, ...(rest.length && { match, tests: rest }) };
}

export const wireTips = ['none', 'open', 'arrow', 'triangle', 'diamond', 'circle', 'bar'] as const;
export type WireTip = (typeof wireTips)[number];
export const connectionSides = ['top', 'right', 'bottom', 'left'] as const;
export type ConnectionSide = (typeof connectionSides)[number];
export type EdgePosition = { u: number; v: number };
export type ConnectionPort = ConnectionSide | EdgePosition;
export function validPort(port: unknown): port is ConnectionPort {
  if (typeof port === 'string') return connectionSides.includes(port as ConnectionSide);
  if (
    !port ||
    typeof port !== 'object' ||
    Array.isArray(port) ||
    Object.keys(port).length !== 2 ||
    !Object.hasOwn(port, 'u') ||
    !Object.hasOwn(port, 'v')
  )
    return false;
  const { u, v } = port as EdgePosition;
  return [u, v].every((n) => Number.isFinite(n) && n >= 0 && n <= 1);
}
export function samePort(a?: ConnectionPort, b?: ConnectionPort) {
  return a === b || (typeof a === 'object' && typeof b === 'object' && a.u === b.u && a.v === b.v);
}
export type StorySlot =
  { role: 'title' | 'accent' | 'action'; value: string } | { role: 'index'; value: string; ink: string };
function validStorySlot(slot: StorySlot, kind: Kind) {
  if (
    !slot ||
    typeof slot !== 'object' ||
    Array.isArray(slot) ||
    Object.keys(slot).length !== (slot.role === 'index' ? 3 : 2) ||
    !Object.hasOwn(slot, 'role') ||
    !Object.hasOwn(slot, 'value') ||
    typeof slot.value !== 'string'
  )
    return false;
  switch (slot.role) {
    case 'title':
      return kind === 'text' && slot.value.length <= 128;
    case 'action':
      return kind === 'button' && slot.value.length <= 50;
    case 'index':
      return (
        kind === 'text' &&
        /^(?:[0-9]{2}|[1-9][0-9]{2,4})$/.test(slot.value) &&
        Number(slot.value) <= maxBoardShapes &&
        color(slot.ink)
      );
    case 'accent':
      return kind === 'rect' && color(slot.value);
    default:
      return false;
  }
}

export const layoutFields = ['x', 'y', 'width', 'height', 'angle'] as const;
export type LayoutLink = Partial<Record<(typeof layoutFields)[number], number>> & {
  /** Number of extra branch buttons below this one. */
  above?: number;
};

export type Shape = {
  assignment?: Assignment;
  condition?: Condition;
  displayVariable?: string;
  /** Author-only links to a source note or diagram shape and the first screen. */
  sourceNote?: string;
  /** Diagram connector behind a generated prototype action. Never exported for playback. */
  sourceWire?: string;
  storyRoot?: string;
  /** Last generated field, used to preserve subsequent edits. */
  storySlot?: StorySlot;
  /** Optional starting point while a frame is at the top level. */
  flowName?: string;
  viewportWidth?: number;
  viewportHeight?: number;
  fixedOnScroll?: boolean;
  sizingX?: Sizing;
  sizingY?: Sizing;
  insets?: { top: number; right: number; bottom: number; left: number };
  rowGap?: number;
  horizontal?: Constraint;
  vertical?: Constraint;
  name?: string;
  library?: boolean;
  variantSet?: string;
  variantValues?: string[];
  id: string;
  kind: Kind;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  z: number;
  fill: string;
  gradient?: { type: 'linear' | 'radial'; angle: number; color: string };
  ink: string;
  text: string;
  marks?: Mark[];
  size: number;
  /** Unitless multiplier of font size. */
  lineHeight?: number;
  /** Tracking in em. */
  letterSpacing?: number;
  parent?: string;
  to?: string;
  /** A link without an explicit interaction navigates as before. */
  interaction?: Interaction;
  from?: string;
  /** Local sides or normalized outline points. Missing ports are chosen automatically. */
  fromPort?: ConnectionPort;
  toPort?: ConnectionPort;
  /** Curve midpoint offset in board units. Positive is down for horizontal links, right for vertical. */
  bend?: number;
  /** Recompute a clear path for a curved or elbow wire. Manual controls stay stored. */
  autoRoute?: boolean;
  /** Ordered offsets from the midpoint of the two attachment points, in board units. */
  waypoints?: [number, number][];
  /** Label distance along the route, in whole percentages from the source. */
  labelPercent?: number;
  routing?: 'straight' | 'elbow' | 'curve';
  replyTo?: string;
  /** Root comment target. x and y retain the last explicit page position. */
  anchor?: string;
  pin?: { u: number; v: number };
  branchOf?: string;
  collapsed?: boolean;
  resolved?: boolean;
  crop?: ImageCrop;
  source?: string;
  points?: number[][];
  contours?: number[][][][];
  closed?: boolean;
  noStroke?: boolean;
  interior?: string;
  table?: BoardTable;
  crossAlign?: 'start' | 'center' | 'end' | 'stretch';
  distribute?: 'start' | 'center' | 'end' | 'between';
  layout?: 'free' | 'vertical' | 'horizontal' | 'grid';
  /** Editor-only reference geometry, independent of auto layout. */
  layoutGrids?: LayoutGrid[];
  component?: string;
  props?: Record<string, string>;
  style?: string;
  colorMode?: string;
  textStyle?: string;
  /** Fit the displayed label to a diagram outline. Never changes the authored size. */
  fitText?: boolean;
  page?: string;
  group?: string;
  locked?: boolean;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  font?: 'Helvetica' | 'Georgia' | 'monospace';
  weight?: number;
  sides?: number;
  innerRadius?: number;
  stroke?: string;
  dash?: 'solid' | 'dashed' | 'dotted' | 'short-dash' | 'long-dash' | 'dash-dot';
  /** Preset for endpoints without an explicit tip. */
  arrowheads?: 'end' | 'both' | 'none';
  startTip?: WireTip;
  endTip?: WireTip;
  reverse?: boolean;
  flip?: boolean;
  outline?: boolean;
  gap?: number;
  padding?: number;
  opacity?: number;
  radius?: number;
  hidden?: boolean;
  instanceOf?: string;
  overrides?: string[];
  /** Local layout overrides. Missing fields follow the original layer. */
  layoutLink?: LayoutLink;
  /** A source was removed or moved to another parent. Review before changing the copy. */
  designChange?: 'removed' | 'moved';
};
export type VariantSet = { id: string; name: string; axes: string[]; kind: Kind };
const variantLabel = (v: unknown) =>
  typeof v === 'string' && v === v.trim() && v.length > 0 && v.length <= 80;
function variantList(value: unknown) {
  return (
    Array.isArray(value) && value.length > 0 && value.length <= 6 && Array.from(value).every(variantLabel)
  );
}
export function canBeVariant(s: Shape) {
  return (
    !s.instanceOf &&
    [
      'button',
      'rect',
      'text',
      'ellipse',
      'note',
      'diamond',
      'polygon',
      'star',
      'triangle',
      'chevron',
      'callout',
    ].includes(s.kind)
  );
}
/** Page-local editor guides. An x coordinate describes a vertical line. */
export type RulerGuide = { id: string; axis: 'x' | 'y'; position: number; locked?: boolean };
type GridPaint = { color?: string; opacity?: number; hidden?: boolean };
export type LayoutGrid = GridPaint &
  (
    | { kind: 'square'; size: number }
    | {
        kind: 'columns' | 'rows';
        count: number;
        gutter: number;
        margin: number;
        alignment: 'stretch';
        size?: never;
      }
    | {
        kind: 'columns' | 'rows';
        count: number;
        gutter: number;
        margin: number;
        alignment: 'start' | 'center' | 'end';
        size: number;
      }
  );
export const maxFrameGrids = 8;
export type Sheet = { id: string; name: string; guides?: RulerGuide[] };
export const maxPageGuides = 512;
export const typographyFields = ['size', 'font', 'bold', 'lineHeight', 'letterSpacing'] as const;
export type TextStyle = {
  id: string;
  name: string;
  size: number;
  font?: Shape['font'];
  bold: boolean;
  lineHeight: number;
  letterSpacing: number;
};
export function textAppearance(s: Shape): Omit<TextStyle, 'id' | 'name'> {
  return {
    size: s.size,
    ...(s.font && { font: s.font }),
    bold: !!s.bold,
    lineHeight: s.lineHeight ?? (s.kind === 'note' ? 1.4 : 1.25),
    letterSpacing: s.letterSpacing ?? (s.kind === 'text' ? -0.025 : -0.02),
  };
}
export function supportsTextStyle(s: Shape) {
  return !s.instanceOf && (['text', 'note', 'button'].includes(s.kind) || isDiagramKind(s.kind));
}
export type ColorMode = { id: string; name: string; values: Record<string, string> };
export type ColorStyle = { id: string; name: string; fill: string };
export type DocumentData = {
  variables?: PrototypeVariable[];
  styles?: ColorStyle[];
  colorModes?: ColorMode[];
  textStyles?: TextStyle[];
  variantSets?: VariantSet[];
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
      star: [150, 150],
      polygon: [150, 150],
      triangle: [160, 140],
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
  'id name sourceNote sourceWire storyRoot storySlot library variantSet variantValues horizontal vertical flowName assignment condition displayVariable viewportWidth viewportHeight fixedOnScroll sizingX sizingY insets rowGap layoutGrids kind x y width height angle z fill gradient ink text marks size lineHeight letterSpacing parent to interaction from fromPort toPort routing bend autoRoute waypoints labelPercent replyTo anchor pin branchOf collapsed resolved crop source points contours closed noStroke interior table layout crossAlign distribute component props style colorMode textStyle fitText page group locked align bold weight sides innerRadius stroke dash arrowheads startTip endTip reverse flip outline font gap padding opacity radius hidden instanceOf overrides layoutLink designChange'.split(
    ' ',
  ),
);
const strings = (o: unknown) =>
  o && typeof o === 'object' && !Array.isArray(o) && Object.values(o).every((v) => typeof v === 'string');
function validContours(value: unknown) {
  let total = 0;
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (poly) =>
        Array.isArray(poly) &&
        poly.length > 0 &&
        poly.every(
          (ring) =>
            Array.isArray(ring) &&
            ring.length >= 4 &&
            (total += ring.length) <= 50000 &&
            ring.every(
              (p) =>
                Array.isArray(p) && p.length === 2 && p.every((v) => Number.isFinite(v) && v >= 0 && v <= 1),
            ) &&
            ring[0][0] === ring.at(-1)[0] &&
            ring[0][1] === ring.at(-1)[1],
        ),
    )
  );
}
function scalar(value: unknown) {
  return typeof value === 'string' ? value.length <= 256 : typeof value === 'boolean' || number(value);
}
function validWrite(a: VariableWrite) {
  if (!a || typeof a !== 'object' || Array.isArray(a) || !key(a.variable)) return false;
  if (a.op === 'toggle') return Object.keys(a).length === 2;
  return (
    Object.keys(a).length === 3 && (a.op === 'add' ? number(a.value) : a.op === 'set' && scalar(a.value))
  );
}
function validTest(t: VariableTest) {
  return (
    !!t &&
    typeof t === 'object' &&
    !Array.isArray(t) &&
    Object.keys(t).length === 3 &&
    key(t.variable) &&
    scalar(t.value) &&
    (t.op === 'eq' || t.op === 'ne' || (['lt', 'lte', 'gt', 'gte'].includes(t.op) && number(t.value)))
  );
}
function validTail<T>(items: T[], check: (item: T) => boolean) {
  return (
    Array.isArray(items) && items.length > 0 && items.length < maxRuleSteps && Array.from(items).every(check)
  );
}
function validAssignment(a: Assignment) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return false;
  const { then, ...first } = a;
  return validWrite(first) && (then === undefined || validTail(then, validWrite));
}
function validCondition(c: Condition) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  const { otherwise, tests, match, ...first } = c;
  return (
    key(otherwise) &&
    validTest(first) &&
    (tests === undefined
      ? match === undefined
      : (match === 'any' || match === 'all') && validTail(tests, validTest))
  );
}
export function ruleUses(s: Shape, id: string) {
  return (
    s.displayVariable === id ||
    s.assignment?.variable === id ||
    s.condition?.variable === id ||
    s.assignment?.then?.some((step) => step.variable === id) ||
    s.condition?.tests?.some((test) => test.variable === id)
  );
}

export function variableSubset(variables: PrototypeVariable[] | undefined, shapes: readonly Shape[]) {
  if (!variables?.length) return;
  const used = new Set<string>();
  for (const s of shapes) {
    if (s.assignment) for (const step of assignmentSteps(s.assignment)) used.add(step.variable);
    if (s.condition) for (const test of conditionTests(s.condition)) used.add(test.variable);
    if (s.displayVariable) used.add(s.displayVariable);
  }
  return used.size ? variables.filter((v) => used.has(v.id)) : undefined;
}

// A partial branch must never become an unconditional jump.
export function portableLinks(s: Shape, lookup: (id: string) => string | undefined) {
  const to = s.to && lookup(s.to);
  const otherwise = s.condition && lookup(s.condition.otherwise);
  if (s.condition && (!otherwise || !to))
    return { to: undefined, interaction: undefined, condition: undefined, assignment: undefined };
  return {
    to,
    interaction: s.to && !to ? undefined : s.interaction,
    condition: s.condition && otherwise ? { ...s.condition, otherwise } : undefined,
  };
}
export function variableBindings(s: Shape, lookup: (id: string) => string | undefined) {
  function remap<T extends { variable: string }, R>(original: R, steps: T[], build: (items: T[]) => R) {
    let changed = false;
    const updated: T[] = [];
    for (const step of steps) {
      const variable = lookup(step.variable);
      if (!variable) return;
      changed ||= variable !== step.variable;
      updated.push({ ...step, variable });
    }
    return changed ? build(updated) : original;
  }
  const assignment = s.assignment && remap(s.assignment, assignmentSteps(s.assignment), orderedAssignment);
  const c = s.condition;
  const condition = c && remap(c, conditionTests(c), (items) => branchCondition(items, c.otherwise, c.match));
  return {
    assignment,
    condition,
    displayVariable: s.displayVariable && lookup(s.displayVariable),
    ...(c && !condition && { to: undefined, interaction: undefined }),
  };
}

export function validLayoutGrid(grid: LayoutGrid) {
  if (
    !grid ||
    typeof grid !== 'object' ||
    Array.isArray(grid) ||
    (grid.color !== undefined && !color(grid.color)) ||
    (grid.opacity !== undefined && (!number(grid.opacity) || grid.opacity < 0 || grid.opacity > 1)) ||
    (grid.hidden !== undefined && typeof grid.hidden !== 'boolean')
  )
    return false;
  const painted = ['kind', 'color', 'opacity', 'hidden'];
  const sized = grid.size !== undefined && number(grid.size) && grid.size >= 1 && grid.size <= 1000000;
  if (grid.kind === 'square')
    return sized && Object.keys(grid).every((k) => k === 'size' || painted.includes(k));
  return (
    (grid.kind === 'columns' || grid.kind === 'rows') &&
    Number.isInteger(grid.count) &&
    grid.count >= 1 &&
    grid.count <= 100 &&
    [grid.margin, grid.gutter].every((n) => number(n) && n >= 0 && n <= 1000000) &&
    (grid.alignment === 'stretch'
      ? grid.size === undefined
      : ['start', 'center', 'end'].includes(grid.alignment) && sized) &&
    Object.keys(grid).every((k) => [...painted, 'count', 'size', 'alignment', 'margin', 'gutter'].includes(k))
  );
}
function validRulerGuide(g: RulerGuide) {
  return (
    !!g &&
    key(g.id) &&
    (g.axis === 'x' || g.axis === 'y') &&
    number(g.position) &&
    (g.locked === undefined || typeof g.locked === 'boolean') &&
    Object.keys(g).every((k) => ['id', 'axis', 'position', 'locked'].includes(k))
  );
}
export function validate(data: DocumentData) {
  if (
    data?.variables !== undefined &&
    (!Array.isArray(data.variables) ||
      data.variables.length > 1000 ||
      data.variables.some(
        (v) =>
          !v ||
          Object.keys(v).some((k) => !['id', 'name', 'initial', 'labels'].includes(k)) ||
          (v.labels !== undefined &&
            (typeof v.initial !== 'boolean' ||
              !v.labels ||
              Array.isArray(v.labels) ||
              Object.keys(v.labels).length !== 2 ||
              ![v.labels.on, v.labels.off].every(
                (label) =>
                  typeof label === 'string' &&
                  label.trim() === label &&
                  label.length > 0 &&
                  label.length <= 80 &&
                  !/[\r\n]/.test(label),
              ))) ||
          !key(v.id) ||
          typeof v.name !== 'string' ||
          !v.name ||
          v.name !== v.name.trim() ||
          v.name.length > 80 ||
          /[\r\n]/.test(v.name) ||
          !scalar(v.initial),
      ) ||
      new Set(data.variables.map((v) => v.id)).size !== data.variables.length)
  )
    throw Error('Invalid variables');
  if (
    !data ||
    data.version !== 1 ||
    typeof data.title !== 'string' ||
    !Array.isArray(data.shapes) ||
    data.shapes.length > maxBoardShapes
  )
    throw Error('Unsupported board');
  if (
    (data.grid !== undefined && !['plain', 'grid', 'dots'].includes(data.grid)) ||
    (data.paper !== undefined && !color(data.paper))
  )
    throw Error('Invalid paper settings');
  if (
    data.styles !== undefined &&
    (!Array.isArray(data.styles) ||
      data.styles.length > 1000 ||
      data.styles.some(
        (v) =>
          !v ||
          !key(v.id) ||
          typeof v.name !== 'string' ||
          !v.name.trim() ||
          v.name.length > 100 ||
          !color(v.fill) ||
          Object.keys(v).length !== 3,
      ) ||
      new Set(data.styles.map((v) => v.id)).size !== data.styles.length)
  )
    throw Error('Invalid color styles');
  if (
    data.textStyles !== undefined &&
    (!Array.isArray(data.textStyles) ||
      data.textStyles.length > 1000 ||
      data.textStyles.some(
        (t) =>
          !t ||
          !key(t.id) ||
          typeof t.name !== 'string' ||
          !t.name.trim() ||
          t.name.length > 100 ||
          Object.keys(t).some((k) => !['name', 'id', ...typographyFields].includes(k)) ||
          typeof t.bold !== 'boolean' ||
          !number(t.size) ||
          t.size <= 0 ||
          t.size > 500 ||
          !number(t.lineHeight) ||
          t.lineHeight < 0.5 ||
          t.lineHeight > 5 ||
          !number(t.letterSpacing) ||
          t.letterSpacing < -0.2 ||
          t.letterSpacing > 2 ||
          (t.font !== undefined && !['Helvetica', 'Georgia', 'monospace'].includes(t.font)),
      ) ||
      new Set(data.textStyles.map((t) => t.id)).size !== data.textStyles.length)
  )
    throw Error('Invalid text styles');
  if (
    data.variantSets !== undefined &&
    (!Array.isArray(data.variantSets) ||
      data.variantSets.length > 1000 ||
      data.variantSets.some(
        (set) =>
          !set ||
          !key(set.id) ||
          !variantLabel(set.name) ||
          !variantList(set.axes) ||
          new Set(set.axes.map((v) => v.toLowerCase())).size !== set.axes.length ||
          !kinds.includes(set.kind) ||
          Object.keys(set).length !== 4,
      ) ||
      new Set(data.variantSets.map((set) => set.id)).size !== data.variantSets.length)
  )
    throw Error('Invalid variant set');
  if (
    data.colorModes !== undefined &&
    (!Array.isArray(data.colorModes) ||
      data.colorModes.length > 100 ||
      data.colorModes.some(
        (mode) =>
          !mode ||
          !key(mode.id) ||
          !variantLabel(mode.name) ||
          Object.keys(mode).length !== 3 ||
          !strings(mode.values) ||
          Object.keys(mode.values).length > 1000 ||
          Object.entries(mode.values).some(([id, value]) => !key(id) || !color(value)),
      ) ||
      new Set(data.colorModes.map((t) => t.id)).size !== data.colorModes.length)
  )
    throw Error('Invalid color modes');
  if (data.pages !== undefined) {
    if (
      !Array.isArray(data.pages) ||
      !data.pages.length ||
      data.pages.length > 1000 ||
      data.pages.some((p) => !p || !key(p.id) || typeof p.name !== 'string') ||
      new Set(data.pages.map((p) => p.id)).size !== data.pages.length
    )
      throw Error('Invalid pages');
    for (const page of data.pages) {
      if (page.guides === undefined) continue;
      if (
        !Array.isArray(page.guides) ||
        page.guides.length > maxPageGuides ||
        page.guides.some((g) => !validRulerGuide(g)) ||
        new Set(page.guides.map((g) => g.id)).size !== page.guides.length
      )
        throw Error('Invalid page guides');
    }
  }
  const seen = new Set<string>();
  for (const s of data.shapes) {
    if (
      !s ||
      Object.keys(s).some((k) => !fields.has(k)) ||
      !key(s.id) ||
      (s.sourceWire !== undefined && (s.kind !== 'button' || !key(s.sourceWire))) ||
      (s.sourceNote !== undefined && (s.kind !== 'frame' || !key(s.sourceNote))) ||
      (s.storyRoot !== undefined && (s.kind !== 'frame' || !key(s.storyRoot))) ||
      (s.storySlot !== undefined && !validStorySlot(s.storySlot, s.kind)) ||
      (s.variantSet !== undefined && !key(s.variantSet)) ||
      (s.variantValues !== undefined && !variantList(s.variantValues)) ||
      (s.colorMode !== undefined && (s.kind !== 'frame' || !key(s.colorMode))) ||
      (s.library !== undefined &&
        (typeof s.library !== 'boolean' ||
          !!s.instanceOf ||
          ['frame', 'comment', 'wire'].includes(s.kind))) ||
      (s.name !== undefined && (typeof s.name !== 'string' || s.name.length > 160)) ||
      [s.gap, s.padding, s.radius].some((n) => n !== undefined && (!number(n) || n < 0 || n > 10000)) ||
      (s.opacity !== undefined && (!number(s.opacity) || s.opacity < 0 || s.opacity > 1)) ||
      (s.assignment !== undefined &&
        (s.kind === 'wire' || s.kind === 'comment' || !validAssignment(s.assignment))) ||
      (s.condition !== undefined &&
        (s.kind === 'wire' || s.kind === 'comment' || !validCondition(s.condition))) ||
      (s.displayVariable !== undefined && (!key(s.displayVariable) || !canDisplayVariable(s.kind))) ||
      (s.interaction !== undefined &&
        (s.kind === 'wire' || s.kind === 'comment' || !validInteraction(s.interaction))) ||
      (s.hidden !== undefined && typeof s.hidden !== 'boolean') ||
      (s.instanceOf !== undefined && !key(s.instanceOf)) ||
      (s.designChange !== undefined &&
        (s.kind === 'wire' ||
          s.kind === 'comment' ||
          (s.designChange !== 'removed' && s.designChange !== 'moved'))) ||
      (s.layoutLink !== undefined &&
        (!s.instanceOf ||
          !s.layoutLink ||
          typeof s.layoutLink !== 'object' ||
          Array.isArray(s.layoutLink) ||
          Object.entries(s.layoutLink).some(([k, v]) => {
            if (!number(v)) return true;
            if (k === 'above') return s.kind !== 'button' || !Number.isInteger(v) || v < 1 || v > 11;
            if (k === 'width' || k === 'height') return v <= 0;
            return k !== 'x' && k !== 'y' && k !== 'angle';
          }))) ||
      (s.overrides !== undefined &&
        (!Array.isArray(s.overrides) || !s.overrides.every((k) => inherited.includes(k)))) ||
      seen.has(s.id) ||
      !kinds.includes(s.kind) ||
      typeof s.text !== 'string' ||
      (s.marks !== undefined &&
        (!Array.isArray(s.marks) ||
          s.marks.some((m) => !m || !formats.includes(m.format) || !validRange(s.text, m.start, m.end)))) ||
      !Number.isFinite(s.z) ||
      ![s.x, s.y, s.width, s.height, s.size, s.angle].every(number) ||
      Math.min(s.size, s.width, s.height) <= 0 ||
      s.size > 500 ||
      (s.lineHeight !== undefined && (!number(s.lineHeight) || s.lineHeight < 0.5 || s.lineHeight > 5)) ||
      (s.letterSpacing !== undefined &&
        (!number(s.letterSpacing) || s.letterSpacing < -0.2 || s.letterSpacing > 2)) ||
      !color(s.fill) ||
      !color(s.ink) ||
      (s.gradient !== undefined &&
        (!s.gradient ||
          !['linear', 'radial'].includes(s.gradient.type) ||
          !color(s.gradient.color) ||
          !number(s.gradient.angle) ||
          s.gradient.angle < 0 ||
          s.gradient.angle > 360 ||
          Object.keys(s.gradient).length !== 3)) ||
      (s.font !== undefined && !['Helvetica', 'Georgia', 'monospace'].includes(s.font)) ||
      (s.align !== undefined && !['left', 'center', 'right'].includes(s.align)) ||
      [s.locked, s.bold, s.reverse, s.flip, s.outline].some(
        (v) => v !== undefined && typeof v !== 'boolean',
      ) ||
      (s.sides !== undefined &&
        (!['star', 'polygon'].includes(s.kind) ||
          !Number.isInteger(s.sides) ||
          s.sides < 3 ||
          s.sides > 32)) ||
      (s.innerRadius !== undefined &&
        (s.kind !== 'star' || !number(s.innerRadius) || s.innerRadius < 0.05 || s.innerRadius > 0.95)) ||
      (s.stroke !== undefined && !color(s.stroke)) ||
      (s.dash !== undefined &&
        !['solid', 'dashed', 'dotted'].includes(s.dash) &&
        (s.kind !== 'wire' || !['short-dash', 'long-dash', 'dash-dot'].includes(s.dash))) ||
      (s.startTip !== undefined && (s.kind !== 'wire' || !wireTips.includes(s.startTip))) ||
      (s.endTip !== undefined && (s.kind !== 'wire' || !wireTips.includes(s.endTip))) ||
      (s.arrowheads !== undefined &&
        (s.kind !== 'wire' || !['end', 'both', 'none'].includes(s.arrowheads))) ||
      (s.weight !== undefined && (!number(s.weight) || s.weight < 1 || s.weight > 40)) ||
      [s.parent, s.to, s.style, s.component, s.page, s.group].some((k) => k !== undefined && !key(k)) ||
      [s.horizontal, s.vertical].some((c) => c !== undefined && !constraints.includes(c)) ||
      [s.sizingX, s.sizingY].some(
        (v) =>
          v !== undefined &&
          (!['fixed', 'fill', 'hug'].includes(v) ||
            ['wire', 'comment', 'path', 'arrow', 'line'].includes(s.kind) ||
            (v === 'hug' && s.kind !== 'frame')),
      ) ||
      (s.flowName !== undefined &&
        (s.kind !== 'frame' ||
          typeof s.flowName !== 'string' ||
          !s.flowName ||
          s.flowName !== s.flowName.trim() ||
          s.flowName.length > 80 ||
          /[\r\n]/.test(s.flowName))) ||
      [s.viewportWidth, s.viewportHeight].some(
        (n) => n !== undefined && (s.kind !== 'frame' || !number(n) || n < 1 || n > 1000000),
      ) ||
      (s.fixedOnScroll !== undefined &&
        (typeof s.fixedOnScroll !== 'boolean' || s.kind === 'wire' || s.kind === 'comment')) ||
      (s.rowGap !== undefined &&
        (s.kind !== 'frame' || !number(s.rowGap) || s.rowGap < 0 || s.rowGap > 10000)) ||
      (s.insets !== undefined &&
        (s.kind !== 'frame' ||
          !s.insets ||
          Object.keys(s.insets).length !== 4 ||
          ![s.insets.top, s.insets.right, s.insets.bottom, s.insets.left].every(
            (n) => number(n) && n >= 0 && n <= 10000,
          ))) ||
      (s.crossAlign !== undefined &&
        (s.kind !== 'frame' || !['start', 'center', 'end', 'stretch'].includes(s.crossAlign))) ||
      (s.distribute !== undefined &&
        (s.kind !== 'frame' || !['start', 'center', 'end', 'between'].includes(s.distribute))) ||
      (s.layout !== undefined && !['free', 'horizontal', 'vertical', 'grid'].includes(s.layout)) ||
      (s.layoutGrids !== undefined &&
        (s.kind !== 'frame' ||
          !Array.isArray(s.layoutGrids) ||
          !s.layoutGrids.length ||
          s.layoutGrids.length > maxFrameGrids ||
          !Array.from(s.layoutGrids).every(validLayoutGrid))) ||
      (s.props !== undefined && !strings(s.props)) ||
      (s.kind === 'wire'
        ? !key(s.from) || !key(s.to) || s.from === s.to || !!s.parent || !!s.instanceOf
        : s.from !== undefined) ||
      (s.waypoints !== undefined &&
        (s.kind !== 'wire' ||
          !Array.isArray(s.waypoints) ||
          s.waypoints.length < 1 ||
          s.waypoints.length > 32 ||
          !Array.from(s.waypoints).every(
            (pair) => Array.isArray(pair) && pair.length === 2 && number(pair[0]) && number(pair[1]),
          ))) ||
      (s.labelPercent !== undefined &&
        (s.kind !== 'wire' ||
          !Number.isInteger(s.labelPercent) ||
          s.labelPercent < 5 ||
          s.labelPercent > 95)) ||
      [s.fromPort, s.toPort].some((side) => side !== undefined && (s.kind !== 'wire' || !validPort(side))) ||
      (s.autoRoute !== undefined && (s.kind !== 'wire' || typeof s.autoRoute !== 'boolean')) ||
      (s.bend !== undefined && (s.kind !== 'wire' || !number(s.bend) || Math.abs(s.bend) > 10000)) ||
      (s.routing !== undefined &&
        (s.kind !== 'wire' || !['straight', 'elbow', 'curve'].includes(s.routing))) ||
      (s.branchOf !== undefined && (s.kind !== 'topic' || !key(s.branchOf))) ||
      (s.collapsed !== undefined && (s.kind !== 'topic' || typeof s.collapsed !== 'boolean')) ||
      (s.kind === 'topic' && !!s.parent) ||
      (s.fitText !== undefined && (typeof s.fitText !== 'boolean' || !isDiagramKind(s.kind))) ||
      (s.textStyle !== undefined && (!key(s.textStyle) || !supportsTextStyle(s))) ||
      (s.anchor !== undefined && (s.kind !== 'comment' || !!s.replyTo || !key(s.anchor))) ||
      (s.pin !== undefined &&
        (s.kind !== 'comment' ||
          !!s.replyTo ||
          !s.pin ||
          Object.keys(s.pin).length !== 2 ||
          ![s.pin.u, s.pin.v].every((n) => number(n) && n >= 0 && n <= 1))) ||
      (s.replyTo !== undefined && (s.kind !== 'comment' || !key(s.replyTo))) ||
      (s.resolved !== undefined &&
        (s.kind !== 'comment' || s.replyTo !== undefined || typeof s.resolved !== 'boolean')) ||
      (s.kind === 'comment' &&
        (!s.text.trim() || s.text.length > 4000 || s.parent || s.to || s.instanceOf)) ||
      (s.crop !== undefined && (s.kind !== 'image' || !s.source || !validCrop(s.crop))) ||
      (s.source !== undefined &&
        (typeof s.source !== 'string' ||
          !/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(s.source))) ||
      (s.kind === 'compound' ? !validContours(s.contours) : s.contours !== undefined) ||
      (s.noStroke !== undefined && (s.kind !== 'path' || typeof s.noStroke !== 'boolean')) ||
      (s.closed !== undefined &&
        (s.kind !== 'path' ||
          typeof s.closed !== 'boolean' ||
          (s.closed && (!Array.isArray(s.points) || s.points.length < 3)))) ||
      (s.interior !== undefined && (s.kind !== 'path' || !color(s.interior))) ||
      (s.points !== undefined &&
        (!Array.isArray(s.points) ||
          s.points.length > 50000 ||
          !s.points.every(
            (p) =>
              Array.isArray(p) &&
              (p.length === 2 || (s.kind === 'path' && p.length === 6)) &&
              p.every(number),
          )))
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
type RootMap = ReturnType<Source['getMap']>;
function readPages(map: RootMap, lines: RootMap) {
  const pages = Object.entries(map.toJSON()).map(([id, row]) => ({
    id,
    ...(row as { name: string; position: number }),
  }));
  const ordered: Sheet[] = pages
    .sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : 1))
    .map(({ id, name }) => ({ id, name }));
  const entries = Object.entries(lines.toJSON());
  if (entries.length) {
    // Older boards have an implicit first page. A concurrent deletion wins
    // over a guide move, without recreating an otherwise empty page.
    if (!ordered.length) ordered.push({ ...firstSheet });
    const byPage = new Map(ordered.map((p) => [p.id, p]));
    for (const [keyName, row] of entries) {
      const [page, id, ...tail] = keyName.split(':');
      if (
        !key(page) ||
        !key(id) ||
        tail.length ||
        !row ||
        typeof row !== 'object' ||
        Array.isArray(row) ||
        'id' in row
      )
        throw Error('Invalid page guide');
      const guide = { ...row, id } as RulerGuide;
      if (!validRulerGuide(guide)) throw Error('Invalid page guide');
      const owner = byPage.get(page);
      if (!owner) {
        if (map.getLastEditor?.(page) !== undefined) continue;
        throw Error('Unknown guide page');
      }
      (owner.guides ??= []).push(guide);
    }
    for (const sheet of ordered) sheet.guides?.sort((a, b) => (a.id < b.id ? -1 : 1));
  }
  return ordered.length ? { pages: ordered } : {};
}
type RichRow = {
  free?(): void;
  get: (key: string) => {
    free?(): void;
    toDelta?: () => { insert: string; attributes?: Record<string, unknown> }[];
  };
};
const variantConflicts = new WeakSet<Shape>();
export const hasVariantConflict = (s: Shape) => variantConflicts.has(s);
type Choices = Record<string, [setId: string, value: string]>;
export function projectShape(
  id: string,
  obj: unknown,
  lookup?: () => unknown,
  choices?: Map<string, Choices>,
) {
  const { geometry, rich, variantPicks, ...fields } = obj as Record<string, unknown>;
  if (variantPicks !== undefined) {
    if (
      !variantPicks ||
      typeof variantPicks !== 'object' ||
      Array.isArray(variantPicks) ||
      Object.entries(variantPicks).some(
        ([axis, pick]) =>
          !/^[0-5]$/.test(axis) ||
          !Array.isArray(pick) ||
          pick.length !== 2 ||
          !key(pick[0]) ||
          !variantLabel(pick[1]),
      )
    )
      throw Error('Invalid variant picks');
    if (Object.keys(variantPicks).length) choices?.set(id, variantPicks as Choices);
  }
  const result = { ...fields, ...(geometry as object), id } as Shape;
  // A concurrent edit can set shape-specific fields on a row whose kind
  // has just changed. Keep the CRDT values for undo, but never export them
  // on incompatible kinds. File/graph parsing still validates every field.
  if (isDiagramKind(result.kind) || result.kind === 'note') {
    if (result.kind === 'note' && typeof result.fitText === 'boolean') delete result.fitText;
    if (!canDisplayVariable(result.kind) && key(result.displayVariable)) delete result.displayVariable;
    if (
      result.kind !== 'star' &&
      typeof result.innerRadius === 'number' &&
      result.innerRadius >= 0.05 &&
      result.innerRadius <= 0.95
    )
      delete result.innerRadius;
    if (
      result.kind !== 'star' &&
      result.kind !== 'polygon' &&
      result.sides !== undefined &&
      Number.isInteger(result.sides) &&
      result.sides >= 3 &&
      result.sides <= 32
    )
      delete result.sides;
  }
  if (fields.overrides && typeof fields.overrides === 'object' && !Array.isArray(fields.overrides)) {
    result.overrides = Object.keys(fields.overrides).sort();
  }
  if (rich) {
    const text = (lookup?.() as RichRow)?.get('text');
    let deltas;
    try {
      deltas = text?.toDelta?.();
    } finally {
      text?.free?.();
    }
    if (!deltas) throw Error('Missing formatted text');
    let offset = 0;
    const marks: Mark[] = [];
    const last = new Map<Format, Mark>();
    for (const { insert, attributes } of deltas) {
      for (const format of formats)
        if (attributes?.[format] === true) {
          const prior = last.get(format);
          if (prior && prior.end === offset) prior.end += insert.length;
          else {
            const mark = { start: offset, end: offset + insert.length, format };
            marks.push(mark);
            last.set(format, mark);
          }
        }
      offset += insert.length;
    }
    if (marks.length) result.marks = marks;
  }
  return result;
}
export function compareShapes(a: Shape, b: Shape) {
  return a.z - b.z || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
// A remote deletion can race a valid reference created on another replica.
// Filter only proven tombstones. Preserve Loro history so undo can restore edges.
const projectedConflicts = new WeakSet<DocumentData>();
export const hasProjectedConflicts = (data: DocumentData) => projectedConflicts.has(data);
export function project(doc: Source): DocumentData {
  // Each Loro map handle retains its backing document, including validation
  // forks. Release only handles acquired by this projection, even on errors.
  const roots: RootMap[] = [];
  const open = (name: string) => {
    const map = doc.getMap(name);
    roots.push(map);
    return map;
  };
  try {
    return projectMaps(
      open('meta'),
      open('shapes'),
      open('styles'),
      open('pages'),
      open('guides'),
      open('textStyles'),
      open('variantSets'),
      open('colorModes'),
      open('variables'),
    );
  } finally {
    for (const map of roots) map.free?.();
  }
}

function projectMaps(
  meta: RootMap,
  rows: RootMap,
  styleRows: RootMap,
  pageRows: RootMap,
  guideRows: RootMap,
  typeRows: RootMap,
  setRows: RootMap,
  modeRows: RootMap,
  variableRows: RootMap,
): DocumentData {
  const choices = new Map<string, Choices>();
  const shapes = Object.entries(rows.toJSON())
    .map(([id, obj]) => {
      let row: RichRow | undefined;
      try {
        return projectShape(id, obj, () => (row = rows.get(id) as RichRow), choices);
      } finally {
        row?.free?.();
      }
    })
    .sort(compareShapes);
  const styles = Object.entries(styleRows.toJSON())
    .map(([id, value]) => ({ ...(value as { name: string; fill: string }), id }))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const textStyles = Object.entries(typeRows.toJSON())
    .map(([id, v]) => ({ ...(v as Omit<TextStyle, 'id'>), id }))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const variantSets = Object.entries(setRows.toJSON())
    .map(([id, v]) => ({ ...(v as Omit<VariantSet, 'id'>), id }))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const colorModes = Object.entries(modeRows.toJSON())
    .map(([id, v]) => ({ ...(v as Omit<ColorMode, 'id'>), id }))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const variables = Object.entries(variableRows.toJSON())
    .map(([id, v]) => ({ ...(v as Omit<PrototypeVariable, 'id'>), id }))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const variableIds = new Set(variables.map((v) => v.id));
  const knownModes = new Map(colorModes.map((mode) => [mode.id, mode]));
  const knownSets = new Map(variantSets.map((v) => [v.id, v]));
  const typography = new Map(textStyles.map((style) => [style.id, style]));
  const data = validate({
    ...(textStyles.length ? { textStyles } : {}),
    ...(variantSets.length ? { variantSets } : {}),
    ...(colorModes.length ? { colorModes } : {}),
    ...(variables.length ? { variables } : {}),
    ...(styles.length ? { styles } : {}),
    ...readPages(pageRows, guideRows),
    ...(meta.get('grid') ? { grid: meta.get('grid') as DocumentData['grid'] } : {}),
    ...(meta.get('paper') ? { paper: meta.get('paper') as string } : {}),
    title: (meta.get('title') ?? 'Untitled') as string,
    version: meta.get('version') as 1,
    shapes,
  });
  const ids = new Map(shapes.map((s) => [s.id, s.kind]));
  const deleted = (id?: string) => !!id && !ids.has(id) && rows.getLastEditor?.(id) !== undefined;
  const pages = data.pages ?? [firstSheet];
  const pageIds = new Set(pages.map((p) => p.id));
  let repaired = false;
  data.shapes = shapes.filter((s) => {
    if ((s.kind === 'wire' && (deleted(s.from) || deleted(s.to))) || deleted(s.replyTo)) {
      repaired = true;
      return false;
    }
    // Membership and values can be edited offline while another copy dissolves a set.
    if (
      (s.variantSet && !knownSets.has(s.variantSet) && setRows.getLastEditor?.(s.variantSet) !== undefined) ||
      !!s.variantValues !== !!s.variantSet ||
      (s.variantSet && !s.library)
    ) {
      delete s.variantSet;
      delete s.variantValues;
      repaired = true;
    }
    if (s.colorMode && !knownModes.has(s.colorMode) && modeRows.getLastEditor?.(s.colorMode) !== undefined) {
      delete s.colorMode;
      repaired = true;
    }
    if (s.textStyle && !typography.has(s.textStyle) && typeRows.getLastEditor?.(s.textStyle) !== undefined) {
      delete s.textStyle;
      repaired = true;
    }
    if (deleted(s.anchor) || !!s.anchor !== !!s.pin) {
      delete s.anchor;
      delete s.pin;
      repaired = true;
    }
    if (deleted(s.branchOf)) {
      delete s.branchOf;
      repaired = true;
    }
    const goneVariable = (id?: string) =>
      !!id && !variableIds.has(id) && variableRows.getLastEditor?.(id) !== undefined;
    if (goneVariable(s.displayVariable)) {
      delete s.displayVariable;
      repaired = true;
    }
    if (s.assignment && assignmentSteps(s.assignment).some((a) => goneVariable(a.variable))) {
      delete s.assignment;
      repaired = true;
    }
    if (
      s.condition &&
      (conditionTests(s.condition).some((t) => goneVariable(t.variable)) ||
        deleted(s.condition.otherwise) ||
        deleted(s.to))
    ) {
      delete s.condition;
      delete s.to;
      delete s.interaction;
      repaired = true;
    }
    // A second editor may unlink or switch to a scroll/overlay action while a
    // branch is being authored. Preserve that edit without rewriting history.
    if (s.condition) {
      const conflict =
        s.interaction && s.interaction.action !== 'navigate'
          ? 'interaction'
          : !s.to || s.to === s.condition.otherwise || (ids.has(s.to) && ids.get(s.to) !== 'frame')
            ? 'to'
            : undefined;
      if (conflict) {
        const row = rows.get(s.id) as RootMap;
        try {
          const author = row.getLastEditor?.(conflict);
          if (author !== undefined && (!s.to || author !== row.getLastEditor?.('condition'))) {
            delete s.condition;
            repaired = true;
          }
        } finally {
          row.free?.();
        }
      }
    }
    if (s.sourceWire && (deleted(s.parent) || deleted(s.to))) {
      delete s.sourceWire;
      repaired = true;
    }
    if (deleted(s.sourceNote)) {
      delete s.sourceNote;
      repaired = true;
    }
    if (deleted(s.storyRoot)) {
      delete s.storyRoot;
      delete s.sourceNote;
      repaired = true;
    }
    if (deleted(s.to)) {
      delete s.to;
      repaired = true;
    }
    // A concurrent unlink or destination deletion can leave only one half of
    // an interaction. Resolve in the projection so undo can still recover it.
    if (s.interaction && usesDestination(s.interaction) !== !!s.to) {
      delete s.interaction;
      repaired = true;
    }
    if (deleted(s.parent)) {
      delete s.parent;
      repaired = true;
    }
    if (deleted(s.instanceOf)) {
      delete s.instanceOf;
      delete s.layoutLink;
      delete s.overrides;
      repaired = true;
    }
    const page = s.page ?? firstSheet.id;
    if (!pageIds.has(page) && pageRows.getLastEditor?.(page) !== undefined) {
      pages.push({ id: page, name: 'Recovered page' });
      pageIds.add(page);
      data.pages = pages;
      repaired = true;
    }
    return true;
  });
  // A concurrent delete can remove a wire directly or by dropping one
  // of its endpoints. Only repair known deletions, never an unknown ID.
  const retained = new Set(data.shapes.map((s) => s.id));
  for (const s of data.shapes) {
    if (
      s.sourceWire &&
      (deleted(s.sourceWire) || (ids.get(s.sourceWire) === 'wire' && !retained.has(s.sourceWire)))
    ) {
      delete s.sourceWire;
      repaired = true;
    }
  }
  if (repaired) {
    validate(data);
    projectedConflicts.add(data);
  }
  const sources = new Map(data.shapes.map((s) => [s.id, s]));
  const palette = new Map(styles.map((style) => [style.id, style.fill]));
  function scopedColor(mode: string | undefined, id: string) {
    const values = mode && knownModes.get(mode)?.values;
    return values && Object.hasOwn(values, id) ? values[id] : palette.get(id)!;
  }
  for (const s of data.shapes) {
    const type = s.textStyle && typography.get(s.textStyle);
    if (type) {
      for (const k of typographyFields) {
        if (type[k] === undefined) delete s[k];
        else Object.assign(s, { [k]: type[k] });
      }
    }
    if (s.style && palette.has(s.style)) {
      const mode = knownModes.size ? frameColorMode(s, sources) : undefined;
      const fill = scopedColor(mode, s.style);
      if (s.kind === 'text') s.ink = fill;
      else s.fill = fill;
    }
  }
  checkRelations(sources, data.pages, textStyles, variantSets, colorModes, variables);
  // Individual property picks are collaboration history. Public snapshots keep
  // a single concrete instanceOf relation, just as an explicit swap does.
  if (choices.size) {
    const members = new Map<string, Shape | null>();
    for (const s of data.shapes) {
      if (!s.variantSet) continue;
      const key = JSON.stringify([s.variantSet, s.variantValues]);
      members.set(key, members.has(key) ? null : s);
    }
    for (const [id, picks] of choices) {
      const s = sources.get(id);
      if (!s?.instanceOf) continue;
      const base = sources.get(s.instanceOf)!;
      if (!base.variantSet || !base.variantValues) continue;
      const values = base.variantValues.map((value, i) =>
        picks[i]?.[0] === base.variantSet ? picks[i][1] : value,
      );
      const target = members.get(JSON.stringify([base.variantSet, values]));
      if (target) s.instanceOf = target.id;
      else {
        variantConflicts.add(s);
        projectedConflicts.add(data);
      }
    }
  }
  // Resolve inherited values without copying edits into a second CRDT text.
  // A concurrent local override then remains independent of master updates.
  for (const s of data.shapes) {
    if (!s.instanceOf) continue;
    const master = sources.get(s.instanceOf)!;
    for (const field of inherited) {
      if (s.overrides?.includes(field) || (field === 'marks' && s.overrides?.includes('text'))) continue;
      const value = master[field as keyof Shape];
      if (value === undefined) delete (s as Record<string, unknown>)[field];
      else Object.assign(s, { [field]: value });
    }
    const field = s.kind === 'text' ? 'ink' : 'fill';
    if (knownModes.size && master.style && palette.has(master.style) && !s.overrides?.includes(field)) {
      // A component instance resolves the named paint where it is used.
      // No enclosing mode means base, even if the original sits in a themed frame.
      s[field] = scopedColor(frameColorMode(s, sources), master.style);
    }
  }
  if (data.shapes.some((s) => s.layoutLink)) {
    const sources = layoutSources(data.shapes);
    for (const s of data.shapes) {
      if (!s.layoutLink || !s.instanceOf || s.designChange === 'moved') continue;
      const original = sources.get(s.instanceOf);
      if (!original) continue;
      const link = s.layoutLink;
      for (const field of linkedLayoutFields(s)) {
        const value =
          link[field] ??
          (field === 'y' && link.above
            ? original.y - link.above * ((link.height ?? original.height) + 10)
            : original[field]);
        if (number(value) && ((field !== 'width' && field !== 'height') || value > 0)) s[field] = value;
      }
    }
  }
  return data;
}

/** Root frames keep their canvas placement. Path vertices are local artwork. */
export function linkedLayoutFields(s: Shape) {
  if (!s.parent && s.kind === 'frame') return ['width', 'height'] as const;
  if (s.points || s.contours) return ['x', 'y', 'angle'] as const;
  return layoutFields;
}

/** Resolve auto layout once before reading parent-relative layer coordinates. */
export function layoutSources(items: Shape[]) {
  const resolved = items.some((s) => s.kind === 'frame' && s.layout && s.layout !== 'free')
    ? projectFrames(items)
    : undefined;
  const byId = new Map((resolved ?? items).map((s) => [s.id, s]));
  if (!resolved) return byId;
  const result = new Map(byId);
  for (const item of resolved) {
    const parent = item.parent && byId.get(item.parent);
    if (parent) result.set(item.id, { ...item, x: item.x - parent.x, y: item.y - parent.y });
  }
  return result;
}

export const inherited: string[] = [
  'text',
  'marks',
  'fill',
  'gradient',
  'ink',
  'size',
  'lineHeight',
  'letterSpacing',
  'fitText',
  'bold',
  'font',
  'align',
  'radius',
  'opacity',
  'outline',
  'weight',
  'sides',
  'innerRadius',
  'stroke',
  'dash',
  'crop',
  'source',
  'props',
];
export const contract = 'foldot.board/1' as const;
export type Relation = {
  from: string;
  kind:
    | 'page'
    | 'parent'
    | 'branchOf'
    | 'sourceNote'
    | 'sourceWire'
    | 'storyRoot'
    | 'replyTo'
    | 'anchor'
    | 'from'
    | 'to'
    | 'group'
    | 'style'
    | 'colorMode'
    | 'variantSet'
    | 'textStyle'
    | 'assignVariable'
    | `assignVariable:${number}`
    | 'testVariable'
    | `testVariable:${number}`
    | 'displayVariable'
    | 'otherwise'
    | 'instanceOf';
  target: string;
};
export type Entity = {
  id: string;
  type: 'board' | 'page' | 'group' | 'style' | 'textStyle' | 'variantSet' | 'colorMode' | 'variable' | Kind;
  properties: Record<string, unknown>;
};
export type Graph = { contract: typeof contract; entities: Entity[]; relations: Relation[] };
const refs = [
  'page',
  'sourceNote',
  'sourceWire',
  'storyRoot',
  'parent',
  'branchOf',
  'replyTo',
  'anchor',
  'from',
  'to',
  'group',
  'style',
  'textStyle',
  'variantSet',
  'colorMode',
  'instanceOf',
] as const;
// Nearest parent first. A missing ancestor is checked by the relation validator.
export function ancestors(s: Shape, ids: ReadonlyMap<string, Shape>) {
  const result: Shape[] = [];
  let parent = s.parent ? ids.get(s.parent) : undefined;
  while (parent) {
    if (parent.id === s.id || result.includes(parent)) throw Error('Frame cycle');
    if (result.length >= 32) throw Error('Too many nested frames');
    result.push(parent);
    parent = parent.parent ? ids.get(parent.parent) : undefined;
  }
  return result;
}
export function frameColorMode(s: Shape, items: ReadonlyMap<string, Shape>) {
  return s.colorMode ?? ancestors(s, items).find((parent) => parent.colorMode)?.colorMode;
}
export function descendants(items: readonly Shape[], roots: Iterable<string>) {
  const selected = new Set(roots);
  const children = new Map<string, string[]>();
  for (const item of items)
    if (item.parent) {
      if (!children.has(item.parent)) children.set(item.parent, []);
      children.get(item.parent)!.push(item.id);
    }
  for (const id of selected) for (const child of children.get(id) ?? []) selected.add(child);
  return selected;
}
// Validate cross-object invariants without materializing an export graph.
export function checkRelations(
  ids: ReadonlyMap<string, Shape>,
  pages: Sheet[] = [firstSheet],
  textStyles: TextStyle[] = [],
  variantSets: VariantSet[] = [],
  colorModes: ColorMode[] = [],
  variables: PrototypeVariable[] = [],
) {
  const values = new Map(variables.map((v) => [v.id, v.initial]));
  const modes = new Set(colorModes.map((mode) => mode.id));
  const sets = new Map(variantSets.map((set) => [set.id, set]));
  const names = new Set(textStyles.map((t) => t.id));
  const known = new Set(pages.map((p) => p.id));
  for (const s of ids.values()) {
    const page = s.page ?? 'first';
    if (s.variantSet || s.variantValues) {
      const set = s.variantSet && sets.get(s.variantSet);
      if (
        !set ||
        !s.library ||
        !canBeVariant(s) ||
        s.kind !== set.kind ||
        s.variantValues?.length !== set.axes.length
      )
        throw Error('Invalid variant membership');
    }
    if (s.colorMode && !modes.has(s.colorMode)) throw Error('Missing color mode');
    if (s.textStyle && !names.has(s.textStyle)) throw Error('Missing text style');
    if (!known.has(page)) throw Error('Missing page');
    if (s.interaction && usesDestination(s.interaction) !== !!s.to)
      throw Error('Invalid interaction destination');
    if (s.displayVariable && !values.has(s.displayVariable)) throw Error('Missing display variable');
    if (s.assignment) {
      for (const a of assignmentSteps(s.assignment))
        if (typeof values.get(a.variable) !== (a.op === 'toggle' ? 'boolean' : typeof a.value))
          throw Error('Invalid variable assignment');
    }
    if (s.condition) {
      const c = s.condition;
      const fallback = ids.get(c.otherwise);
      if (
        !s.to ||
        ids.get(s.to)?.kind !== 'frame' ||
        s.to === c.otherwise ||
        (s.interaction && s.interaction.action !== 'navigate') ||
        !fallback ||
        fallback.kind !== 'frame' ||
        fallback.id === s.id ||
        (fallback.page ?? firstSheet.id) !== page ||
        conditionTests(c).some((t) => typeof values.get(t.variable) !== typeof t.value)
      )
        throw Error('Invalid conditional destination');
    }
    if (s.parent) ancestors(s, ids);
    if (s.branchOf) {
      let item: Shape | undefined = s;
      for (let depth = 0; item?.branchOf; depth++) {
        item = ids.get(item.branchOf);
        if (!item || item.kind !== 'topic' || item.id === s.id || depth >= 64)
          throw Error('Invalid topic hierarchy');
      }
    }
    if (!!s.anchor !== !!s.pin) throw Error('Invalid comment anchor');
    if (
      !s.parent &&
      !s.branchOf &&
      !s.to &&
      !s.instanceOf &&
      !s.replyTo &&
      !s.anchor &&
      !s.sourceNote &&
      !s.sourceWire &&
      !s.storyRoot
    )
      continue;
    for (const field of [
      'parent',
      'branchOf',
      'replyTo',
      'anchor',
      'from',
      'to',
      'instanceOf',
      'sourceNote',
      'sourceWire',
      'storyRoot',
    ] as const) {
      const value = s[field];
      if (!value) continue;
      const dest = ids.get(value);
      if (
        !dest ||
        dest.id === s.id ||
        (field === 'sourceWire'
          ? s.kind !== 'button' ||
            !s.parent ||
            !s.to ||
            s.storySlot?.role !== 'action' ||
            dest.kind !== 'wire'
          : dest.kind === 'wire') ||
        (field === 'replyTo' && (dest.kind !== 'comment' || !!dest.replyTo)) ||
        (field !== 'replyTo' && dest.kind === 'comment') ||
        (field === 'parent' && dest.kind !== 'frame') ||
        (field === 'sourceNote' && dest.kind !== 'note' && !isDiagramKind(dest.kind)) ||
        (field === 'storyRoot' && dest.kind !== 'frame') ||
        (field === 'instanceOf' && (dest.instanceOf || dest.kind !== s.kind)) ||
        (field !== 'instanceOf' && (dest.page ?? 'first') !== page)
      )
        throw Error('Invalid ' + field + ' relation');
    }
  }
}
export function toGraph(data: DocumentData): Graph {
  validate(data);
  const { shapes, pages, styles, textStyles, variantSets, colorModes, variables, ...root } = data;
  const entities: Entity[] = [{ id: 'board', type: 'board', properties: root }];
  const relations: Relation[] = [];
  const known = new Set<string>();
  function add(id: string, type: Entity['type'], properties: Record<string, unknown>) {
    if (known.has(id)) return;
    known.add(id);
    entities.push({ id, type, properties });
  }
  (pages ?? [firstSheet]).forEach(({ id, name, guides }, position) =>
    add('page:' + id, 'page', {
      name,
      position,
      ...(guides?.length ? { guides: structuredClone(guides) } : {}),
    }),
  );
  for (const { id, name, fill } of styles ?? []) add('style:' + id, 'style', { name, fill });
  for (const { id, ...properties } of textStyles ?? []) add('textStyle:' + id, 'textStyle', properties);
  for (const { id, ...properties } of variantSets ?? []) add('variantSet:' + id, 'variantSet', properties);
  for (const { id, name, values } of colorModes ?? []) add('colorMode:' + id, 'colorMode', { name, values });
  for (const { id, name, initial, labels } of variables ?? [])
    add('variable:' + id, 'variable', { name, initial, ...(labels && { labels }) });
  checkRelations(
    new Map(shapes.map((s) => [s.id, s])),
    pages,
    textStyles,
    variantSets,
    colorModes,
    variables,
  );
  for (const s of shapes) {
    const { id, kind, assignment, condition, displayVariable, ...props } = s;
    const from = 'shape:' + id;
    for (const field of refs) {
      const value = s[field] ?? (field === 'page' ? 'first' : undefined);
      delete props[field];
      if (!value) continue;
      const resource =
        field === 'page' ||
        field === 'group' ||
        field === 'style' ||
        field === 'textStyle' ||
        field === 'variantSet' ||
        field === 'colorMode';
      const target = (resource ? field : 'shape') + ':' + value;
      if (field === 'style' || field === 'group') add(target, field, {});
      relations.push({ from, kind: field, target });
    }
    const properties: Record<string, unknown> = props;
    if (assignment) {
      const [first, ...then] = assignmentSteps(assignment).map(({ variable, ...operation }, i) => {
        relations.push({
          from,
          kind: i === 0 ? 'assignVariable' : `assignVariable:${i}`,
          target: 'variable:' + variable,
        });
        return operation;
      });
      properties.assignment = then.length ? { ...first, then } : first;
    }
    if (condition) {
      const [first, ...tests] = conditionTests(condition).map(({ variable, ...operation }, i) => {
        relations.push({
          from,
          kind: i === 0 ? 'testVariable' : `testVariable:${i}`,
          target: 'variable:' + variable,
        });
        return operation;
      });
      properties.condition = tests.length ? { ...first, match: condition.match, tests } : first;
      relations.push({ from, kind: 'otherwise', target: 'shape:' + condition.otherwise });
    }
    if (displayVariable)
      relations.push({ from, kind: 'displayVariable', target: 'variable:' + displayVariable });
    add(from, kind, properties);
  }
  return { contract, entities, relations };
}
export function fromGraph(graph: Graph): DocumentData {
  if (graph?.contract !== contract || !Array.isArray(graph.entities) || !Array.isArray(graph.relations))
    throw Error('Unsupported document contract');
  const ids = new Set<string>(),
    items = new Map<string, Shape>(),
    pages: Sheet[] = [],
    variables: PrototypeVariable[] = [],
    variantSets: VariantSet[] = [],
    colorModes: ColorMode[] = [],
    textStyles: TextStyle[] = [],
    styles: ColorStyle[] = [];
  let root: Record<string, unknown> | undefined;
  for (const { id, type, properties: p } of graph.entities) {
    if (ids.has(id) || !p || typeof p !== 'object' || Array.isArray(p)) throw Error('Invalid entity');
    ids.add(id);
    const [prefix, k, ...tail] = id.split(':');
    if (id === 'board' && type === 'board') {
      root = p;
      continue;
    }
    if (!key(k) || tail.length) throw Error('Invalid id');
    if (prefix === 'page' && type === 'page') {
      const i = Number(p.position);
      if (!Number.isSafeInteger(i) || i < 0 || i >= 1000 || pages[i]) throw Error('Invalid page order');
      pages[i] = {
        id: k,
        name: p.name as string,
        ...(p.guides !== undefined ? { guides: p.guides as RulerGuide[] } : {}),
      };
    } else if (prefix === 'style' && type === 'style' && Object.keys(p).length) {
      styles.push({ ...p, id: k } as ColorStyle);
    } else if (prefix === 'textStyle' && type === 'textStyle' && !('id' in p)) {
      textStyles.push({ ...p, id: k } as TextStyle);
    } else if (prefix === 'variantSet' && type === 'variantSet' && !('id' in p)) {
      variantSets.push({ ...p, id: k } as VariantSet);
    } else if (prefix === 'colorMode' && type === 'colorMode' && !('id' in p)) {
      colorModes.push({ ...p, id: k } as ColorMode);
    } else if (prefix === 'variable' && type === 'variable' && !('id' in p)) {
      variables.push({ ...p, id: k } as PrototypeVariable);
    } else if (prefix === 'shape' && kinds.includes(type as Kind)) {
      if (
        'displayVariable' in p ||
        (p.assignment && (typeof p.assignment !== 'object' || 'variable' in p.assignment)) ||
        (p.condition &&
          (typeof p.condition !== 'object' || 'variable' in p.condition || 'otherwise' in p.condition))
      )
        throw Error('Duplicate variable relation');
      // Step references belong exclusively to graph edges. Clone the nested
      // operations before resolving them, even if relations arrive out of order.
      for (const [operation, field] of [
        [p.assignment, 'then'],
        [p.condition, 'tests'],
      ] as const) {
        const tail = (operation as Record<string, unknown> | undefined)?.[field];
        if (
          tail !== undefined &&
          (!Array.isArray(tail) ||
            !tail.length ||
            tail.length >= maxRuleSteps ||
            tail.some((t) => !t || typeof t !== 'object' || Array.isArray(t) || 'variable' in t))
        )
          throw Error('Invalid rule steps');
      }
      if (refs.some((r) => r in p) || 'id' in p || 'kind' in p) throw Error('Duplicate identity');
      const item = { ...p, id: k, kind: type } as Shape;
      if (item.assignment?.then)
        item.assignment = { ...item.assignment, then: item.assignment.then.map((t) => ({ ...t })) };
      if (item.condition?.tests)
        item.condition = { ...item.condition, tests: item.condition.tests.map((t) => ({ ...t })) };
      items.set(id, item);
    } else if (prefix !== type || !['style', 'group'].includes(type)) throw Error('Unknown entity');
  }
  if (
    !root ||
    !pages.length ||
    pages.includes(undefined as any) ||
    Object.keys(root).some((k) => !['version', 'title', 'paper', 'grid'].includes(k))
  )
    throw Error('Invalid board');
  const used = new Set<string>();
  for (const { from, kind, target } of graph.relations) {
    const item = items.get(from),
      slot = from + ':' + kind;
    const indexed = typeof kind === 'string' && /^(assignVariable|testVariable):([1-9]\d?)$/.exec(kind);
    const variable = !!indexed || ['assignVariable', 'testVariable', 'displayVariable'].includes(kind);
    const prefix = variable
      ? 'variable'
      : ['page', 'style', 'textStyle', 'variantSet', 'colorMode', 'group'].includes(kind)
        ? kind
        : 'shape';
    if (
      !item ||
      (!variable && kind !== 'otherwise' && !refs.includes(kind as (typeof refs)[number])) ||
      !ids.has(target) ||
      !target.startsWith(prefix + ':') ||
      used.has(slot)
    )
      throw Error('Invalid edge');
    used.add(slot);
    const v = target.slice(prefix.length + 1);
    if (indexed) {
      const operations = indexed[1] === 'assignVariable' ? item.assignment?.then : item.condition?.tests;
      const step = operations?.[Number(indexed[2]) - 1];
      if (!step) throw Error('Missing rule step');
      step.variable = v;
    } else if (kind === 'assignVariable') {
      if (!item.assignment) throw Error('Missing assignment');
      item.assignment = { ...item.assignment, variable: v };
    } else if (kind === 'testVariable' || kind === 'otherwise') {
      if (!item.condition) throw Error('Missing condition');
      item.condition = { ...item.condition, [kind === 'testVariable' ? 'variable' : 'otherwise']: v };
    } else if (kind !== 'page' || v !== 'first') Object.assign(item, { [kind]: v });
  }
  for (const id of items.keys()) if (!used.has(id + ':page')) throw Error('Missing page relation');
  const result = validate({
    ...root,
    pages,
    ...(styles.length ? { styles } : {}),
    ...(textStyles.length ? { textStyles } : {}),
    ...(variantSets.length ? { variantSets } : {}),
    ...(colorModes.length ? { colorModes } : {}),
    ...(variables.length ? { variables } : {}),
    shapes: [...items.values()],
  } as DocumentData);
  const normalized = toGraph(result);
  if (normalized.entities.length !== ids.size) throw Error('Unreferenced entity');
  return result;
}
/** Convert a version-one graph only when the caller identifies its source
 * namespace (a file suffix, backup header or on-device database name).
 * Normal API and network parsing remains strict about the contract. */
export function importBoard(input: unknown, source?: string): DocumentData {
  if (
    source &&
    /^[a-z][a-z0-9-]{1,39}$/i.test(source) &&
    input &&
    typeof input === 'object' &&
    'contract' in input &&
    input.contract === source.toLowerCase() + '.board/1'
  ) {
    return fromGraph({ ...input, contract } as Graph);
  }
  return parseBoard(input);
}

export function parseBoard(input: unknown): DocumentData {
  return input && typeof input === 'object' && 'contract' in input
    ? fromGraph(input as Graph)
    : validate(input as DocumentData);
}

export type ImageCrop = { x: number; y: number; zoom: number; aspect?: number };
function validCrop(c: ImageCrop) {
  return (
    !!c &&
    Object.keys(c).every((k) => ['x', 'y', 'zoom', 'aspect'].includes(k)) &&
    (c.aspect === undefined || (Number.isFinite(c.aspect) && c.aspect > 0 && c.aspect < 1e7)) &&
    [c.x, c.y, c.zoom].every(Number.isFinite) &&
    c.zoom >= 1 &&
    c.zoom <= 10 &&
    c.x >= 0 &&
    c.y >= 0 &&
    (c.aspect ? c.x < 1 && c.y < 1 : c.x <= 1 - 1 / c.zoom && c.y <= 1 - 1 / c.zoom)
  );
}
export function cropImage(image: Shape, crop?: ImageCrop): Shape {
  if (image.kind !== 'image' || !image.source || (crop !== undefined && !validCrop(crop)))
    throw Error('Invalid image crop');
  return { ...image, crop: crop && (crop.zoom > 1 || crop.aspect) ? { ...crop } : undefined };
}

export function wire(from: Shape, to: Shape, routing: Shape['routing'] = 'curve') {
  if (
    from.id === to.id ||
    (from.page ?? firstSheet.id) !== (to.page ?? firstSheet.id) ||
    [from, to].some((s) => s.kind === 'wire' || s.kind === 'comment')
  )
    throw Error('Invalid wire endpoints');
  return shape('wire', 0, 0, { width: 1, height: 1, from: from.id, to: to.id, routing, page: from.page });
}

export function topicBranch(items: readonly Shape[], roots: Iterable<string>) {
  const selected = new Set(roots);
  const children = new Map<string, string[]>();
  for (const item of items)
    if (item.branchOf) {
      if (!children.has(item.branchOf)) children.set(item.branchOf, []);
      children.get(item.branchOf)!.push(item.id);
    }
  for (const id of selected) for (const child of children.get(id) ?? []) selected.add(child);
  return selected;
}
export function foldedTopics(items: readonly Shape[]) {
  const roots = new Set(
    items.filter((s) => s.kind === 'topic' && (s.collapsed || s.hidden)).map((s) => s.id),
  );
  return topicBranch(
    items,
    items.filter((s) => s.branchOf && roots.has(s.branchOf)).map((s) => s.id),
  );
}

/** Visible board content for a review. Source images still include cropped pixels. */
export function reviewDocument(data: DocumentData): DocumentData {
  const hidden = descendants(
    data.shapes,
    data.shapes.filter((s) => s.hidden || s.kind === 'comment').map((s) => s.id),
  );
  for (const id of foldedTopics(data.shapes)) hidden.add(id);
  const shapes = data.shapes
    .filter((s) => !hidden.has(s.id) && !(s.kind === 'wire' && (hidden.has(s.from!) || hidden.has(s.to!))))
    .map((s) => ({
      ...s,
      ...portableLinks(s, (id) => (hidden.has(id) ? undefined : id)),
      instanceOf: undefined,
      overrides: undefined,
      layoutLink: undefined,
      designChange: undefined,
      style: undefined,
      colorMode: undefined,
      textStyle: undefined,
      variantSet: undefined,
      variantValues: undefined,
      library: undefined,
      props: undefined,
      storySlot: undefined,
      storyRoot: undefined,
      sourceNote: undefined,
      sourceWire: undefined,
      layoutGrids: undefined,
      component: undefined,
    }));

  const { version, title, grid, paper, pages } = data;
  // Keep stable IDs across live review updates. Variable names belong to the editor.
  const variables = variableSubset(data.variables, shapes)?.map((v, i) => ({
    ...v,
    name: 'Value ' + (i + 1),
  }));
  return {
    version,
    title,
    grid,
    paper,
    pages: pages?.map(({ id, name }) => ({ id, name })),
    shapes,
    ...(variables && { variables }),
  };
}

// The editor and the storage projection use the same frame measurements.
export function projectFrames(shapes: Shape[]) {
  const frames = new Map(shapes.filter((s) => s.kind === 'frame').map((s) => [s.id, s]));
  const groups = new Map<string, Shape[]>();
  for (const s of shapes) {
    if (!s.parent) continue;
    const f = frames.get(s.parent);
    if (!f) continue;
    if (!groups.has(f.id)) groups.set(f.id, []);
    groups.get(f.id)!.push(s);
  }
  const placements = new Map<string, Shape>();
  const ordered = [...frames.values()].sort(
    (a, b) => ancestors(a, frames).length - ancestors(b, frames).length,
  );
  // Measure from the innermost frames out, then assign space from their
  // parents down. Only wrapping grids can couple width to intrinsic height.
  const measured = new Map<string, Shape>();
  const sized = (s: Shape) => measured.get(s.id) ?? s;
  const hugging = ordered
    .filter((f) => f.layout && f.layout !== 'free' && (f.sizingX === 'hug' || f.sizingY === 'hug'))
    .reverse();
  function measure() {
    for (const raw of hugging) {
      const children = groups.get(raw.id);
      if (!children) continue;
      const frame = placements.get(raw.id) ?? raw;
      const { width, height, placed } = frameLayout(frame, children.map(sized));
      if (!placed.size) continue;
      measured.set(raw.id, {
        ...raw,
        width: raw.sizingX === 'hug' ? width : raw.width,
        height: raw.sizingY === 'hug' ? height : raw.height,
      });
    }
  }
  function place() {
    placements.clear();
    for (const raw of ordered) {
      const f = placements.get(raw.id) ?? sized(raw);
      if (f !== raw) placements.set(raw.id, f);
      const children = groups.get(raw.id);
      if (!children) continue;
      const items = measured.size ? children.map(sized) : children;
      if (!f.layout || f.layout === 'free') {
        for (const s of items) placements.set(s.id, { ...s, x: f.x + s.x, y: f.y + s.y });
      } else {
        const result = frameLayout(f, items);
        for (const [key, value] of result.placed) placements.set(key, value);
      }
    }
  }
  measure();
  place();
  if (
    hugging.some(
      (f) =>
        f.layout === 'grid' &&
        f.sizingY === 'hug' &&
        f.sizingX !== 'hug' &&
        (placements.get(f.id)?.width ?? f.width) !== f.width,
    )
  ) {
    measure();
    place();
  }
  return shapes.map((s) => placements.get(s.id) ?? s);
}
