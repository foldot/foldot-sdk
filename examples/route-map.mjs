// Run npm run build, then node examples/route-map.mjs > route-map.foldot
import { Board, shape, wire } from '../dist/index.js';
const ink = '#1c2537',
  teal = '#08766b',
  purple = '#6757ce',
  line = '#e0e6ea';
const shapes = [
  shape('frame', 0, 0, {
    id: 'handoff',
    text: 'Press room   /   Production routes',
    width: 1080,
    height: 638,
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
    parent: 'handoff',
    z: shapes.length,
    ink,
    fill: '#fff4d8',
    bold: true,
    align: 'center',
    size: 17,
    ...extra,
  });
  shapes.push(item);
  return item;
}
const tag = (id, s, x, y, width) =>
  add(id, 'text', s, x, y, width, 30, {
    size: 13,
    ink: '#617285',
    font: 'monospace',
    letterSpacing: 0.075,
    align: 'left',
  });
const rule = (id, y) => add(id, 'rect', '', 48, y, 984, 1, { fill: line, radius: 0 });
add('heading', 'text', 'Release routes', 48, 28, 600, 72, { size: 45, align: 'left', letterSpacing: -0.06 });
tag('tag', '02   /   PRODUCTION', 842, 51, 195);
rule('top', 112);
tag('fast', '01    DIGITAL', 48, 123, 246);
tag('proof', '02    PRINT', 48, 358, 246);
rule('middle', 345);
rule('bottom', 580);
add('legend', 'text', 'Select a link, drag a blue point or move a label along the path.', 48, 589, 963, 33, {
  size: 15,
  bold: false,
  ink: '#576579',
  align: 'left',
});
const a = add('design', 'rect', 'Design', 48, 209, 148, 74, { fill: '#d9d4ff', radius: 18 });
const b = add('publish', 'rect', 'Publish', 884, 209, 148, 74, { fill: '#d9d4ff', radius: 18 });
const c = add('submit', 'rect', 'Submit', 48, 428, 148, 74, { fill: '#bfecdf', radius: 18 });
const d = add('send', 'rect', 'Dispatch', 884, 428, 148, 74, { fill: '#bfecdf', radius: 18 });
add('rights', 'rect', 'Rights check', 319, 213, 160, 103, {
  fill: '#f0f3f6',
  ink: '#536579',
  radius: 12,
  size: 16,
});
add('hold', 'rect', 'Embargo', 605, 158, 150, 106, { fill: '#f0f3f6', ink: '#536579', radius: 12, size: 16 });
add('ink', 'rect', 'Ink test', 325, 430, 155, 105, { fill: '#f0f3f6', ink: '#536579', radius: 12, size: 16 });
add('sample', 'rect', 'Paper stock', 610, 397, 136, 88, {
  fill: '#f0f3f6',
  ink: '#536579',
  radius: 12,
  size: 16,
});
const edge = (id, s, t, routing, stroke, text, waypoints, labelPercent, dash) => {
  shapes.push({
    ...wire(s, t, routing),
    id,
    z: shapes.length,
    weight: 2.5,
    stroke,
    text,
    waypoints,
    labelPercent,
    dash,
  });
};
edge(
  'online',
  a,
  b,
  'curve',
  purple,
  'Web edition',
  [
    [-200, -65],
    [-75, -62],
    [75, 62],
    [207, 62],
  ],
  31,
);
edge(
  'print',
  c,
  d,
  'elbow',
  teal,
  'Printed copies',
  [
    [-180, -59],
    [8, -59],
    [8, 72],
    [205, 72],
  ],
  74,
  'dashed',
);
const board = new Board({ version: 1, title: 'Release routes', shapes, grid: 'dots' });
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
