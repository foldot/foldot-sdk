// Run npm run build, then node examples/seed-swap.mjs > seed-swap.pinraft
import { Board, recolorSelection, selectionColors, shape } from '../dist/index.js';

const ink = '#163d2f',
  paper = '#fff6db',
  leaf = '#237752',
  flower = '#eb5732',
  center = '#ffcb36';
const shapes = [];
function poster(id, x, label) {
  function add(kind, x, y, width, height, options) {
    const z = shapes.length;
    shapes.push(shape(kind, x, y, { id: 'seed-' + z, z, width, height, ink, parent: id, ...options }));
  }
  add('frame', x, 0, 440, 596, { id, parent: undefined, text: label, fill: paper, radius: 4 });
  const rect = (x, y, w, h, fill, extra = {}) => add('rect', x, y, w, h, { fill, radius: 0, ...extra });
  const line = (y) => rect(26, y, 388, 2, ink);
  const title = (x, y, w, h, text, size, extra = {}) =>
    add('text', x, y, w, h, { text, size, align: 'left', bold: true, ...extra });
  const tag = (x, y, w, text, extra = {}) =>
    title(x, y, w, 21, text, 13, { font: 'monospace', letterSpacing: 0.065, ...extra });
  function oval(cx, cy, w, h, fill, angle = 0) {
    add('ellipse', cx - w / 2, cy - h / 2, w, h, { fill, angle });
  }
  function bloom(x, y, scale, petals, color) {
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * 2 * Math.PI;
      oval(x + Math.sin(a) * 58 * scale, y - Math.cos(a) * 58 * scale, 48 * scale, 102 * scale, color, a);
    }
    oval(x, y, 86 * scale, 86 * scale, ink);
    oval(x, y, 69 * scale, 69 * scale, center);
    for (const [u, v] of [
      [0, 0],
      [0, -19],
      [0, 19],
      [16, -9],
      [16, 9],
      [-16, 9],
      [-16, -9],
    ]) {
      oval(x + u * scale, y + v * scale, 7 * scale, 7 * scale, ink);
    }
  }
  tag(26, 22, 275, 'NEIGHBORHOOD GARDEN');
  tag(296, 22, 118, 'VOL.  04', { align: 'right' });
  line(53);
  title(22, 56, 399, 103, 'Seed Swap', 72, { font: 'Georgia', letterSpacing: -0.06 });
  tag(28, 162, 384, 'BRING A PACKET    /    TAKE A PACKET');
  rect(26, 201, 388, 272, center, { radius: 3 });
  rect(153, 315, 12, 158, ink);
  oval(106, 424, 128, 56, leaf, 0.63);
  oval(212, 427, 127, 53, ink, -0.62);
  rect(320, 371, 9, 102, ink);
  oval(363, 436, 93, 42, leaf, -0.7);
  bloom(159, 315, 0.96, 10, flower);
  bloom(324, 349, 0.65, 8, paper);
  for (const [x, y, a] of [
    [292, 237, 0.5],
    [328, 254, -0.62],
    [362, 236, 0.63],
    [59, 364, -0.42],
  ])
    oval(x, y, 9, 21, ink, a);
  title(26, 486, 248, 52, 'June 14', 41, { font: 'Georgia', letterSpacing: -0.04 });
  title(251, 498, 162, 34, '10 AM – 2 PM', 18, { align: 'right' });
  line(544);
  tag(26, 556, 260, 'EAST GARDEN   /   GATE 2');
  tag(274, 556, 140, 'FREE ENTRY', { align: 'right' });
}
poster('day', 0, '01    Day garden');
poster('dusk', 510, '02    Dusk garden');
const board = new Board({ version: 1, title: 'Seed swap · Poster study', shapes });
const palette = selectionColors(board.get(), ['dusk']);
if (palette.colors.length !== 5) throw Error('Unexpected base palette');
recolorSelection(board, ['dusk'], {
  [ink]: '#f9edda',
  [paper]: '#222047',
  [leaf]: '#8ec6a8',
  [flower]: '#fb91ae',
  [center]: '#5550b8',
});
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
