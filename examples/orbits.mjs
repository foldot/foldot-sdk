// npm run build && node examples/orbits.mjs > orbits.foldot
import { Board, shape, combineShapes, reviewDesignLayers } from '../dist/index.js';
const dark = '#172537',
  paper = '#fbf6eb',
  orange = '#ea5937',
  mint = '#0c716a',
  ochre = '#f3b54d';
const shapes = [];
function add(id, kind, x, y, width, height, fields = {}) {
  const row = shape(kind, x, y, {
    id,
    z: shapes.length + 1,
    width,
    height,
    fill: paper,
    ink: dark,
    align: 'left',
    ...fields,
  });
  shapes.push(row);
  return row;
}
const tag = { size: 15, font: 'monospace', bold: true, letterSpacing: 0.06 };
add('guide', 'text', 0, 0, 800, 48, { text: 'Orbits', size: 38, bold: true });
add('steps', 'text', 0, 60, 780, 36, {
  text: 'Select the poster and choose Properties → Review design layers.',
  size: 19,
});
add('poster', 'frame', 0, 144, 480, 660, {
  text: 'Poster',
  instanceOf: 'design',
  overrides: ['text'],
  layoutLink: {},
  radius: 12,
});
const local = { parent: 'poster' };
add('studio', 'text', 36, 32, 390, 40, { ...local, ...tag, text: 'STUDIO   /   03', ink: mint });
add('title', 'text', 34, 78, 420, 78, {
  ...local,
  size: 68,
  bold: true,
  letterSpacing: -0.06,
  text: 'ORBITS',
});
add('planet', 'ellipse', 64, 184, 292, 292, { ...local, name: 'Planet', fill: dark });
const hole = combineShapes(
  [
    shape('ellipse', 268, 382, { width: 176, height: 176, fill: mint }),
    shape('ellipse', 298, 412, { width: 116, height: 116 }),
  ],
  'difference',
);
shapes.push({ ...hole, ...local, id: 'ring', name: 'Orbit', z: shapes.length + 1 });
add('date', 'text', 36, 575, 408, 50, { ...local, ...tag, text: '14 NOV     /     18:30     /     HALL B' });
add('guide-2', 'text', 550, 180, 368, 38, { text: 'Review the poster', size: 26, bold: true });
for (const [i, [heading, line]] of [
  ['01   /   Corner', 'The amber disc fits just outside the planet.'],
  ['02   /   Cutout', 'A second disc fits inside the hollow ring.'],
  ['03   /   Contact', 'The coral disc crosses the planet. Choose Find space to move it.'],
].entries()) {
  add('label-' + i, 'text', 552, 268 + i * 152, 400, 28, { ...tag, text: heading, ink: mint });
  add('caption-' + i, 'text', 552, 302 + i * 152, 356, 80, { size: 19, text: line });
}
const page = 'original';
add('design', 'frame', 0, 0, 480, 660, { text: 'Orbits artwork', page, radius: 12 });
const design = { page, parent: 'design' };
add('corner', 'ellipse', 66, 186, 42, 42, { ...design, fill: ochre, name: 'Corner disc' });
add('center', 'ellipse', 326, 440, 60, 60, { ...design, fill: ochre, name: 'Center disc' });
add('crossing', 'ellipse', 282, 192, 94, 94, { ...design, fill: orange, name: 'Coral disc' });
const board = new Board({
  version: 1,
  title: 'Orbits',
  shapes,
  pages: [
    { id: 'first', name: 'Poster' },
    { id: page, name: 'Artwork' },
  ],
});
const plan = reviewDesignLayers(board, ['poster']);
if (plan.selected.length !== 2 || plan.changes.length !== 3 || !plan.suggest(plan.changes[2].id))
  throw Error('Expected two clear shapes and one available placement');
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
