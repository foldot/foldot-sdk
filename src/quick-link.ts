import { validPort, firstSheet, wire, type ConnectionPort, type Shape } from './contract';
import type { FlowLineStyle } from './wire-style';
import {
  connectShapes,
  connectorPaint,
  validBranchLabel,
  validWireDash,
  type ConnectionRule,
} from './connections';
import { prototypeSource, sourcePath } from './storyboard';
import type { Board } from './model';

const normalize = (text: string) => text.trim().replace(/\s+/gu, ' ');
const reject = (reason: string) => ({ ok: false as const, reason });

/** A local, page-scoped set of destinations. No edits or host rules run during preview. */
export function reviewQuickLinks(board: Board, from: string) {
  const base = board.get();
  const current = () => board.get() === base;
  const ids = new Map(base.shapes.map((s) => [s.id, s]));
  const source = ids.get(from);
  const page = (s: Shape) => s.page ?? firstSheet.id;
  const usable = (s: Shape) => prototypeSource(s, ids) && !s.library && !s.instanceOf && !s.component;
  const available = source && usable(source) && !source.to;
  const outgoing = new Map<string, Shape[]>();
  const targets: {
    id: string;
    kind: Shape['kind'];
    title: string;
    name: string;
    frame: string;
    x: number;
    y: number;
  }[] = [];
  const eligible = new Set<string>();
  if (available && source) {
    for (const item of base.shapes) {
      if (item.kind === 'wire' && item.from === from) {
        const group = outgoing.get(item.to!) ?? [];
        group.push(item);
        outgoing.set(item.to!, group);
      }
      if (item === source || page(item) !== page(source) || !usable(item)) continue;
      eligible.add(item.id);
      targets.push({
        id: item.id,
        kind: item.kind,
        title: normalize(item.text) || item.name || 'Untitled',
        name: item.name ?? '',
        frame: sourcePath(item, ids),
        x: item.x,
        y: item.y,
      });
    }
  }
  function plan(
    id: string,
    options: FlowLineStyle & {
      label?: string;
      fromPort?: ConnectionPort;
      toPort?: ConnectionPort;
    } = {},
  ) {
    const { label = '', fromPort, toPort, routing = 'curve', dash } = options;
    if (!current()) return reject('The board changed. Review the destinations again.');
    if (!source || !available || !eligible.has(id)) return reject('Choose an available step on this page.');
    if ([fromPort, toPort].some((port) => port !== undefined && !validPort(port)))
      return reject('Choose a valid connection point.');
    // Keep the approved positions independent of both the caller and the preview.
    const copy = (port?: ConnectionPort) => (typeof port === 'object' ? { u: port.u, v: port.v } : port);
    const start = copy(fromPort);
    const end = copy(toPort);
    if (!['straight', 'curve', 'elbow'].includes(routing)) return reject('Choose a valid connector path.');
    if (!validWireDash(dash)) return reject('Choose a valid line pattern.');
    const paint = connectorPaint(options);
    if (!paint) return reject('Choose a valid line color, weight and tips.');
    if (paint.dash === 'solid') delete paint.dash;
    if (typeof label !== 'string' || !validBranchLabel(label)) return reject('Use 25 characters or fewer.');
    const text = normalize(label);
    for (const existing of outgoing.get(id) ?? []) {
      if (existing.hidden) return reject('Show the hidden connector to this step first.');
      const before = normalize(existing.text);
      if (!before) return reject('Name the existing connector before adding a parallel link.');
      if (!text || text === before) return reject('Give the new connector a different label.');
    }
    const edge = {
      ...wire(source, ids.get(id)!, routing),
      ...paint,
      text,
      fromPort: copy(start),
      toPort: copy(end),
      autoRoute: true,
    };
    return {
      ok: true as const,
      edge,
      apply(rule?: ConnectionRule) {
        if (!current()) return reject('The board changed. Review the destinations again.');
        return connectShapes(board, from, id, {
          fromPort: start,
          toPort: end,
          label: text,
          ...paint,
          routing,
          autoRoute: true,
          rule,
        });
      },
    };
  }
  return { targets, current, plan };
}
