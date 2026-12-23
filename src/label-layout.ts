import { isDiagramKind, type Shape } from './contract';
import { polygonPoints } from './geometry';

type Region = { x: number; y: number; width: number; height: number };
type Line = { text: string; start: number };
export type ShapeLabelLayout = Region & {
  size: number;
  lineHeight: number;
  lines: Line[];
  truncated: boolean;
};

const segments = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const words = new Intl.Segmenter('zh', { granularity: 'word' });
let canvas: CanvasRenderingContext2D | null | undefined;
const fractions = [0.2, 0.3, 0.4, 0.5, 0.6, 0.72, 0.84, 0.94];

// An axis-aligned label can use a wide, short band or a narrow, tall one.
// Work in shape coordinates so zoom, rotation and editor theme cannot affect it.
function regions(s: Shape) {
  const { width: w, height: h } = s;
  const border = s.stroke || s.outline ? (s.weight ?? 2) : 0;
  const pad = Math.min(8, Math.min(w, h) * 0.05) + border;
  const box = (cx: number, cy: number, width: number, height: number) => ({
    x: cx - width / 2 + pad,
    y: cy - height / 2 + pad,
    width: width - 2 * pad,
    height: height - 2 * pad,
  });
  const center = (width: number, height: number) => box(w / 2, h / 2, width, height);
  if (s.kind === 'rect') {
    const r = Math.min(w / 2, h / 2, s.radius ?? (s.outline ? Math.min(32, w / 4, h / 4) : 7));
    return [center(w - 0.6 * r, h - 0.6 * r)];
  }
  if (s.kind === 'callout') return [box(w / 2, h * 0.39, w, h * 0.78)];
  if (s.kind === 'chevron') return [center(w * 0.5, h)];
  if (s.kind === 'diamond') return fractions.map((t) => center(w * (1 - t), h * t));
  if (s.kind === 'triangle' || (s.kind === 'polygon' && s.sides === 3))
    return [0.6, 0.5, 0.4, 0.3, 0.2, 0.72, 0.84].map((t) => box(w / 2, h * (1 - t / 2), w * (1 - t), h * t));
  if (s.kind === 'ellipse') return fractions.map((t) => center(w * Math.sqrt(1 - t * t), h * t));
  // Regular polygons and stars are symmetric about the vertical center.
  // Intersect a band with every edge, including the inward tips of a star.
  const points = polygonPoints(s);
  const count = s.sides ?? (s.kind === 'star' ? 5 : 6);
  const cy =
    count % 2 === 0
      ? h / 2
      : h / (1 + Math.max(Math.cos(Math.PI / count), s.kind === 'star' ? (s.innerRadius ?? 0.45) : 0));
  return fractions.map((t) => {
    const half = t * Math.min(cy, h - cy);
    let extent = w / 2;
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i],
        [u, v] = points[(i + 1) % points.length];
      if (Math.min(y, v) > cy + half || Math.max(y, v) < cy - half) continue;
      if (Math.abs(y - v) < 1e-8) {
        if ((x - w / 2) * (u - w / 2) <= 0) extent = 0;
        else extent = Math.min(extent, Math.abs(x - w / 2), Math.abs(u - w / 2));
        continue;
      }
      const at = (a: number) => x + (u - x) * Math.max(0, Math.min(1, (a - y) / (v - y))) - w / 2;
      const left = at(cy - half),
        right = at(cy + half);
      extent = Math.min(extent, left * right <= 0 ? 0 : Math.min(Math.abs(left), Math.abs(right)));
    }
    return box(w / 2, cy, extent * 2, half * 2);
  });
}

function measure(s: Shape) {
  const ctx =
    typeof document === 'undefined' ? null : (canvas ??= document.createElement('canvas').getContext('2d'));
  // Measure at a fixed size once per distinct grapheme. Conservatively allow
  // bold and italic runs without creating or styling hidden DOM elements.
  const bold = s.bold || s.marks?.some((m) => m.format === 'bold');
  const italic = s.marks?.some((m) => m.format === 'italic');
  if (ctx)
    ctx.font =
      (italic ? 'italic ' : '') + (bold ? '700' : '500') + ' 100px ' + (s.font ?? 'system-ui, sans-serif');
  const cache = new Map<string, number>();
  return (g: string) => {
    const prior = cache.get(g);
    if (prior !== undefined) return prior;
    const value = g === '\t' ? '    ' : g;
    const width = ctx
      ? ctx.measureText(value).width / 100
      : Array.from(value).reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.62), 0);
    const result = Math.max(0.01, width * 1.03 + Math.max(0, s.letterSpacing ?? 0));
    cache.set(g, result);
    return result;
  };
}

/** Resolve an opt-in diagram label without changing its text or authored size.
 * The size is capped by the authored size. An ellipsis indicates that even
 * the smallest supported text does not fit. Offsets refer to the original text. */
export function shapeLabelLayout(s: Shape): ShapeLabelLayout | undefined {
  if (!s.fitText || !s.text || !isDiagramKind(s.kind)) return;
  const areas = regions(s).filter((a) => a.width > 0 && a.height > 0);
  const width = measure(s);
  const glyphs: { segment: string; index: number; width: number; newline: boolean }[] = [];
  // Bound interactive layout work on very large pasted documents.
  for (const { segment, index } of segments.segment(s.text)) {
    if (glyphs.length >= 4096) break;
    glyphs.push({ segment, index, width: width(segment), newline: /[\r\n]/.test(segment) });
  }
  const last = glyphs.at(-1)!;
  const end = last.index + last.segment.length;
  // Favor complete words in CJK and Latin labels. Avoid a line starting
  // with closing punctuation. A single overlong word can still break safely.
  const breaks = new Set<number>();
  for (const { index, segment } of words.segment(s.text.slice(0, end))) {
    if (!/^[\s，。！？、；：）》】」』,.:;!?%)]/u.test(segment)) breaks.add(index);
  }
  const ratio = Math.max(1.15, s.lineHeight ?? 1.25);
  const min = Math.min(s.size, 6);
  let best: ShapeLabelLayout | undefined;
  for (const area of areas) {
    const trySize = (size: number, partial = false) => {
      const lineHeight = size * ratio;
      const capacity = Math.floor(area.height / lineHeight + 1e-8);
      if (!capacity) return;
      const limit = area.width / size;
      const lines: Line[] = [];
      let i = 0;
      while (i < glyphs.length && lines.length < capacity) {
        const first = i;
        let length = 0,
          space = -1;
        while (i < glyphs.length && !glyphs[i].newline && length + glyphs[i].width <= limit) {
          length += glyphs[i].width;
          if (breaks.has(glyphs[i].index)) space = i;
          i++;
        }
        const hard = glyphs[i]?.newline;
        if (
          !hard &&
          i < glyphs.length &&
          space > first &&
          !breaks.has(glyphs[i].index) &&
          !/\s/u.test(glyphs[i].segment)
        ) {
          while (i > space) length -= glyphs[--i].width;
        }
        const truncated =
          partial &&
          ((i === first && !hard) ||
            (lines.length + 1 === capacity && (i < glyphs.length || end < s.text.length)));
        if (truncated) {
          while (i > first && length + width('…') > limit) length -= glyphs[--i].width;
        } else if (!hard && i === first) return;
        const start = glyphs[first].index;
        const text = s.text.slice(start, glyphs[i]?.index ?? end);
        lines.push({
          text: truncated ? text.trimEnd() + '…' : hard || i === glyphs.length ? text : text.trimEnd(),
          start,
        });
        if (truncated) break;
        if (hard) i++;
        else while (i < glyphs.length && glyphs[i].segment === ' ') i++;
      }
      const truncated = i < glyphs.length || end < s.text.length;
      if (!partial && truncated) return;
      if (truncated && !lines.at(-1)!.text.endsWith('…')) lines.at(-1)!.text = '…';
      const height = lines.length * lineHeight;
      return { ...area, y: area.y + (area.height - height) / 2, height, size, lineHeight, lines, truncated };
    };
    let low = min,
      high = Math.min(s.size, area.height / ratio);
    if (high < min || (best && !best.truncated && high < best.size)) continue;
    const full = trySize(high);
    if (full) {
      if (high === s.size) return full;
      if (!best || best.truncated || full.size > best.size) best = full;
      continue;
    }
    const small = trySize(min, true);
    if (!small) continue;
    if (small.truncated) {
      if (
        !best ||
        (best.truncated &&
          small.lines.at(-1)!.start + small.lines.at(-1)!.text.length >
            best.lines.at(-1)!.start + best.lines.at(-1)!.text.length)
      )
        best = small;
      continue;
    }
    let fit = small;
    while (high - low > 0.1) {
      const size = (low + high) / 2;
      const candidate = trySize(size);
      if (candidate) {
        low = size;
        fit = candidate;
      } else high = size;
    }
    if (!best || best.truncated || fit.size > best.size) best = fit;
  }
  return (
    best ?? {
      x: 0,
      y: 0,
      width: s.width,
      height: s.height,
      size: min,
      lineHeight: min * ratio,
      lines: [],
      truncated: true,
    }
  );
}
