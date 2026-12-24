// npm run build && node examples/reorder.mjs > reorder.foldot
import { Board, shape, wire, linearOrder, comment, commentLocation } from '../dist/index.js';
const zh = process.argv.includes('--zh'),
  vertical = process.argv.includes('--vertical');
const t = (en, cn) => (zh ? cn : en);
const ink = '#152C39',
  green = '#115346',
  cream = '#FAF9F4';
const title = t('Make a small edition', '把小刊物送去印刷');
const items = [];
function add(kind, id, x, y, width, height, props) {
  const s = shape(kind, x, y, { id, width, height, z: items.length + 1, ink, fill: cream, ...props });
  items.push(s);
  return s;
}
const w = vertical ? 512 : 1120;
add('rect', 'mark', 64, 46, 16, 24, { fill: green, locked: true });
add('rect', 'spine', 84, 46, 8, 24, { fill: '#B3401F', locked: true });
add('text', 'edition', 105, 36, w - 50, 44, {
  text: t('FOLIO   /   THE PRINT ROOM     06', '折页编辑部　/　印制间　　06'),
  size: 18,
  bold: true,
  align: 'left',
});
add('text', 'title', 62, 103, w, 67, { text: title, size: vertical ? 34 : 43, bold: true, align: 'left' });
add('text', 'hint', 64, 185, w, vertical ? 90 : 60, {
  text: t(
    'Select Draft. Press Alt / Option + Shift + C, then move Print after Review.',
    '选中「草稿」，按 Alt / Option + Shift + C，再把「印刷」移到「复核」之后。',
  ),
  ink: green,
  size: 22,
  align: 'left',
});
const ids = ['draft', 'print', 'review', 'send'];
const layers = ids.map((id, i) =>
  add(
    i === 0 ? 'note' : i === 3 ? 'ellipse' : 'rect',
    id,
    vertical ? 220 : [64, 308, 607, 932][i],
    vertical ? [318, 533, 749, 1000][i] : 342,
    [168, 207, 211, 182][i],
    vertical ? 126 : 138,
    {
      text: [t('Draft', '草稿'), t('Print', '印刷'), t('Review', '复核'), t('Send', '寄出')][i],
      fill: ['#FFDB84', '#FFD4BC', '#CFDCF8', green][i],
      size: 25,
      bold: true,
      ink: i === 3 ? '#FFFFFF' : ink,
      ...(i === 1 || i === 2 ? { radius: 14 } : {}),
    },
  ),
);
const [draft, print, review, send] = layers;
for (const [id, a, b] of [
  ['submit', draft, review],
  ['check', review, print],
  ['ship', print, send],
]) {
  items.push({ ...wire(a, b, 'curve'), id, z: items.length + 1, weight: 3, stroke: green, autoRoute: true });
}
items.push({
  ...comment(0, 0, t('Check the ink before printing.', '印刷前请确认墨色。')),
  ...commentLocation({ x: print.x + print.width - 14, y: print.y + 14 }, print),
  id: 'pin',
  z: items.length + 1,
});
const board = new Board({ version: 1, title, grid: 'plain', paper: cream, shapes: items });
if (process.argv.includes('--ordered')) {
  const run = linearOrder(layers);
  if (!run) throw Error('Choose a row or column');
  board.edit(run.move('print', 2));
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
