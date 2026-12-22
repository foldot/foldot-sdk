import { ancestors, foldedTopics, type Shape } from './contract';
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

/** Common displayed values for the selected wires. Undefined means mixed or empty. */
export function connectorStyle(wires: readonly Shape[]) {
  function common<T>(read: (wire: Shape) => T) {
    if (!wires.length) return undefined;
    const value = read(wires[0]);
    return wires.every((w) => read(w) === value) ? value : undefined;
  }
  return {
    routing: common((w) => w.routing ?? 'curve'),
    stroke: common((w) => (w.stroke ?? linkColor).toLowerCase()),
    weight: common((w) => w.weight ?? 2),
    dash: common((w) => w.dash ?? 'solid'),
    startTip: common((w) => wireEnds(w).startTip),
    endTip: common((w) => wireEnds(w).endTip),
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
