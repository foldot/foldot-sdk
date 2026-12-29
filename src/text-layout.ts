// Use the same font metrics as the browser when available. The fallback keeps
// server-side SVG rendering deterministic without requiring a native canvas.
let cached: CanvasRenderingContext2D | null | undefined;
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
export function measureTextWidth(size: number, font: string, weight: number, spacing: number) {
  const context =
    typeof document === 'undefined'
      ? null
      : (cached ?? (cached = document.createElement('canvas').getContext('2d')));
  if (context) context.font = weight + ' ' + size + 'px ' + font;
  return (s: string) =>
    (context
      ? context.measureText(s).width
      : Array.from(s).reduce((w, c) => w + size * (c.charCodeAt(0) > 255 ? 1 : 0.55), 0)) +
    spacing * size * s.length;
}
export function wrapLines(
  text: string,
  width: number,
  size: number,
  font: string,
  weight: number,
  spacing: number,
  maxLines: number,
) {
  const measure = measureTextWidth(size, font, weight, spacing);
  const lines: string[] = [];
  const limit = Math.max(1, Math.ceil(maxLines));
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.match(/\S+|[ \t]+/gu) ?? []) {
      if (line && measure(line + word) > width) {
        lines.push(line.trimEnd());
        if (lines.length >= limit) return lines;
        line = '';
        if (!word.trim()) continue;
      }
      if (measure(word) <= width) {
        line += word;
        continue;
      }
      for (const { segment } of segmenter.segment(word)) {
        if (line && measure(line + segment) > width) {
          lines.push(line);
          line = '';
          if (lines.length >= limit) return lines;
        }
        line += segment;
      }
    }
    lines.push(line);
    if (lines.length >= limit) return lines;
  }
  return lines;
}
