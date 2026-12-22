// Run npm run build, then node examples/review-loop.mjs > review-loop.foldot
import { Board, shape, wire } from '../dist/index.js';
const ink = '#152936',
  teal = '#087d74',
  blue = '#5553cc',
  muted = '#667788';
const shapes = [
  shape('frame', 0, 0, {
    id: 'work',
    text: 'Studio    /    Feedback',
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
    parent: 'work',
    z: shapes.length,
    ink,
    fill: '#f1f3f6',
    bold: true,
    align: 'center',
    size: 18,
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
add('heading', 'text', 'Review loop', 46, 21, 530, 68, { size: 46, align: 'left', letterSpacing: -0.06 });
tag('tag', '04   /   PRODUCTION', 871, 40, 208);
rule('top', 106);
tag('fast', '01    EDITORIAL', 46, 123, 246);
tag('regular', '02    ART DESK', 46, 375, 246);
rule('bottom', 598);
add('legend', 'text', 'Select a card. Drag from a blue dot to the edge of another card.', 46, 612, 1014, 40, {
  size: 16,
  bold: false,
  ink: muted,
  align: 'left',
});
const a = add('brief', 'rect', 'Brief', 64, 216, 169, 86, { fill: '#e5e9f9', radius: 18 });
const b = add('layout', 'rect', 'Layout', 385, 216, 169, 86, { fill: '#dbd6ff', radius: 18 });
const c = add('approval', 'diamond', 'Ready?', 699, 182, 196, 154, { fill: '#ffde91' });
const d = add('publish', 'rect', 'Publish', 929, 449, 147, 84, { fill: '#bdeedb', radius: 42 });
const e = add('rework', 'rect', 'Revise', 381, 440, 177, 93, { fill: '#dbd6ff', angle: -0.13, radius: 18 });
function edge(id, s, t, fromPort, toPort, text, stroke, dash) {
  shapes.push({
    ...wire(s, t),
    id,
    z: shapes.length,
    autoRoute: true,
    fromPort,
    toPort,
    weight: 2.5,
    stroke,
    text,
    dash,
  });
}
edge('start', a, b, 'right', 'left', 'Draft', blue);
edge('check', b, c, 'right', 'left', 'Review', blue);
edge('yes', c, d, 'right', 'top', 'Yes', teal);
edge('no', c, e, 'bottom', 'right', 'No', blue);
edge('retry', e, b, 'top', 'bottom', 'Retry', blue, 'dashed');
const board = new Board({ version: 1, title: 'Review loop', shapes, grid: 'dots' });
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
