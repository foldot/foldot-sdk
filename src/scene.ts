import {
  connector,
  connectorPath,
  connectionEnds,
  aroundRow,
  linkColor,
  svgArrowTip,
  wireMarkers,
  wirePaint,
  inletOffsets,
  edgePoint,
  diagramPaths,
  bendBounds,
  captionBounds,
  type Ports,
  dashLength,
} from './connector';
export { connector, connectionEnds } from './connector';
import { tableHeaderRows } from './canvas-table';
import { exportWidgets } from './export-widgets';
import type { Extension } from './inspector';
import { foldedTopics } from './contract';
import { compoundPath } from './boolean';
import { imageWindow } from './image-window';
import { ancestors, descendants } from './contract';
import { gradientGeometry } from './paint';
import { pathData } from './curves';
import { isPolygon, polygonPoints, strokeDash } from './geometry';
import { decoration, textRuns } from './runs';
import { shapeLabelLayout } from './label-layout';
import { wrapLines } from './text-layout';
import { type Shape, uid } from './model';
import { canvasOverviewBounds } from './viewport';
import { projectScene } from './projection';
export { projectScene };
export function paintOrder(scene: Shape[]) {
  const ids = new Map(scene.map((s) => [s.id, s]));
  const depth = new Map(scene.filter((s) => s.kind === 'frame').map((s) => [s.id, ancestors(s, ids).length]));
  return [...scene].sort((a, b) => (depth.get(a.id) ?? Infinity) - (depth.get(b.id) ?? Infinity));
}
export function copyShapes(items: Shape[], dx: number, dy: number) {
  const ids = new Map(items.map((s) => [s.id, uid()]));
  const linked = new Set(
    items
      .filter((s) => s.sourceNote && ids.has(s.sourceNote) && (!s.storyRoot || ids.has(s.storyRoot)))
      .map((s) => s.id),
  );
  const groups = new Map(items.filter((s) => s.group).map((s) => [s.group!, uid()]));
  return items.map((s, i) => {
    const nested = s.parent && ids.has(s.parent);
    return {
      ...s,
      id: ids.get(s.id)!,
      library: undefined,
      variantSet: undefined,
      variantValues: undefined,
      instanceOf: s.instanceOf ? (ids.get(s.instanceOf) ?? s.instanceOf) : undefined,
      designChange: nested ? s.designChange : undefined,
      group: s.group ? groups.get(s.group) : undefined,
      z: Date.now() + i / 1000,
      x: s.x + (nested ? 0 : dx),
      y: s.y + (nested ? 0 : dy),
      sourceNote: linked.has(s.id) ? ids.get(s.sourceNote!) : undefined,
      storyRoot: linked.has(s.id) && s.storyRoot ? ids.get(s.storyRoot) : undefined,
      storySlot: s.parent && linked.has(s.parent) ? s.storySlot : undefined,
      sourceWire: s.sourceWire && s.parent && linked.has(s.parent) ? ids.get(s.sourceWire) : undefined,
      branchOf: s.branchOf ? ids.get(s.branchOf) : undefined,
      anchor: s.anchor ? (ids.get(s.anchor) ?? s.anchor) : undefined,
      replyTo: s.replyTo ? (ids.get(s.replyTo) ?? s.replyTo) : undefined,
      from: s.from ? (ids.get(s.from) ?? s.from) : undefined,
      to: s.to ? (ids.get(s.to) ?? s.to) : undefined,
      condition: s.condition
        ? { ...s.condition, otherwise: ids.get(s.condition.otherwise) ?? s.condition.otherwise }
        : undefined,
      parent: s.parent ? (ids.get(s.parent) ?? s.parent) : undefined,
    };
  });
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function lineParts(s: Shape) {
  const x = s.reverse ? s.width : 0,
    y = s.flip ? s.height : 0,
    tx = s.width - x,
    ty = s.height - y;
  const a = Math.atan2(ty - y, tx - x);
  const cap = Math.min(8.5 + Math.max(0, (s.weight ?? 2) - 2) * 0.8, Math.hypot(tx - x, ty - y) * 0.4);
  const shaft = `M ${x} ${y} L ${tx} ${ty}`;
  if (s.kind !== 'arrow') return { shaft };
  const tip = `M ${tx - cap * Math.cos(a - 0.57)} ${ty - cap * Math.sin(a - 0.57)} L ${tx} ${ty} L ${tx - cap * Math.cos(a + 0.57)} ${ty - cap * Math.sin(a + 0.57)}`;
  return { shaft, tip };
}

// A diagram edge belongs to a slide only when both endpoints are visible on it.
export function frameScene(scene: Shape[], frame: Shape) {
  const members = descendants(scene, [frame.id]);
  const hidden = descendants(
    scene,
    scene.filter((s) => s.hidden).map((s) => s.id),
  );
  const folded = foldedTopics(scene);
  const visible = (id: string) => members.has(id) && !hidden.has(id) && !folded.has(id);
  return scene.filter((s) =>
    s.kind === 'wire'
      ? !!s.from && !!s.to && !hidden.has(s.id) && visible(s.from) && visible(s.to)
      : s.kind !== 'comment' && visible(s.id),
  );
}

// A return from a bottom button to a screen above it would run over the
// source content. Use an open side of the column within the export margin.
function columnReturn(a: Shape, origin: Shape, b: Shape, frames: Shape[], offset = 0) {
  if (
    a.kind !== 'button' ||
    (a.routing && a.routing !== 'curve') ||
    a.angle ||
    origin.parent ||
    origin.angle ||
    b.kind !== 'frame' ||
    b.parent ||
    b.angle ||
    b.y + b.height > origin.y ||
    a.y < origin.y + origin.height / 2 ||
    a.x < origin.x ||
    a.x + a.width > origin.x + origin.width ||
    a.y + a.height > origin.y + origin.height
  )
    return;
  for (const side of [-1, 1]) {
    const edge = side < 0 ? origin.x : origin.x + origin.width;
    const end = edgePoint(b, false, side, offset);
    if (Math.abs(edge - end.x) > 8) continue;
    const { x, y } = edgePoint(a, false, side);
    const tx = end.x,
      ty = end.y;
    const lane = (side < 0 ? Math.min(edge, tx) : Math.max(edge, tx)) + side * 24;
    const r = Math.min(24, (y - ty) / 2);
    if (
      frames.some((f) => {
        if (f === origin || f === b || f.y >= y + 8 || f.y + f.height <= ty - 8) return false;
        // Between the turns only the gutter has to be clear. A screen in
        // the same column can sit between the two endpoints.
        const inner = f.y < ty + r + 8 ? tx : f.y + f.height > y - r - 8 ? edge : lane;
        return f.x < Math.max(lane, inner) + 8 && f.x + f.width > Math.min(lane, inner) - 8;
      })
    )
      continue;
    const turn = side * r;
    const d = `M ${x} ${y} L ${lane - turn} ${y} C ${lane - turn * 0.45} ${y} ${lane} ${y - r * 0.45} ${lane} ${y - r} L ${lane} ${ty + r} C ${lane} ${ty + r * 0.45} ${lane - turn * 0.45} ${ty} ${tx} ${ty}`;
    return { x, y, tx, ty, d, below: undefined };
  }
}

// The board, thumbnails and static exports must agree on both branch paths.
// Keep a single list of top-level frames so we never scan individual layers for obstacles.
export function prototypePaths(ids: Map<string, Shape>, shown: (s: Shape) => boolean = () => true) {
  const paths: ReturnType<typeof route>[] = [];
  const frames: Shape[] = [];
  for (const s of ids.values()) if (s.kind === 'frame' && !s.parent && shown(s)) frames.push(s);
  frames.sort((a, b) => a.x - b.x);
  const links: { id: string; from: string; to: string; alternate: boolean }[] = [];
  for (const s of ids.values()) {
    if (!s.to || s.kind === 'wire' || !shown(s)) continue;
    const primary = ids.get(s.to);
    const other = s.condition && ids.get(s.condition.otherwise);
    if (!primary || !shown(primary) || (s.condition && (!other || !shown(other)))) continue;
    links.push({ id: s.id, from: s.id, to: primary.id, alternate: false });
    if (other) links.push({ id: s.id + ':else', from: s.id, to: other.id, alternate: true });
  }
  const offsets = inletOffsets(links, ids);
  function route(a: Shape, b: Shape, alternate: boolean, offset?: Ports) {
    const ends = connectionEnds(a, b, ids, offset);
    const name = { source: a.id, alternate };
    const origin = a.parent && ids.get(a.parent);
    if (origin) {
      const back = columnReturn(a, origin, b, frames, offset?.end);
      if (back) return { ...name, ...back };
    }
    // A forward link can skip a whole screen. Bend around that row rather
    // than drawing over intervening artwork or the return link below it.
    if (
      origin &&
      !origin.parent &&
      b.kind === 'frame' &&
      !b.parent &&
      origin.x + origin.width < b.x &&
      origin.y < b.y + b.height &&
      b.y < origin.y + origin.height
    ) {
      const low = Math.min(origin.y, b.y),
        high = Math.max(origin.y + origin.height, b.y + b.height);
      let floor = high,
        blocked = false;
      let l = 0,
        h = frames.length;
      while (l < h) {
        const m = (l + h) >>> 1;
        if (frames[m].x < origin.x + origin.width) l = m + 1;
        else h = m;
      }
      for (let i = l; i < frames.length && frames[i].x < b.x; i++) {
        const frame = frames[i];
        if (frame.x + frame.width <= b.x && frame.y < high && frame.y + frame.height > low) {
          blocked = true;
          floor = Math.max(floor, frame.y + frame.height);
        }
      }
      if (blocked) {
        const { x, y } = edgePoint(a, true, 1, alternate ? -a.width * 0.18 : 0);
        const { x: tx, y: ty } = edgePoint(b, true, 1, alternate ? b.width * 0.18 : 0);
        const level = floor + (alternate ? 66 : 56);
        const d = aroundRow(x, y, tx, ty, level);
        return { ...name, x, y, tx, ty, d, below: level };
      }
    }
    return { ...name, ...ends, d: connectorPath(ends, a.routing) };
  }
  for (const link of links)
    paths.push(route(ids.get(link.from)!, ids.get(link.to)!, link.alternate, offsets.get(link.id)));
  return paths;
}

export function vector(
  scene: Shape[],
  viewport?: Pick<Shape, 'x' | 'y' | 'width' | 'height'>,
  extensions?: Record<string, Extension>,
  background?: string,
) {
  return renderVector(scene, undefined, viewport, extensions, background);
}

// Step previews show a small set of objects, but the two paths are routed
// against the full page at planning time. Ordinary exports compute their own.
export function renderVector(
  scene: Shape[],
  plannedRoutes?: ReturnType<typeof diagramPaths>,
  viewport?: Pick<Shape, 'x' | 'y' | 'width' | 'height'>,
  extensions?: Record<string, Extension>,
  background?: string,
) {
  scene = exportWidgets(scene, extensions);
  const folded = foldedTopics(scene);
  scene = scene.filter((s) => !folded.has(s.id));
  const hidden = descendants(
    scene,
    scene.filter((s) => s.hidden).map((s) => s.id),
  );
  scene = paintOrder(scene.filter((s) => s.kind !== 'comment' && !hidden.has(s.id)));
  const connections = scene.filter((s) => s.kind === 'wire');
  scene = scene.filter((s) => s.kind !== 'wire');
  const ids = new Map(scene.map((s) => [s.id, s]));
  const routes = plannedRoutes ?? diagramPaths(connections, ids);
  // Respect an explicit crop and keep existing margins when the entire
  // caption already fits. Expand only exports that would cut off text.
  let b = viewport ?? canvasOverviewBounds([...scene, ...bendBounds(routes)]);
  if (!viewport) {
    const clipped = captionBounds(routes, connections).filter(
      (r) =>
        r.x < b.x - 32 ||
        r.y < b.y - 32 ||
        r.x + r.width > b.x + b.width + 32 ||
        r.y + r.height > b.y + b.height + 68,
    );
    if (clipped.length) b = canvasOverviewBounds([b, ...clipped]);
  }
  const w = viewport ? b.width : Math.ceil(b.width + 64),
    h = viewport ? b.height : Math.ceil(b.height + 100);
  const esc = (text: string) =>
    text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w +
    '" height="' +
    h +
    '" viewBox="' +
    [b.x - (viewport ? 0 : 32), b.y - (viewport ? 0 : 32), w, h].join(' ') +
    '"><defs>' +
    svgArrowTip() +
    '</defs>' +
    (background && /^#[0-9a-f]{6}$/i.test(background)
      ? `<rect x="${b.x - (viewport ? 0 : 32)}" y="${b.y - (viewport ? 0 : 32)}" width="${w}" height="${h}" fill="${background}"/>`
      : '') +
    scene
      .map((s, index) => {
        const { width: x, height: y } = s;
        const frame = s.kind === 'frame',
          note = s.kind === 'note';
        const font = s.font ?? (note ? 'Helvetica, Arial, sans-serif' : 'system-ui, sans-serif');
        const weight = frame ? 600 : s.bold ? 700 : s.kind === 'button' ? 600 : 500;
        const align = frame ? 'left' : (s.align ?? 'center');
        const spacing = s.letterSpacing ?? (s.kind === 'text' ? -0.025 : -0.02);
        const label = (t: string, u: number, v: number, size = s.size, offset = 0) =>
          `<text xml:space="preserve" text-anchor="${align === 'left' ? 'start' : align === 'right' ? 'end' : 'middle'}" font-weight="${weight}" fill="${frame ? '#68697f' : s.ink}" x="${u}" y="${v}" font-family="${esc(font)}" letter-spacing="${spacing}em" font-size="${size}">${
            s.marks?.length
              ? textRuns(t, s.marks, offset)
                  .map(({ text, formats }) => {
                    const line = decoration(formats);
                    return `<tspan${formats.includes('bold') ? ' font-weight="700"' : ''}${formats.includes('italic') ? ' font-style="italic"' : ''}${line ? ' text-decoration="' + line + '"' : ''}>${esc(text)}</tspan>`;
                  })
                  .join('')
              : esc(t)
          }</text>`;
        const clip = (content: string, radius = 0) =>
          `<clipPath id="bounds${index}"><rect width="${x}" height="${y}" rx="${radius}"/></clipPath><g clip-path="url(#bounds${index})">${content}</g>`;
        let fill = s.outline ? 'none' : s.fill;
        let definitions = '';
        if (s.gradient && !s.outline) {
          const { x1, y1, x2, y2, cx, cy, r } = gradientGeometry(s);
          const linear = s.gradient.type === 'linear';
          const tag = linear ? 'linearGradient' : 'radialGradient';
          const coords = linear
            ? `x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`
            : `cx="${cx}" cy="${cy}" r="${r}"`;
          definitions = `<defs><${tag} id="paint${index}" gradientUnits="userSpaceOnUse" ${coords}><stop stop-color="${s.fill}"/><stop offset="1" stop-color="${s.gradient.color}"/></${tag}></defs>`;
          fill = `url(#paint${index})`;
        }
        const pattern = strokeDash(s) ? ` stroke-dasharray="${strokeDash(s)}"` : '';
        const edge =
          s.outline || s.stroke || isPolygon(s.kind)
            ? ` stroke="${s.stroke ?? s.ink}" stroke-width="${s.weight ?? 2}" stroke-linejoin="round" stroke-linecap="round"${pattern}`
            : '';
        let body = '';
        switch (s.kind) {
          case 'compound':
            body = `<path d="${compoundPath(s)}" fill-rule="evenodd" fill="${fill}"${edge}/>`;
            break;
          case 'ellipse':
            body =
              '<ellipse cx="' +
              x / 2 +
              '" cy="' +
              y / 2 +
              '" rx="' +
              x / 2 +
              '" ry="' +
              y / 2 +
              '" fill="' +
              fill +
              '"' +
              edge +
              '/>';
            break;
          case 'triangle':
          case 'polygon':
          case 'star':
          case 'chevron':
          case 'callout':
          case 'diamond':
            body =
              '<polygon points="' +
              polygonPoints(s)
                .map((p) => p.join(','))
                .join(' ') +
              '" fill="' +
              fill +
              '"' +
              edge +
              '/>';
            break;
          case 'arrow':
          case 'line': {
            const { shaft, tip } = lineParts(s);
            const common = `fill="none" stroke="${s.fill}" stroke-width="${s.weight ?? 2}" stroke-linecap="round" stroke-linejoin="round"`;
            body = `<path d="${shaft}" ${common}${pattern}/>` + (tip ? `<path d="${tip}" ${common}/>` : '');
            break;
          }
          case 'path':
            body = `<path d="${pathData(s)}" fill="${s.closed && s.interior ? s.interior : 'none'}" stroke="${s.noStroke ? 'none' : s.fill}" stroke-width="${s.weight ?? 3}" stroke-linejoin="round" stroke-linecap="round"${pattern}/>`;
            break;
          case 'image':
            {
              const { left, top, width: sx, height: sy } = imageWindow(s);
              body = clip(
                `<svg width="${x}" height="${y}" overflow="hidden"><image x="${-left * x * sx}" y="${-top * y * sy}" width="${x * sx}" height="${y * sy}" preserveAspectRatio="xMidYMid slice" href="${s.source || ''}"/></svg>`,
                s.radius ?? 7,
              );
            }
            break;
          case 'text':
            break;
          default:
            body =
              '<rect width="' +
              x +
              '" height="' +
              y +
              '" fill="' +
              fill +
              '" rx="' +
              (s.radius ??
                (s.kind === 'button' ? 12 : note ? 0 : s.outline ? Math.min(32, x / 4, y / 4) : 7)) +
              '"' +
              edge +
              '/>';
        }
        if (s.table) {
          const t = s.table,
            cw = x / t.columns.length,
            header = tableHeaderRows(t),
            rh = y / (t.rowCount + header);
          body = `<rect width="${x}" height="${y}" fill="white" stroke="#d6d6e0"/>`;
          if (header) body += `<rect width="${x}" height="${rh}" fill="#e4f2ee"/>`;
          let grid = '';
          for (let i = 1; i < t.columns.length; i++) grid += 'M ' + i * cw + ' 0 V ' + y + ' ';
          for (let i = 1; i < t.rowCount + header; i++) grid += 'M 0 ' + i * rh + ' H ' + x + ' ';
          body += `<path stroke="#d6d6e0" d="${grid}"/>`;
          t.columns.forEach((c, i) => {
            for (let r = -header; r < t.rowCount; r++) {
              const text = r < 0 ? c.title : t.cells[r + ':' + c.id];
              if (!text) continue;
              const lines = wrapLines(text, cw - 2, 14, font, weight, spacing, rh / 17.5);
              body +=
                `<svg x="${i * cw}" y="${(r + header) * rh}" width="${cw}" height="${rh}" overflow="hidden">` +
                lines
                  .map((l, n) =>
                    label(
                      l,
                      align === 'left' ? 1 : align === 'right' ? cw - 1 : cw / 2,
                      rh / 2 + (n - (lines.length - 1) / 2) * 17.5 + 5,
                      14,
                    ),
                  )
                  .join('') +
                '</svg>';
            }
          });
        } else if (s.fitText && s.text) {
          const layout = shapeLabelLayout(s)!;
          const u = layout.x + layout.width * (align === 'left' ? 0 : align === 'right' ? 1 : 0.5);
          const content = layout.lines
            .map((l, i) =>
              label(
                l.text,
                u,
                layout.y + (i + 0.5) * layout.lineHeight + layout.size * 0.35,
                layout.size,
                l.start,
              ),
            )
            .join('');
          body += clip(content);
        } else if (s.text && s.kind !== 'image') {
          const pad = note ? 10 : 0,
            size = frame ? 13 : s.size,
            lh = size * (s.lineHeight ?? (note ? 1.4 : 1.25));
          const lines = wrapLines(
            s.text,
            x - 2 * pad,
            size,
            font,
            weight,
            spacing,
            frame ? 1 : (y - 2 * pad) / lh,
          );
          const top = Math.max(pad, (y - lines.length * lh) / 2);
          let cursor = 0;
          const text = lines
            .map((l, i) => {
              const start = Math.max(cursor, s.text.indexOf(l, cursor));
              cursor = start + l.length;
              return label(
                l,
                frame ? 2 : align === 'left' ? pad : align === 'right' ? x - pad : x / 2,
                frame ? -13 : top + (i + 0.5) * lh + size * 0.35,
                size,
                start,
              );
            })
            .join('');
          body += frame ? text : clip(text);
        }
        return (
          '<g opacity="' +
          (s.opacity ?? 1) +
          '" transform="translate(' +
          s.x +
          ' ' +
          s.y +
          ') rotate(' +
          (s.angle * 180) / Math.PI +
          ' ' +
          x / 2 +
          ' ' +
          y / 2 +
          ')">' +
          definitions +
          body +
          '</g>'
        );
      })
      .join('') +
    scene
      .map((s) =>
        s.branchOf && ids.has(s.branchOf)
          ? `<path d="${connector(ids.get(s.branchOf)!, s, ids)}" fill="none" stroke="#54988e" stroke-width="2"/>`
          : '',
      )
      .join('') +
    prototypePaths(ids)
      .map(
        (p) =>
          `<path fill="none" stroke="${linkColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"${p.alternate ? ` stroke-dasharray="7 5" stroke-dashoffset="3.5" pathLength="${dashLength(p)}"` : ''} marker-end="url(#arrow)" d="${p.d}"/>`,
      )
      .join('') +
    connections
      .map((s, index) => {
        const path = routes.get(s.id);
        if (!path) return '';
        const paint = wirePaint(s, path);
        const { start, end, defs } = wireMarkers(s, 'wire-' + index, 'arrow');
        const marker =
          (end ? ` marker-end="url(#${end})"` : '') + (start ? ` marker-start="url(#${start})"` : '');
        const dash = paint.strokeDasharray
          ? ` stroke-dasharray="${paint.strokeDasharray}" stroke-dashoffset="${paint.strokeDashoffset}" pathLength="${paint.pathLength}"`
          : '';
        return (
          defs.map(({ id, reverse, tip }) => svgArrowTip(id, paint.stroke, reverse, tip)).join('') +
          `<path fill="none" stroke="${paint.stroke}" stroke-width="${paint.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${marker}${dash} d="${path.d}"/>` +
          (s.text
            ? `<text x="${path.mx}" y="${path.my}" dominant-baseline="middle" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" fill="#302858" stroke="white" stroke-width="6" paint-order="stroke">${esc(s.text)}</text>`
            : '')
        );
      })
      .join('') +
    '</svg>';
  return { svg, w, h };
}
export async function raster(svg: string, w: number, h: number, multiplier = 2) {
  if (!Number.isFinite(multiplier) || multiplier <= 0) throw Error('Invalid export scale');
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas'),
      scale = Math.min(multiplier, 4096 / Math.max(w, h));
    canvas.width = Math.max(1, w * scale);
    canvas.height = Math.max(1, h * scale);
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(Error('PNG encoding failed')))),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function savePicture(
  scene: Shape[],
  title: string,
  png: boolean,
  clipboard = false,
  extensions?: Record<string, Extension>,
  options: { scale?: number; background?: string } = {},
) {
  const { svg, w, h } = vector(scene, undefined, extensions, options.background);
  if (clipboard) {
    if (!png) return navigator.clipboard.writeText(svg);
    return navigator.clipboard.write([new ClipboardItem({ 'image/png': raster(svg, w, h, options.scale) })]);
  }
  download(
    png ? await raster(svg, w, h, options.scale) : new Blob([svg], { type: 'image/svg+xml' }),
    title + (png ? '.png' : '.svg'),
  );
}

// Dissolve a container without deleting its descendants. Keep projected child
// dimensions when the removed frame was using a layout.
export function unframe(board: import('./model').Board, id: string) {
  const shapes = board.get().shapes,
    scene = projectScene(shapes);
  const ids = new Map(scene.map((s) => [s.id, s]));
  const frame = ids.get(id);
  if (!frame || frame.kind !== 'frame' || frame.locked || ancestors(frame, ids).some((f) => f.locked))
    throw Error('Choose an unlocked frame');
  const outer = frame.parent ? ids.get(frame.parent) : undefined;
  const children = scene
    .filter((s) => s.parent === id)
    .map((s) => ({ ...s, parent: frame.parent, x: s.x - (outer?.x ?? 0), y: s.y - (outer?.y ?? 0) }));
  board.edit(children, [id]);
  return children.map((s) => s.id);
}
