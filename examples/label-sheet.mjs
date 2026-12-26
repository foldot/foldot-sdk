// npm run build && node examples/label-sheet.mjs --sheet > sheet.foldot
import { Board, shape, planCopies } from '../dist/index.js';
const zh = process.argv.includes('--zh');
const t = (en, cn) => (zh ? cn : en);
const navy = '#152F41',
  paper = '#FFF2D9',
  red = '#EF5A40',
  gold = '#FFBE43';
const layers = [];
function add(id, kind, x, y, width, height, fill, props = {}) {
  layers.push(
    shape(kind, x, y, {
      id,
      width,
      height,
      z: layers.length + 1,
      group: 'sticker',
      fill,
      stroke: fill,
      ...props,
    }),
  );
}
function label(id, x, y, width, height, text, ink, size) {
  add(id, 'text', x, y, width, height, navy, { text, ink, size, bold: true, align: 'left' });
}
add('label', 'rect', 0, 0, 344, 176, navy, { radius: 20 });
add('sun', 'ellipse', 22, 23, 116, 116, gold);
add('ridge', 'triangle', 8, 60, 110, 85, red);
add('peak', 'triangle', 63, 82, 87, 63, paper);
add('bar', 'rect', 19, 145, 125, 5, navy);
label('edition', 161, 27, 175, 26, t('FIELD NOTES', '山野笔记'), gold, 16);
label('name', 160, 53, 180, 56, t('Alpine', '高山系列'), paper, zh ? 32 : 44);
label('issue', 163, 118, 171, 28, t('VOL. 01    /    2026', '第 01 期    /    2026'), paper, 15);
const board = new Board({
  version: 1,
  title: t('Alpine labels', '高山系列贴纸'),
  grid: 'plain',
  paper: '#F6F4EA',
  shapes: layers,
});
if (process.argv.includes('--sheet')) {
  const plan = planCopies(
    board,
    layers.map((s) => s.id),
    { mode: 'grid', count: 5, columns: 3, columnGap: 24, rowGap: 24 },
  );
  if (!plan.ok) throw Error(plan.reason);
  const done = plan.apply();
  if (!done.ok) throw Error(done.reason);
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
