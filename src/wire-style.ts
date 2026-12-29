import { ancestors, firstSheet, foldedTopics, type Shape } from './contract';
import { linkColor, wireEnds } from './connector';
import type { Board } from './model';

const styleFields = [
  'stroke',
  'weight',
  'dash',
  'arrowheads',
  'startTip',
  'endTip',
  'routing',
  'autoRoute',
] as const;
export type WireStyle = Partial<Pick<Shape, (typeof styleFields)[number]>>;
export function wireAppearance({ stroke, weight, dash, arrowheads, startTip, endTip }: Shape): WireStyle {
  return { stroke, weight, dash, arrowheads, startTip, endTip };
}

function displayed(w: Shape) {
  return {
    routing: w.routing ?? 'curve',
    stroke: (w.stroke ?? linkColor).toLowerCase(),
    weight: w.weight ?? 2,
    dash: w.dash ?? 'solid',
    ...wireEnds(w),
  };
}

export type FlowLineStyle = Pick<WireStyle, 'routing' | 'stroke' | 'weight' | 'dash' | 'startTip' | 'endTip'>;

/** Continue only an unambiguous visual style. Never copy a caption, geometry or binding. */
export function incomingConnectorStyle(shapes: readonly Shape[], id: string): FlowLineStyle | undefined {
  const items = new Map(shapes.map((s) => [s.id, s]));
  const target = items.get(id);
  if (!target) return;
  const folded = foldedTopics(shapes);
  const visible = (s: Shape) => !s.hidden && !folded.has(s.id) && !ancestors(s, items).some((a) => a.hidden);
  if (!visible(target)) return;
  const incoming = shapes.filter((w) => {
    if (w.kind !== 'wire' || w.to !== id || w.hidden) return false;
    const source = items.get(w.from!);
    return source && (source.page ?? firstSheet.id) === (target.page ?? firstSheet.id) && visible(source);
  });
  return commonLineStyle(incoming);
}

export function commonLineStyle(incoming: readonly Shape[]) {
  if (!incoming.length) return;
  const style = connectorStyle(incoming);
  if (Object.values(style).some((value) => value === undefined)) return;
  return style;
}

export type ConnectorMatch = 'appearance' | 'stroke' | 'weight' | 'dash' | 'tips' | 'routing';
/** Compare the resolved style of two wires, ignoring labels and anchor positions. */
export function matchesConnector(source: Shape, other: Shape, by: ConnectorMatch = 'appearance') {
  if (source.kind !== 'wire' || other.kind !== 'wire') return false;
  const a = displayed(source),
    b = displayed(other);
  const sameTips = a.startTip === b.startTip && a.endTip === b.endTip;
  if (by === 'tips') return sameTips;
  if (by === 'appearance')
    return sameTips && a.stroke === b.stroke && a.weight === b.weight && a.dash === b.dash;
  return (by === 'stroke' || by === 'weight' || by === 'dash' || by === 'routing') && a[by] === b[by];
}

/** Common displayed values for the selected wires. Undefined means mixed or empty. */
export function connectorStyle(wires: readonly Shape[]) {
  const values = wires.map(displayed);
  function common<K extends keyof ReturnType<typeof displayed>>(key: K) {
    const value = values[0]?.[key];
    return values.every((v) => v[key] === value) ? value : undefined;
  }
  return {
    routing: common('routing'),
    stroke: common('stroke'),
    weight: common('weight'),
    dash: common('dash'),
    startTip: common('startTip'),
    endTip: common('endTip'),
  };
}

/** Apply one appearance patch, or swap each wire's own tips, in a single undo step. */
export function styleConnectors(board: Board, ids: readonly string[], patch: WireStyle | 'swapTips') {
  if (patch !== 'swapTips') {
    if (
      !patch ||
      typeof patch !== 'object' ||
      Array.isArray(patch) ||
      Object.keys(patch).some((k) => !styleFields.includes(k as keyof WireStyle))
    )
      throw Error('Expected connector style properties.');
    if (patch.arrowheads) patch = { startTip: undefined, endTip: undefined, ...patch };
  }
  const { shapes } = board.get();
  const byId = new Map(shapes.map((s) => [s.id, s]));
  const folded = foldedTopics(shapes);
  const visible = (id: string) => {
    const s = byId.get(id);
    return s && !s.hidden && !folded.has(id) && !ancestors(s, byId).some((p) => p.hidden);
  };
  const changed: Shape[] = [];
  for (const id of new Set(ids)) {
    const wire = byId.get(id);
    if (wire?.kind !== 'wire' || wire.locked || wire.hidden || !visible(wire.from!) || !visible(wire.to!))
      continue;
    if (patch === 'swapTips') {
      const { startTip, endTip } = wireEnds(wire);
      if (startTip !== endTip) changed.push({ ...wire, startTip: endTip, endTip: startTip });
    } else if (styleFields.some((k) => Object.hasOwn(patch, k) && wire[k] !== patch[k])) {
      changed.push({ ...wire, ...patch });
    }
  }
  if (changed.length) board.edit(changed);
  return changed.map((s) => s.id);
}
