import { type Shape, uid } from './model';
import { canvasOverviewBounds } from './viewport';

export function projectScene(shapes: Shape[]) {
  const frames = new Map(shapes.filter((s) => s.kind === 'frame').map((s) => [s.id, s]));
  const cursor = new Map<string, { x: number; y: number; row: number }>();
  return shapes.map((s) => {
    const f = s.parent && frames.get(s.parent);
    if (!f) return s;
    if (!f.layout || f.layout === 'free') return { ...s, x: f.x + s.x, y: f.y + s.y };
    const pad = f.padding ?? 16,
      gap = f.gap ?? 12;
    const pos = cursor.get(f.id) ?? { x: pad, y: pad, row: 0 };
    if (f.layout === 'grid' && pos.x > pad && pos.x + s.width > f.width - pad) {
      pos.x = pad;
      pos.y += pos.row + gap;
      pos.row = 0;
    }
    const item = { ...s, x: f.x + pos.x, y: f.y + pos.y };
    if (f.layout === 'vertical') pos.y += s.height + gap;
    else {
      pos.x += s.width + gap;
      pos.row = Math.max(pos.row, s.height);
    }
    cursor.set(f.id, pos);
    return item;
  });
}
export function copyShapes(items: Shape[], dx: number, dy: number) {
  const ids = new Map(items.map((s) => [s.id, uid()]));
  const groups = new Map(items.filter((s) => s.group).map((s) => [s.group!, uid()]));
  return items.map((s, i) => {
    const nested = s.parent && ids.has(s.parent);
    return {
      ...s,
      id: ids.get(s.id)!,
      instanceOf: s.instanceOf ? (ids.get(s.instanceOf) ?? s.instanceOf) : undefined,
      group: s.group ? groups.get(s.group) : undefined,
      z: Date.now() + i / 1000,
      x: s.x + (nested ? 0 : dx),
      y: s.y + (nested ? 0 : dy),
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
  const forward = a.x + a.width / 2 <= b.x + b.width / 2;
  const x = a.x + (forward ? a.width : 0),
    y = a.y + a.height / 2,
    tx = b.x + (forward ? 0 : b.width),
    ty = b.y + b.height / 2;
  return { x, y, tx, ty, forward };
}
export function connector(a: Shape, b: Shape, ids: Map<string, Shape>) {
  const { x, y, tx, ty, below, forward } = connectionEnds(a, b, ids);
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
export function vector(scene: Shape[]) {
  scene = scene.filter((s) => s.kind !== 'comment');
  const b = canvasOverviewBounds(scene),
    w = Math.ceil(b.width + 64),
    h = Math.ceil(b.height + 100);
  const esc = (text: string) =>
    text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const ids = new Map(scene.map((s) => [s.id, s]));
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w +
    '" height="' +
    h +
    '" viewBox="' +
    [b.x - 32, b.y - 32, w, h].join(' ') +
    '"><defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path fill="#6757ea" d="M0 0L8 4 0 8Z"/></marker></defs>' +
    scene
      .map((s) => {
        const { width: x, height: y } = s;
        const label = (t: string, u: number, v: number, size = s.size) =>
          '<text text-anchor="' +
          (s.align === 'left' ? 'start' : s.align === 'right' ? 'end' : 'middle') +
          '" font-weight="' +
          (s.bold ? 700 : 400) +
          '" fill="' +
          s.ink +
          '" x="' +
          u +
          '" y="' +
          v +
          '" font-family="' +
          (s.font || 'sans-serif') +
          '" font-size="' +
          size +
          '">' +
          esc(t) +
          '</text>';
        const fill = s.outline ? 'none' : s.fill;
        const edge = s.outline || s.kind === 'diamond' ? ' stroke="' + s.ink + '" stroke-width="2"' : '';
        let body = '';
        switch (s.kind) {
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
          case 'diamond':
            body =
              '<polygon points="' +
              [x / 2, 0, x, y / 2, x / 2, y, 0, y / 2].join(' ') +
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
              '" stroke-linecap="round" stroke-linejoin="round"/>';
            break;
          case 'path':
            body =
              '<polyline points="' +
              s.points?.map((p) => p.join(',')).join(' ') +
              '" fill="none" stroke="' +
              s.fill +
              '" stroke-width="' +
              (s.weight ?? 3) +
              '"/>';
            break;
          case 'image':
            {
              const { x: left, y: top, zoom } = s.crop ?? { x: 0, y: 0, zoom: 1 };
              body = `<svg width="${x}" height="${y}" overflow="hidden"><image x="${-left * x * zoom}" y="${-top * y * zoom}" width="${x * zoom}" height="${y * zoom}" preserveAspectRatio="xMidYMid slice" href="${s.source || ''}"/></svg>`;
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
              (s.kind === 'button'
                ? 12
                : s.kind === 'note'
                  ? 0
                  : s.outline
                    ? Math.min(32, x / 4, y / 4)
                    : 4) +
              '"' +
              edge +
              '/>';
        }
        if (s.table) {
          const t = s.table;
          t.columns.forEach((c, i) => {
            for (let r = 0; r < t.rowCount; r++)
              body += label(
                t.cells[r + ':' + c.id] || '',
                ((i + 0.5) * x) / t.columns.length,
                ((r + 0.7) * y) / t.rowCount,
                14,
              );
          });
        } else {
          const lines = s.text.split('\n');
          lines.forEach(
            (l, i) =>
              (body += label(
                l,
                s.align === 'left' ? 10 : s.align === 'right' ? x - 10 : x / 2,
                s.kind === 'frame' ? -8 : y / 2 + (i - (lines.length - 1) / 2) * s.size * 1.2 + s.size * 0.35,
              )),
          );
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
          body +
          '</g>'
        );
      })
      .join('') +
    scene
      .map((s) =>
        s.to && ids.has(s.to)
          ? '<path fill="none" stroke="#6757ea" stroke-width="2" marker-end="url(#arrow)" d="' +
            connector(s, ids.get(s.to)!, ids) +
            '"/>'
          : '',
      )
      .join('') +
    '</svg>';
  return { svg, w, h };
}
async function raster(svg: string, w: number, h: number) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas'),
      scale = Math.min(2, 4096 / Math.max(w, h));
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
export async function savePicture(scene: Shape[], title: string, png: boolean, clipboard = false) {
  const { svg, w, h } = vector(scene);
  if (clipboard) {
    if (!png) return navigator.clipboard.writeText(svg);
    return navigator.clipboard.write([new ClipboardItem({ 'image/png': raster(svg, w, h) })]);
  }
  download(
    png ? await raster(svg, w, h) : new Blob([svg], { type: 'image/svg+xml' }),
    title + (png ? '.png' : '.svg'),
  );
}
