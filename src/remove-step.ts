import { ancestors, firstSheet, foldedTopics, isDiagramKind, validate, type Shape } from './contract';
import { connectionProblem, type ConnectionRule } from './connections';
import { inletOffsets, wireEnds, wirePath } from './connector';
import { autoRouting, obstacleIndex } from './obstacles';
import { projectScene } from './projection';
import { renderVector } from './scene';
import {
  hasRoutePoints,
  transferRoutePoints,
  type RoutePointMode,
  type RoutePointReview,
} from './step-route';
import type { Board } from './model';

const reject = (reason: string) => ({ ok: false as const, reason });
type Rejected = ReturnType<typeof reject> & { points?: RoutePointReview };
export type StepRemoval =
  | Rejected
  | {
      ok: true;
      points?: RoutePointReview;
      step: Shape;
      source: Shape;
      target: Shape;
      edge: Shape;
      /** ID of the screen kept on the canvas outside the generated flow. */
      detachedScreen?: string;
      previewSVG: () => string;
      apply: () => { ok: true } | Rejected;
    };
const caption = (s: Shape) => s.text.trim().replace(/\s+/gu, ' ');
const linked = (s: Shape) =>
  s.group || s.component || s.instanceOf || s.library || s.variantSet || s.storySlot || s.layoutLink;
export const protectedButton = (s: Shape) =>
  s.locked ||
  s.hidden ||
  s.group ||
  s.instanceOf ||
  s.component ||
  s.storySlot?.role !== 'action' ||
  s.storySlot.value !== s.text ||
  s.marks?.length ||
  s.condition ||
  s.interaction ||
  s.assignment ||
  s.displayVariable;

// Only redirect the generated action for this exact wire. A screen is artwork:
// keep its layers and navigation, but take it out of future flow comparisons.
function screenEdits(page: Shape[], step: Shape, edge: Shape, outgoing: Shape, target: Shape) {
  const screens = page.filter((s) => s.sourceNote === step.id);
  const incomingActions = page.filter((s) => s.sourceWire === edge.id);
  const leavingActions = page.filter((s) => s.sourceWire === outgoing.id);
  if (!screens.length && !incomingActions.length && !leavingActions.length) return { changes: [] };
  const screen = screens[0];
  if (screens.length !== 1 || !screen.storyRoot)
    return reject('Choose a step outside the start screen and shared prototypes.');
  const member = (s: Shape) => (s.storyRoot ?? s.id) === screen.storyRoot;
  const members = page.filter(member);
  const from = members.find((s) => s.sourceNote === edge.from);
  const to = members.find((s) => s.sourceNote === target.id);
  const button = incomingActions[0],
    next = leavingActions[0];
  if (
    !from ||
    !to ||
    [from, to, screen].some((s) => s.hidden || s.locked || s.parent || linked(s)) ||
    incomingActions.length !== 1 ||
    leavingActions.length !== 1 ||
    button.parent !== from.id ||
    button.to !== screen.id ||
    next.parent !== screen.id ||
    next.to !== to.id ||
    protectedButton(button) ||
    protectedButton(next) ||
    // Detached artwork can still point here. It remains usable, as do
    // independent links. Only competing actions in this story are ambiguous.
    page.some(
      (s) =>
        s.id !== button.id &&
        s.storySlot?.role === 'action' &&
        s.to === screen.id &&
        s.parent &&
        members.some((frame) => frame.id === s.parent),
    )
  )
    return reject('Review the linked screens first. Their buttons must still follow this flow.');
  const text = caption(edge) || caption(target);
  if (!text || Array.from(text).length > 25)
    return reject('Use a short destination or connector label for the linked button.');
  return {
    detachedScreen: screen.id,
    changes: [
      { ...screen, sourceNote: undefined, storyRoot: undefined },
      { ...button, to: to.id, text, storySlot: { role: 'action' as const, value: text } },
    ],
  };
}

/** Preview a one-in, one-out bypass. No rule calls or shared edits until apply. */
export function planStepRemoval(
  board: Board,
  stepId: string,
  { rule, routePoints }: { rule?: ConnectionRule; routePoints?: RoutePointMode } = {},
): StepRemoval {
  const base = board.get();
  const step = base.shapes.find((s) => s.id === stepId);
  if (!step || (step.kind !== 'note' && !isDiagramKind(step.kind)))
    return reject('Choose a sticky note or diagram shape.');
  const page = base.shapes.filter((s) => (s.page ?? firstSheet.id) === (step.page ?? firstSheet.id));
  const ids = new Map(page.map((s) => [s.id, s]));
  const wires = page.filter((s) => s.kind === 'wire');
  const entering = wires.filter((w) => w.to === stepId),
    leaving = wires.filter((w) => w.from === stepId);
  if (entering.length !== 1 || leaving.length !== 1)
    return reject('Choose a step with one incoming and one outgoing connector. Hidden lines count too.');
  const first = entering[0],
    last = leaving[0];
  const source = ids.get(first.from!)!,
    target = ids.get(last.to!)!;
  if (source === target) return reject('Reconnecting would create a link back to the same object.');
  const folded = foldedTopics(page);
  const unavailable = (s: Shape) =>
    folded.has(s.id) || [s, ...ancestors(s, ids)].some((a) => a.locked || a.hidden);
  if ([source, step, target, first, last].some(unavailable))
    return reject('Show and unlock both lines, all three steps and their frames.');
  if (
    [step, ...ancestors(step, ids), first, last].some((s) => linked(s) || s.sourceNote) ||
    step.to ||
    step.interaction ||
    step.assignment ||
    base.shapes.some(
      (s) =>
        s.instanceOf === stepId ||
        (s.kind !== 'wire' && (s.to === stepId || s.condition?.otherwise === stepId)),
    )
  )
    return reject('Detach groups, components or direct interactions before removing this step.');
  if (caption(first) && caption(last) && caption(first) !== caption(last))
    return reject('The lines have different labels. Keep one label before reconnecting.');
  const edge = { ...first, to: target.id, toPort: last.toPort, endTip: wireEnds(last).endTip };
  if (!caption(first) && caption(last)) {
    edge.text = last.text;
    edge.labelPercent = last.labelPercent;
  }
  const others = wires.filter((w) => w !== first && w !== last);
  if (others.some((w) => w.from === source.id && w.to === target.id && caption(w) === caption(edge)))
    return reject('That connection already exists. Give each route a distinct label.');
  const story = screenEdits(page, step, edge, last, target);
  if ('reason' in story) return story;
  const items = page.filter((s) => s.kind !== 'wire' && s.kind !== 'comment');
  const after = projectScene(items.filter((s) => s !== step));
  const world = new Map(after.map((s) => [s.id, s]));
  const before = step.parent || hasRoutePoints(first) || hasRoutePoints(last) ? projectScene(items) : [];
  if (step.parent) {
    for (const old of before) {
      const now = world.get(old.id);
      if (
        now &&
        (old.x !== now.x || old.y !== now.y || old.width !== now.width || old.height !== now.height) &&
        [old, ...ancestors(old, ids)].some((a) => a.locked)
      )
        return reject('Reflow would move a locked object. Unlock it first.');
    }
  }
  const visible = (s: Shape) => !folded.has(s.id) && ![s, ...ancestors(s, ids)].some((a) => a.hidden);
  const projectedSource = world.get(source.id)!,
    projectedTarget = world.get(target.id)!;
  const offsets = inletOffsets(
    wires.filter((w) => w !== last).map((w) => (w === first ? edge : w)),
    world,
    visible,
  );
  const transfer = transferRoutePoints({
    mode: routePoints,
    first,
    last,
    wires,
    before: new Map(before.filter(visible).map((s) => [s.id, s])),
    after: world,
    offsets,
    joined: edge,
  });
  if (transfer.reason) return { ...reject(transfer.reason), points: transfer.points };
  if (transfer.points) {
    try {
      validate({ version: 1, title: base.title, shapes: [edge] });
    } catch {
      return {
        ...reject('The new line exceeds board limits. Reset the points or move the steps closer.'),
        points: transfer.points,
      };
    }
  }
  const route = wirePath(
    edge,
    projectedSource,
    projectedTarget,
    world,
    offsets.get(edge.id),
    autoRouting(edge) ? obstacleIndex(after, visible) : undefined,
  );
  const preview = [projectedSource, projectedTarget, edge].map((s) => ({ ...s, parent: undefined }));
  const stale = () => reject('The board changed. Refresh the preview before reconnecting.');
  return {
    ok: true,
    ...structuredClone({ step, source, target, edge }),
    detachedScreen: story.detachedScreen,
    points: transfer.points,
    previewSVG: () => renderVector(preview, new Map([[edge.id, route]])).svg,
    apply() {
      if (board.get() !== base) return stale();
      if (rule) {
        const reason = connectionProblem(rule, {
          source,
          target,
          previous: first,
          wires: others,
          fromPort: edge.fromPort,
          toPort: edge.toPort,
          label: edge.text || undefined,
          dash: edge.dash ?? 'solid',
          routing: edge.routing ?? 'curve',
          weight: edge.weight,
          stroke: edge.stroke,
          ...wireEnds(edge),
        });
        if (reason) return reject(reason);
        if (board.get() !== base) return stale();
      }
      try {
        board.edit([edge, ...story.changes], [step.id, last.id]);
      } catch {
        return reject('Could not reconnect these steps. Check the board and try again.');
      }
      return { ok: true };
    },
  };
}
