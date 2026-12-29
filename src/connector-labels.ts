import { ancestors, firstSheet, foldedTopics, type Shape } from './contract';
import { arrowTip, diagramPaths, wireCaptionSize, wireEnds, wireWidth } from './connector';
import { autoRouting, crosses, intersects, obstacleIndex, rectIndex, type Rect } from './obstacles';
import { projectScene } from './projection';
import { renderVector } from './scene';
import { canvasOverviewBounds } from './viewport';
import { pointAlongWire, traceWire, type Point } from './waypoints';
import type { Board } from './model';

export type ConnectorLabelOptions = {
  /** Defaults to the page of the first requested wire, or the first page. */
  page?: string;
  /** Omit for the visible labelled connectors on this page. */
  ids?: readonly string[];
  /** Auto moves only labels that overlap. Other modes prefer 25%, 50% or 75%. */
  position?: 'auto' | 'start' | 'center' | 'end';
  /** Leave numeric labelPercent values alone unless explicitly included. */
  includePositioned?: boolean;
};

type Failure = { ok: false; reason: string };
const fail = (reason: string): Failure => ({ ok: false, reason });
const pageOf = (s: Shape) => s.page ?? firstSheet.id;
const around = (point: Point, rx: number, ry = rx): Rect => ({
  left: point.x - rx,
  right: point.x + rx,
  top: point.y - ry,
  bottom: point.y + ry,
});
const padded = (rect: Rect, d: number) => ({
  left: rect.left - d,
  right: rect.right + d,
  top: rect.top - d,
  bottom: rect.bottom + d,
});
const asBox = (r: Rect) => ({ x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top });

function* positions(preferred: number) {
  yield preferred;
  for (let d = 1; preferred - d >= 5 || preferred + d <= 95; d++) {
    if (preferred - d >= 5) yield preferred - d;
    if (preferred + d <= 95) yield preferred + d;
  }
}

/** Plan a single placement pass, using the same sampled curves as manual
 * label dragging. Only confirmed labelPercent fields enter the document. */
export function planConnectorLabels(board: Board, options: ConnectorLabelOptions = {}) {
  const base = board.get();
  const requested = options.ids && new Set(options.ids);
  const mode = options.position ?? 'auto';
  if (!['start', 'center', 'end', 'auto'].includes(mode)) return fail('Choose a label position.');
  if (requested && (!requested.size || requested.size !== options.ids!.length))
    return fail('Choose distinct connectors.');
  const page =
    options.page ??
    (requested ? base.shapes.find((s) => requested.has(s.id))?.page : undefined) ??
    firstSheet.id;
  const items = base.shapes.filter((s) => pageOf(s) === page && s.kind !== 'comment');
  const folded = foldedTopics(items);
  const scene = projectScene(items.filter((s) => s.kind !== 'wire'));
  const ids = new Map(scene.map((s) => [s.id, s]));
  const shown = (s: Shape) => !s.hidden && !folded.has(s.id) && !ancestors(s, ids).some((f) => f.hidden);
  const wires = items.filter((s) => s.kind === 'wire' && !s.hidden);
  const routes = diagramPaths(wires, ids, shown);
  if (requested && [...requested].some((id) => !routes.has(id)))
    return fail('Choose visible connectors on one page.');
  const measure = wireCaptionSize();
  const entries = wires.flatMap((w) => {
    const route = routes.get(w.id);
    if (!route) return [];
    const path = traceWire(
      route,
      w.routing,
      route.bend,
      autoRouting(w) ? undefined : w.waypoints,
      undefined,
      true,
      route.detour,
    );
    const samples = path.samples!;
    const { rx: size, ry } = measure(w.text);
    // Reserve the entire path's possible caption envelope in the index.
    // The actual label rectangle moves as earlier choices are accepted.
    const extent = canvasOverviewBounds(samples.map((p) => ({ ...p, width: 0, height: 0 })));
    const tips = wireEnds(w);
    const tip = arrowTip.markerWidth * wireWidth(w, route.length, 1) + 3;
    const pad = Math.max(16, size, tip);
    const entry = {
      ...padded(
        { left: extent.x, top: extent.y, right: extent.x + extent.width, bottom: extent.y + extent.height },
        pad,
      ),
      w,
      route,
      samples,
      length: path.length,
      size,
      start: around(route, tips.startTip === 'none' ? 8 : tip),
      end: around({ x: route.tx, y: route.ty }, tips.endTip === 'none' ? 8 : tip),
      ry,
      label: w.text.trim() ? around({ x: route.mx, y: route.my }, size, ry) : undefined,
    };
    return [entry];
  });
  const targets = entries.filter((e) => e.label && (!requested || requested.has(e.w.id)));
  if (!targets.length) return fail('Choose connectors with labels.');
  const blocks = obstacleIndex(scene, shown);
  const nearby = rectIndex([...entries]);
  type Entry = (typeof entries)[number];
  function fits(e: Entry, rect: Rect) {
    const w = e.w;
    const a = ids.get(w.from!)!,
      b = ids.get(w.to!)!;
    // Do not hide the endpoint or the marker on this line.
    if (intersects(rect, e.start) || intersects(rect, e.end)) return false;
    for (const block of blocks(rect)) {
      if (
        block.shape.kind === 'frame' &&
        [a, b].some((node) => ancestors(node, ids).some((f) => f.id === block.shape.id))
      )
        continue;
      // Large decorative panels behind both endpoints are not obstacles.
      if (
        block.shape !== a &&
        block.shape !== b &&
        [a, b].every(
          (node) =>
            node.x >= block.left &&
            node.y >= block.top &&
            node.x + node.width <= block.right &&
            node.y + node.height <= block.bottom,
        )
      )
        continue;
      return false;
    }
    for (const other of nearby(rect)) {
      if (other === e) continue;
      if (
        intersects(rect, other.start) ||
        intersects(rect, other.end) ||
        (other.label && intersects(rect, other.label))
      )
        return false;
      const keep = padded(rect, Math.max(2, (other.w.weight ?? 2) / 2));
      for (let i = 1; i < other.samples.length; i++)
        if (crosses(other.samples[i - 1], other.samples[i], keep)) return false;
    }
    return true;
  }
  const edits: Shape[] = [];
  const moves: { id: string; text: string; from: number; to: number }[] = [];
  const locked: string[] = [],
    positioned: string[] = [];
  const preferred = { start: 25, center: 50, end: 75 };
  for (const e of targets) {
    const w = e.w;
    if (w.locked) {
      locked.push(w.id);
      continue;
    }
    if (w.labelPercent !== undefined && !options.includePositioned) {
      positioned.push(w.id);
      continue;
    }
    if (mode === 'auto' && fits(e, e.label!)) continue;
    if (!e.length) continue;
    const from = w.labelPercent ?? 50;
    for (const to of positions(mode === 'auto' ? from : preferred[mode])) {
      const point = pointAlongWire(e.samples, e.length, to, e.route);
      const rect = around(point, e.size, e.ry);
      if (!fits(e, rect)) continue;
      if (to === from && Math.hypot(e.route.mx - point.x, e.route.my - point.y) < 0.001) break;
      edits.push({ ...w, labelPercent: to });
      moves.push({ id: w.id, text: w.text, from, to });
      e.label = rect;
      break;
    }
  }
  const unresolved = targets.filter((e) => !fits(e, e.label!)).map((e) => ({ id: e.w.id, text: e.w.text }));
  const next = new Map(edits.map((w) => [w.id, w]));
  return {
    ok: true as const,
    count: targets.length,
    pageSize: items.length,
    moves,
    locked,
    positioned,
    unresolved,
    previewSVG({
      before = false,
      zoom = false,
      focusId,
    }: { before?: boolean; zoom?: boolean; focusId?: string } = {}) {
      const preview = new Map(routes);
      if (!before)
        for (const e of targets)
          if (next.has(e.w.id)) {
            const box = e.label!;
            preview.set(e.w.id, {
              ...e.route,
              mx: (box.left + box.right) / 2,
              my: (box.top + box.bottom) / 2,
            });
          }
      // Compare in the same viewport. A close-up includes both positions so
      // the label never jumps out of view when switching Before and After.
      const focus = focusId ? targets.filter((e) => e.w.id === focusId) : [];
      const changed = targets.filter((e) => next.has(e.w.id));
      const details = focus.length ? focus : changed.length ? changed : targets;
      const bounds = canvasOverviewBounds(
        zoom || focus.length
          ? details.flatMap((e) => [
              asBox(e.label!),
              asBox(around({ x: e.route.mx, y: e.route.my }, e.size, e.ry)),
            ])
          : targets.flatMap((e) => [asBox(e), ids.get(e.w.from!)!, ids.get(e.w.to!)!]),
      );
      const width = Math.max(264, bounds.width + 64),
        height = Math.max(128, bounds.height + 48);
      const viewport = {
        x: bounds.x + (bounds.width - width) / 2,
        y: bounds.y + (bounds.height - height) / 2,
        width,
        height,
      };
      return renderVector([...scene, ...wires], preview, viewport, undefined, base.paper).svg;
    },
    apply() {
      if (board.get() !== base) return fail('The board changed. Refresh before arranging labels.');
      if (edits.length) board.edit(edits);
      return { ok: true as const };
    },
  };
}
