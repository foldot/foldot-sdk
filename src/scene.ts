import { type Shape, uid } from './model';
import { canvasOverviewBounds } from './viewport';

export function projectScene(shapes: Shape[]) {
  const frames = new Map(shapes.filter((s) => s.kind === 'frame').map((s) => [s.id, s]));
  const cursor = new Map<string, { x: number; y: number; row: number }>();
  return shapes.map((s) => {
    const f = s.parent && frames.get(s.parent);
    if (!f) return s;
    if (!f.layout || f.layout === 'free') return { ...s, x: f.x + s.x, y: f.y + s.y };
    const pos = cursor.get(f.id) ?? { x: 16, y: 16, row: 0 };
    if (f.layout === 'grid' && pos.x > 16 && pos.x + s.width > f.width - 16) {
      pos.x = 16;
      pos.y += pos.row + 12;
      pos.row = 0;
    }
    const item = { ...s, x: f.x + pos.x, y: f.y + pos.y };
    if (f.layout === 'vertical') pos.y += s.height + 12;
    else {
      pos.x += s.width + 12;
      pos.row = Math.max(pos.row, s.height);
    }
    cursor.set(f.id, pos);
    return item;
  });
}
export function copyShapes(items: Shape[], dx: number, dy: number) {
  const ids = new Map(items.map((s) => [s.id, uid()]));
  return items.map((s, i) => {
    const nested = s.parent && ids.has(s.parent);
    return {
      ...s,
      id: ids.get(s.id)!,
      z: Date.now() + i / 1000,
      x: s.x + (nested ? 0 : dx),
      y: s.y + (nested ? 0 : dy),
      to: s.to ? (ids.get(s.to) ?? s.to) : undefined,
      parent: s.parent ? (ids.get(s.parent) ?? s.parent) : undefined,
    };
  });
}
export function connector(a: Shape, b: Shape, ids: Map<string, Shape>) {
  const frame = a.parent && ids.get(a.parent);
  if (frame && b.kind === 'frame' && b.x < frame.x) {
    const start = a.x + a.width / 2,
      end = b.x + b.width / 2;
    const below = Math.max(frame.y + frame.height, b.y + b.height) + 30;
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

  const forward = a.x + a.width / 2 <= b.x + b.width / 2;
  const x = a.x + (forward ? a.width : 0),
    y = a.y + a.height / 2,
    tx = b.x + (forward ? 0 : b.width),
    ty = b.y + b.height / 2;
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
export function savePicture(scene: Shape[], title: string, png: boolean) {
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
          '<text text-anchor="middle" fill="' +
          s.ink +
          '" x="' +
          u +
          '" y="' +
          v +
          '" font-family="sans-serif" font-size="' +
          size +
          '">' +
          esc(t) +
          '</text>';
        let body =
          s.kind === 'ellipse'
            ? '<ellipse cx="' +
              x / 2 +
              '" cy="' +
              y / 2 +
              '" rx="' +
              x / 2 +
              '" ry="' +
              y / 2 +
              '" fill="' +
              s.fill +
              '"/>'
            : s.kind === 'path'
              ? '<polyline points="' +
                s.points?.map((p) => p.join(',')).join(' ') +
                '" fill="none" stroke="' +
                s.fill +
                '" stroke-width="3"/>'
              : s.kind === 'image'
                ? '<image width="' + x + '" height="' + y + '" href="' + (s.source || '') + '"/>'
                : s.kind === 'text'
                  ? ''
                  : '<rect width="' +
                    x +
                    '" height="' +
                    y +
                    '" fill="' +
                    s.fill +
                    '" rx="' +
                    (s.kind === 'button' ? 12 : 4) +
                    '"/>';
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
                x / 2,
                s.kind === 'frame' ? -8 : y / 2 + (i - (lines.length - 1) / 2) * s.size * 1.2 + s.size * 0.35,
              )),
          );
        }
        return (
          '<g transform="translate(' +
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
  const blob = new Blob([svg], { type: 'image/svg+xml' });
  if (!png) return download(blob, title + '.svg');
  const url = URL.createObjectURL(blob),
    im = new Image();
  im.onload = () => {
    const canvas = document.createElement('canvas'),
      scale = Math.min(2, 4096 / Math.max(w, h));
    canvas.width = Math.max(1, w * scale);
    canvas.height = Math.max(1, h * scale);
    canvas.getContext('2d')!.drawImage(im, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    canvas.toBlob((b) => {
      if (b) download(b, title + '.png');
    });
  };
  im.src = url;
}
