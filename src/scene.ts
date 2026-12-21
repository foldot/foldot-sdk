import { exportWidgets } from './export-widgets';
import type { Extension } from './inspector';
import { foldedTopics } from './contract';
import { compoundPath } from './boolean';
import { imageWindow } from './image-window';
import { ancestors, descendants } from './contract';
import { gradientGeometry } from './paint';
import { pathData } from './curves';
import { isPolygon, polygonPoints, strokeDash } from './geometry';
import { frameLayout } from './frame-layout';
import { decoration, textRuns } from './runs';
import { wrapLines } from './text-layout';
import { type Shape, uid } from './model';
import { canvasOverviewBounds } from './viewport';

export function projectScene(shapes: Shape[]) {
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
  for (const raw of ordered) {
    const f = placements.get(raw.id) ?? raw;
    const children = groups.get(raw.id);
    if (!children) continue;
    if (!f.layout || f.layout === 'free') {
      for (const s of children) placements.set(s.id, { ...s, x: f.x + s.x, y: f.y + s.y });
    } else {
      const result = frameLayout(f, children);
      for (const [key, value] of result.placed) placements.set(key, value);
    }
  }
  return shapes.map((s) => placements.get(s.id) ?? s);
}
export function paintOrder(scene: Shape[]) {
  const ids = new Map(scene.map((s) => [s.id, s]));
  const depth = new Map(scene.filter((s) => s.kind === 'frame').map((s) => [s.id, ancestors(s, ids).length]));
  return [...scene].sort((a, b) => (depth.get(a.id) ?? Infinity) - (depth.get(b.id) ?? Infinity));
}
export function copyShapes(items: Shape[], dx: number, dy: number) {
  const ids = new Map(items.map((s) => [s.id, uid()]));
  const groups = new Map(items.filter((s) => s.group).map((s) => [s.group!, uid()]));
  return items.map((s, i) => {
    const nested = s.parent && ids.has(s.parent);
    return {
      ...s,
      id: ids.get(s.id)!,
      library: undefined,
      instanceOf: s.instanceOf ? (ids.get(s.instanceOf) ?? s.instanceOf) : undefined,
      group: s.group ? groups.get(s.group) : undefined,
      z: Date.now() + i / 1000,
      x: s.x + (nested ? 0 : dx),
      y: s.y + (nested ? 0 : dy),
      branchOf: s.branchOf ? ids.get(s.branchOf) : undefined,
      replyTo: s.replyTo ? (ids.get(s.replyTo) ?? s.replyTo) : undefined,
      from: s.from ? (ids.get(s.from) ?? s.from) : undefined,
      to: s.to ? (ids.get(s.to) ?? s.to) : undefined,
      parent: s.parent ? (ids.get(s.parent) ?? s.parent) : undefined,
    };
  });
}
export function connectionEnds(a: Shape, b: Shape, ids: Map<string, Shape>) {
  const frame = a.parent && ids.get(a.parent);
  if (frame && b.kind === 'frame' && b.x < frame.x) {
    const start = a.x + a.width / 2,
      end = b.x + b.width / 2;
    return {
      x: start,
      y: a.y + a.height,
      tx: end,
      ty: b.y + b.height,
      below: Math.max(frame.y + frame.height, b.y + b.height) + 30,
    };
  }
  if (Math.abs(a.y + a.height / 2 - b.y - b.height / 2) > Math.abs(a.x + a.width / 2 - b.x - b.width / 2)) {
    const down = a.y + a.height / 2 < b.y + b.height / 2;
    return {
      x: a.x + a.width / 2,
      y: a.y + (down ? a.height : 0),
      tx: b.x + b.width / 2,
      ty: b.y + (down ? 0 : b.height),
      vertical: true,
      forward: down,
    };
  }
  const forward = a.x + a.width / 2 <= b.x + b.width / 2;
  const x = a.x + (forward ? a.width : 0),
    y = a.y + a.height / 2,
    tx = b.x + (forward ? 0 : b.width),
    ty = b.y + b.height / 2;
  return { x, y, tx, ty, forward };
}
export function connector(a: Shape, b: Shape, ids: Map<string, Shape>, routing: Shape['routing'] = 'curve') {
  const { x, y, tx, ty, below, forward, vertical } = connectionEnds(a, b, ids);
  if (routing === 'straight') return `M ${x} ${y} L ${tx} ${ty}`;
  if (vertical) {
    const mid = (y + ty) / 2;
    return routing === 'elbow'
      ? `M ${x} ${y} V ${mid} H ${tx} V ${ty}`
      : `M ${x} ${y} C ${x} ${mid} ${tx} ${mid} ${tx} ${ty}`;
  }
  if (routing === 'elbow') return `M ${x} ${y} H ${(x + tx) / 2} V ${ty} H ${tx}`;
  if (below !== undefined) {
    const start = x,
      end = tx;
    return [
      'M',
      start,
      a.y + a.height,
      'V',
      below - 14,
      'q',
      0,
      14,
      -14,
      14,
      'H',
      end + 14,
      'q',
      -14,
      0,
      -14,
      -14,
      'V',
      b.y + b.height,
    ].join(' ');
  }

  const c = Math.max(36, Math.abs(tx - x) * 0.55) * (forward ? 1 : -1);
  return 'M ' + x + ' ' + y + ' C ' + (x + c) + ' ' + y + ' ' + (tx - c) + ' ' + ty + ' ' + tx + ' ' + ty;
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function linePath(s: Shape) {
  const x = s.reverse ? s.width : 0,
    y = s.flip ? s.height : 0,
    tx = s.width - x,
    ty = s.height - y;
  const a = Math.atan2(ty - y, tx - x);
  const cap = Math.min(14, Math.hypot(tx - x, ty - y) * 0.4);
  return [
    'M',
    x,
    y,
    'L',
    tx,
    ty,
    ...(s.kind === 'arrow'
      ? [
          'M',
          tx - cap * Math.cos(a - 0.45),
          ty - cap * Math.sin(a - 0.45),
          'L',
          tx,
          ty,
          tx - cap * Math.cos(a + 0.45),
          ty - cap * Math.sin(a + 0.45),
        ]
      : []),
  ].join(' ');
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

export function vector(
  scene: Shape[],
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
  const connections = scene;
  scene = scene.filter((s) => s.kind !== 'wire');
  const b = viewport ?? canvasOverviewBounds(scene),
    w = viewport ? b.width : Math.ceil(b.width + 64),
    h = viewport ? b.height : Math.ceil(b.height + 100);
  const esc = (text: string) =>
    text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const ids = new Map(scene.map((s) => [s.id, s]));
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w +
    '" height="' +
    h +
    '" viewBox="' +
    [b.x - (viewport ? 0 : 32), b.y - (viewport ? 0 : 32), w, h].join(' ') +
    '"><defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path fill="#6757ea" d="M0 0L8 4 0 8Z"/></marker></defs>' +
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
          case 'line':
            body =
              '<path d="' +
              linePath(s) +
              '" fill="none" stroke="' +
              s.fill +
              '" stroke-width="' +
              (s.weight ?? 2) +
              '" stroke-linecap="round" stroke-linejoin="round"' +
              pattern +
              '/>';
            break;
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
            rh = y / t.rowCount;
          body = `<rect width="${x}" height="${y}" fill="white" stroke="#d6d6e0"/>`;
          let grid = '';
          for (let i = 1; i < t.columns.length; i++) grid += 'M ' + i * cw + ' 0 V ' + y + ' ';
          for (let i = 1; i < t.rowCount; i++) grid += 'M 0 ' + i * rh + ' H ' + x + ' ';
          body += `<path stroke="#d6d6e0" d="${grid}"/>`;
          t.columns.forEach((c, i) => {
            for (let r = 0; r < t.rowCount; r++) {
              const text = t.cells[r + ':' + c.id];
              if (!text) continue;
              const lines = wrapLines(text, cw - 2, 14, font, weight, spacing, rh / 17.5);
              body +=
                `<svg x="${i * cw}" y="${r * rh}" width="${cw}" height="${rh}" overflow="hidden">` +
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
    connections
      .map((s) =>
        s.to && ids.has(s.to) && (!s.from || ids.has(s.from))
          ? '<path fill="none" stroke="#6757ea" stroke-width="2" marker-end="url(#arrow)" d="' +
            connector(s.from ? ids.get(s.from)! : s, ids.get(s.to)!, ids, s.routing) +
            '"/>' +
            (s.from && s.text
              ? (() => {
                  const { x, y, tx, ty } = connectionEnds(ids.get(s.from!)!, ids.get(s.to!)!, ids);
                  return `<text x="${(x + tx) / 2}" y="${(y + ty) / 2}" dominant-baseline="middle" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" fill="#302858" stroke="white" stroke-width="6" paint-order="stroke">${esc(s.text)}</text>`;
                })()
              : '')
          : '',
      )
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
