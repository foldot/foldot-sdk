// Run npm run build, then node examples/dispatch.mjs > dispatch.foldot
import { Board, shape, wire } from '../dist/index.js';
const ink = '#152936',
  teal = '#087d74',
  blue = '#5553cc',
  muted = '#667788';
const shapes = [
  shape('frame', 0, 0, {
    id: 'floor',
    text: 'Distribution   /   Automatic routing',
    width: 1120,
    height: 670,
    z: 0,
    radius: 14,
  }),
];
function add(id, kind, text, x, y, width, height, extra = {}) {
  const item = shape(kind, x, y, {
    id,
    text,
    width,
    height,
    parent: 'floor',
    z: shapes.length,
    ink,
    fill: '#f1f3f6',
    bold: true,
    align: 'center',
    size: 17,
    ...extra,
  });
  shapes.push(item);
  return item;
}
const tag = (id, s, x, y, width) =>
  add(id, 'text', s, x, y, width, 25, {
    size: 13,
    ink: muted,
    font: 'monospace',
    letterSpacing: 0.075,
    align: 'left',
  });
const rule = (id, y) => add(id, 'rect', '', 46, y, 1028, 1, { fill: '#dbe3eb', radius: 0 });
add('heading', 'text', 'Dispatch', 46, 21, 530, 68, { size: 46, align: 'left', letterSpacing: -0.06 });
tag('tag', '03   /   LOGISTICS', 880, 40, 208);
rule('top', 106);
tag('fast', '01    EXPRESS', 46, 123, 246);
tag('regular', '02    STANDARD', 46, 364, 246);
rule('middle', 344);
rule('bottom', 604);
add(
  'legend',
  'text',
  'Move a gray card to change the route. Select a link to toggle Auto.',
  46,
  612,
  1014,
  40,
  { size: 16, bold: false, ink: muted, align: 'left' },
);
const a = add('order', 'rect', 'Order', 46, 196, 146, 78, { fill: '#dcd8ff', radius: 18 });
const b = add('door', 'rect', 'Delivered', 928, 196, 146, 78, { fill: '#dcd8ff', radius: 18 });
const c = add('packing', 'rect', 'Packing', 46, 445, 146, 78, { fill: '#bdeedb', radius: 18 });
const d = add('shipment', 'rect', 'Shipped', 928, 445, 146, 78, { fill: '#bdeedb', radius: 18 });
add('dock', 'rect', 'Dock A', 340, 199, 142, 88, { radius: 15, ink: '#445669' });
add('stock', 'rect', 'Warehouse', 633, 171, 153, 99, { radius: 15, ink: '#445669' });
add('quality', 'rect', 'Inspection', 342, 429, 150, 110, { radius: 15, ink: '#445669', angle: -0.13 });
add('sorting', 'rect', 'Sorting', 629, 438, 158, 92, { radius: 15, ink: '#445669' });
function edge(id, s, t, routing, stroke, text, dash) {
  shapes.push({
    ...wire(s, t, routing),
    id,
    z: shapes.length,
    autoRoute: true,
    weight: 2.5,
    stroke,
    text,
    dash,
  });
}
edge('express', a, b, 'curve', blue, 'Same day');
edge('ground', c, d, 'elbow', teal, '2–3 days', 'dashed');
const board = new Board({ version: 1, title: 'Dispatch', shapes, grid: 'dots' });
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
