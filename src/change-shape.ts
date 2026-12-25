import { ancestors, firstSheet, isDiagramKind, type Shape, type DiagramKind } from './contract';
import type { Board } from './model';
import { connectionProblem, type ConnectionRule } from './connections';

export function canChangeShape(s: Shape) {
  return (
    isDiagramKind(s.kind) &&
    !s.component &&
    !s.instanceOf &&
    !s.library &&
    !s.variantSet &&
    !s.storySlot &&
    !s.hidden &&
    !s.locked
  );
}

// Build a replacement for the same row. The editor uses this exact transform
// for its temporary preview, including the geometry of attached connectors.
export function withKind(s: Shape, kind: DiagramKind): Shape {
  if (s.kind === kind) return s;
  const next = { ...s, kind };
  if (kind !== 'star') delete next.innerRadius;
  if (kind !== 'polygon' && kind !== 'star') delete next.sides;
  return next;
}

type Result = { ok: true; changed: string[] } | { ok: false; reason: string };
const reject = (reason: string): Result => ({ ok: false, reason });

/** Change diagram shapes in one edit, preserving IDs and relationships.
 * A rule sees both proposed endpoints when a selection includes both ends. */
export function changeShapes(
  board: Board,
  selection: readonly string[],
  kind: DiagramKind,
  rule?: ConnectionRule,
): Result {
  if (!isDiagramKind(kind) || !selection.length) return reject('Choose a diagram shape.');
  const data = board.get();
  const ids = new Map(data.shapes.map((s) => [s.id, s]));
  const edits = new Map<string, Shape>();
  for (const id of new Set(selection)) {
    const item = ids.get(id);
    if (!item || !canChangeShape(item) || ancestors(item, ids).some((s) => s.hidden || s.locked))
      return reject('Choose visible, unlocked diagram shapes without component or template bindings.');
    if (item.kind !== kind) edits.set(id, withKind(item, kind));
  }
  if (!edits.size) return { ok: true, changed: [] };
  const pageOf = (s: Shape) => s.page ?? firstSheet.id;
  const wires: Shape[] = [];
  for (const s of data.shapes) {
    if (s.instanceOf && edits.has(s.instanceOf))
      return reject('This layer has linked copies. Detach the copies first.');
    if (rule && s.kind === 'wire') wires.push(s);
  }
  if (rule)
    for (const edge of wires) {
      if (!edits.has(edge.from!) && !edits.has(edge.to!)) continue;
      const source = edits.get(edge.from!) ?? ids.get(edge.from!)!;
      const target = edits.get(edge.to!) ?? ids.get(edge.to!)!;
      const reason = connectionProblem(rule, {
        label: edge.text || undefined,
        source,
        target,
        previous: edge,
        fromPort: edge.fromPort,
        toPort: edge.toPort,
        wires: wires.filter((s) => s !== edge && pageOf(s) === pageOf(edge)),
      });
      if (reason) return reject(reason);
      if (board.get() !== data) return reject('The board changed. Select the shapes again.');
    }
  try {
    board.edit([...edits.values()]);
  } catch {
    return reject('Cannot change these shapes. Check their linked styles and components.');
  }
  return { ok: true, changed: [...edits.keys()] };
}
