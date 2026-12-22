// Run npm run build, then node examples/print-desk.mjs > print-desk.foldot
import { Board, shape, wire } from '../dist/index.js';
const ink = '#1c2537',
  mint = '#bdeedb',
  lilac = '#d9d4ff',
  gold = '#ffdc8a',
  sky = '#d4e6ff';
const shapes = [
  shape('frame', 0, 0, {
    id: 'proofs',
    text: 'Proofing workflow',
    width: 1080,
    height: 620,
    z: 0,
    radius: 12,
  }),
];
function add(id, kind, text, x, y, width, height, fill, options = {}) {
  const item = shape(kind, x, y, {
    id,
    parent: 'proofs',
    text,
    width,
    height,
    ink,
    fill,
    z: shapes.length,
    align: 'center',
    size: 19,
    bold: true,
    ...options,
  });
  shapes.push(item);
  return item;
}
function link(id, a, b, text = '', bend) {
  shapes.push({ ...wire(a, b), id, text, bend, z: shapes.length });
}
add('title', 'text', 'Print desk', 48, 32, 390, 72, '#ffffff', {
  size: 48,
  letterSpacing: -0.055,
  align: 'left',
});
add('tag', 'text', '01   /   PRODUCTION', 656, 51, 255, 36, '#ffffff', {
  align: 'right',
  font: 'monospace',
  size: 14,
  letterSpacing: 0.08,
});
for (const [i, color] of ['#47c6d6', '#fa719f', '#ffda50', ink].entries()) {
  add('disc' + i, 'ellipse', '', 936 + 24 * i, 56, 24, 24, color);
}
add('rule', 'rect', '', 48, 119, 984, 2, ink);
const brief = add('brief', 'rect', 'Brief', 62, 214, 178, 94, sky, { radius: 22, angle: -0.13 });
const design = add('design', 'rect', 'Design', 62, 439, 178, 94, sky, { radius: 22 });
const review = add('review', 'rect', 'Review', 451, 439, 178, 94, lilac, { radius: 22 });
const proof = add('proof', 'diamond', 'Proof', 431, 176, 218, 170, gold);
const press = add('press', 'ellipse', 'Press', 804, 196, 214, 130, mint, { angle: 0.19 });
const pack = add('pack', 'rect', 'Dispatch', 822, 439, 178, 94, mint, { radius: 46 });
link('start', brief, design);
link('submit', design, review, 'Submit');
link('revise', review, design, 'Revise');
link('check', review, proof);
link('approve', proof, press, 'Approved', -44);
link('print', press, pack);
const board = new Board({ version: 1, title: 'Print desk', shapes, grid: 'dots' });
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
