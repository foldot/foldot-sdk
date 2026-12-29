import type { Board } from './model';
import type { ConnectionRule } from './connections';
import type { Shape } from './contract';
import type { diagramPaths } from './connector';
import { nearestWirePoint, traceWire, type Point } from './waypoints';
import { autoRouting, blocksRoute } from './obstacles';
import { planConnectorStep, type ConnectorStep } from './insert-step';

export type StepDrop = {
  base: ReturnType<Board['get']>;
  id: string;
  percent: number;
  existingId: string;
  plan: ConnectorStep;
  review: boolean;
};

// Use routes as they were at pointer down. A moving card can otherwise
// cause automatic routing to move the connector away from the pointer.
export function stepDropTarget(
  wires: readonly Shape[],
  paths: ReturnType<typeof diagramPaths>,
  point: Point,
  radius: number,
  moving?: Shape,
) {
  let nearest: { id: string; percent: number } | undefined;
  for (const w of wires) {
    const path = paths.get(w.id);
    if (!path || w.locked) continue;
    const { x, y, tx, ty, bounds } = path;
    if (bounds) {
      if (
        point.x < bounds.x - radius ||
        point.x > bounds.x + bounds.width + radius ||
        point.y < bounds.y - radius ||
        point.y > bounds.y + bounds.height + radius
      )
        continue;
    } else if (
      !path.bend &&
      (point.x < Math.min(x, tx) - radius ||
        point.x > Math.max(x, tx) + radius ||
        point.y < Math.min(y, ty) - radius ||
        point.y > Math.max(y, ty) + radius)
    )
      continue;
    const hit = nearestWirePoint(w, path, point);
    if (!hit || hit.percent < 5 || hit.percent > 95) continue;
    const distance = Math.hypot(point.x - hit.x, point.y - hit.y);
    // At crossings pick the last painted eligible line.
    if (distance <= radius) {
      if (moving && path.detour && autoRouting(w)) {
        const direct = traceWire(path, w.routing, path.bend, undefined, undefined, true);
        if (direct.samples && blocksRoute(moving, direct.samples, w.weight)) continue;
      }
      radius = distance;
      nearest = { id: w.id, percent: hit.percent };
    }
  }
  return nearest;
}

export function previewStepDrop(
  board: Board,
  target: { id: string; percent: number },
  existingId: string,
  rule?: ConnectionRule,
): StepDrop | undefined {
  const plan = planConnectorStep(board, target.id, {
    percent: target.percent,
    existingId,
    rule,
    expandFrame: true,
    expandAncestors: true,
  });
  if (!plan.ok) return;
  return { ...target, base: board.get(), existingId, plan, review: !!plan.layout || plan.shifted };
}
