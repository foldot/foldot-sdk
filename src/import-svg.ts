import { parseXml, XmlElement } from '@rgrove/parse-xml';
import { bisect } from './curves';
import svgpath from 'svgpath';
import { shape, validate, type Shape } from './contract';
import { createPath } from './vertices';
import { canvasOverviewBounds } from './viewport';

export function parsePathData(d: string, transform = '') {
  const path = svgpath(d).abs().unshort().unarc().abs();
  if (path.err || !path.segments.length || path.segments.length > 50000) throw Error('Invalid SVG path');
  if (transform) path.transform(transform);
  const points: number[][] = [];
  let closed = false;
  path.iterate((segment, i, x, y) => {
    const cmd = segment[0],
      v = segment.slice(1) as number[];
    if (closed || (i && cmd === 'M')) throw Error('Compound paths are unsupported');
    if (cmd === 'M' || cmd === 'L') points.push(v);
    else if (cmd === 'H') points.push([v[0], y]);
    else if (cmd === 'V') points.push([x, v[0]]);
    else if (cmd === 'Z' || cmd === 'z') closed = true;
    else if (cmd === 'C' || cmd === 'Q') {
      const p = points.at(-1)!;
      const [u, w] = v.slice(-2);
      const ratio = cmd === 'C' ? 1 : 2 / 3;
      points[points.length - 1] = [x, y, p[2] ?? 0, p[3] ?? 0, (v[0] - x) * ratio, (v[1] - y) * ratio];
      const offset = cmd === 'C' ? 2 : 0;
      points.push([u, w, (v[offset] - u) * ratio, (v[offset + 1] - w) * ratio, 0, 0]);
    } else throw Error('Unsupported SVG command');
  });
  if (closed && points.length > 3) {
    const last = points.at(-1)!,
      first = points[0];
    if (Math.hypot(last[0] - first[0], last[1] - first[1]) < 1e-7) {
      if (last.length === 6) points[0] = [first[0], first[1], last[2], last[3], first[4] ?? 0, first[5] ?? 0];
      points.pop();
    }
  }
  if (closed && points.length === 2 && points.some((p) => p.length === 6))
    points.splice(0, 2, ...bisect(points[0], points[1]));
  return createPath(points, closed);
}
function paint(value: string) {
  if (value === 'none') return undefined;
  if (
    !/^#[a-f0-9]{3}([a-f0-9]{3})?$|^[a-z]+$|^rgb\([\d.,% ]+\)$/i.test(value) ||
    !CSS.supports('color', value) ||
    ['transparent', 'inherit', 'initial', 'unset'].includes(value)
  )
    throw Error('Unsupported paint');
  const c = document.createElement('canvas').getContext('2d')!;
  c.fillStyle = value === 'currentColor' ? 'black' : value;
  if (!/^#[a-f\d]{6}$/i.test(c.fillStyle)) throw Error('Unsupported paint');
  return c.fillStyle;
}
const num = (el: XmlElement, k: string, fallback = 0) => {
  const value = el.attributes[k];
  const n = value === undefined ? fallback : Number(value.replace(/px$/, ''));
  if (!Number.isFinite(n) || Math.abs(n) > 1e6) throw Error('Invalid SVG dimension');
  return n;
};
// Resolve only SVG element names. XML attributes stay data, including prefixed metadata.
function svgName(el: XmlElement) {
  const colon = el.name.indexOf(':');
  const key = colon < 0 ? 'xmlns' : 'xmlns:' + el.name.slice(0, colon);
  let ancestor: XmlElement | null = el;
  while (ancestor && ancestor.attributes[key] === undefined)
    ancestor = ancestor.parent instanceof XmlElement ? ancestor.parent : null;
  const namespace = ancestor?.attributes[key] ?? '';
  if ((colon >= 0 || namespace) && namespace !== 'http://www.w3.org/2000/svg')
    throw Error('Unexpected SVG namespace');
  return el.name.slice(colon + 1);
}

// Read geometry without constructing browser DOM nodes or loading external resources.
export function importSVG(source: string, center: { x: number; y: number }) {
  if (source.length > 1_000_000 || /<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(source))
    throw Error('Unsupported SVG document');
  // The XML parser counts the root as depth 1. Limit nesting during parsing.
  const root = parseXml(source, { maxElementDepth: 33 }).root;
  if (!root || svgName(root) !== 'svg') throw Error('Expected SVG');
  const items: Shape[] = [];
  function visit(
    el: XmlElement,
    fill: string,
    stroke: string,
    weight: number,
    alpha: number,
    transform: string,
  ) {
    if (items.length >= 2000) throw Error('SVG too complex');
    const tag = svgName(el);
    if (['title', 'desc', 'metadata'].includes(tag)) return;
    const attrs = el.attributes;
    if (
      Object.entries(attrs).some(
        ([key, value]) => /^on|href$|style|class|clip-path|mask|filter/i.test(key) || /url\s*\(/i.test(value),
      )
    )
      throw Error('Unsupported SVG effects');
    fill = attrs.fill ?? fill;
    stroke = attrs.stroke ?? stroke;
    weight = num(el, 'stroke-width', weight);
    alpha *= num(el, 'opacity', 1);
    transform += ' ' + (attrs.transform ?? '');
    if (tag === 'g' || el === root) {
      for (const child of el.children)
        if (child instanceof XmlElement) visit(child, fill, stroke, weight, alpha, transform);
      return;
    }
    if (el.children.some((child) => child instanceof XmlElement)) throw Error('Unsupported nested SVG');
    const ink = paint(stroke),
      color = paint(fill);
    if (!ink && !color) return;
    const x = num(el, 'x'),
      y = num(el, 'y'),
      width = num(el, 'width'),
      height = num(el, 'height');
    const rx = num(el, 'rx', num(el, 'r')),
      ry = num(el, 'ry', num(el, 'r')),
      cx = num(el, 'cx'),
      cy = num(el, 'cy');
    let item: Shape;
    if (!transform.trim() && ['rect', 'ellipse', 'circle'].includes(tag)) {
      const rect = tag === 'rect';
      item = shape(rect ? 'rect' : 'ellipse', rect ? x : cx - rx, rect ? y : cy - ry, {
        width: rect ? width : rx * 2,
        height: rect ? height : ry * 2,
        fill: color ?? '#ffffff',
        outline: !color,
        stroke: ink,
        weight,
        radius: rect ? rx : undefined,
      });
    } else {
      let d = '';
      if (tag === 'path') d = attrs.d ?? '';
      else if (tag === 'polyline' || tag === 'polygon')
        d = 'M' + (attrs.points ?? '') + (tag === 'polygon' ? 'Z' : '');
      else if (tag === 'line') d = `M${num(el, 'x1')} ${num(el, 'y1')} L${num(el, 'x2')} ${num(el, 'y2')}`;
      else if (tag === 'rect') d = `M${x} ${y}h${width}v${height}h${-width}Z`;
      else if (tag === 'circle' || tag === 'ellipse')
        d = `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
      else throw Error('Unsupported SVG element');
      if (!color && tag === 'path') {
        const parsed = svgpath(d).abs().unshort().unarc();
        if (parsed.err || parsed.segments.length > 50000) throw Error('Invalid SVG path');
        const paths = parsed.toString().split(/(?=M)/);
        if (paths.length > 1) {
          if (items.length + paths.length > 2000) throw Error('SVG too complex');
          for (const part of paths) {
            items.push({ ...parsePathData(part, transform.trim()), weight, fill: ink!, opacity: alpha });
          }
          return;
        }
      }
      item = parsePathData(d, transform.trim());
      if (!ink && !item.closed && item.points!.length < 3) {
        if (item.points!.some((p) => p.length === 6)) item = parsePathData(d + ' Z', transform.trim());
        else return;
      }
      item = {
        ...item,
        closed: item.closed || (!ink && !!color),
        interior: color,
        fill: ink ?? color ?? '#000000',
        noStroke: !ink,
        weight,
      };
    }
    items.push({
      ...item,
      opacity: alpha,
      z: items.length,
      name: attrs.id?.slice(0, 160) || undefined,
    });
  }
  visit(root, 'black', 'none', 1, 1, '');
  if (!items.length) throw Error('No supported SVG shapes');
  validate({ version: 1, title: 'SVG', shapes: items });
  const b = canvasOverviewBounds(items),
    z = Date.now();
  return items.map((s, i) => ({
    ...s,
    x: s.x + center.x - b.x - b.width / 2,
    y: s.y + center.y - b.y - b.height / 2,
    z: z + i / 1000,
  }));
}
