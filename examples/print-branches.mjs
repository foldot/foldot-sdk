// npm run build && node examples/print-branches.mjs > print-branches.foldot
import { Board, planSequence, shape } from '../dist/index.js';
const zh = process.argv.includes('--zh');
const t = (en, cn) => (zh ? cn : en);
const cells = [
  ['choice', 'diamond', 56, 226, 232, 166, '#ffdc88', t('Print run?', '选择印期')],
  ['standard', 'rect', 467, 85, 230, 134, '#c1e6db', t('Standard print', '标准印刷')],
  ['rush', 'rect', 467, 399, 230, 134, '#f6cbb8', t('Rush print', '加急印刷')],
  ['delivery', 'ellipse', 866, 240, 228, 138, '#d6e1fe', t('Delivery', '交付')],
];
const cards = cells.map(([id, kind, x, y, width, height, fill, text], i) =>
  shape(kind, x, y, {
    id,
    width,
    height,
    fill,
    text,
    z: i + 1,
    ink: '#102339',
    bold: true,
    size: 23,
    ...(kind === 'rect' ? { radius: 16 } : {}),
  }),
);
const board = new Board({
  version: 1,
  title: t('The print desk', '印务台'),
  grid: 'plain',
  paper: '#FAF9F4',
  shapes: cards,
});
if (process.argv.includes('--connected')) {
  const plan = planSequence(
    board,
    cards.map((c) => c.id),
    {
      order: 'columns',
      pattern: 'split-join',
      labels: new Map([
        ['standard', t('This week', '本周')],
        ['rush', t('Today', '今天')],
      ]),
    },
  );
  if (!plan.ok) throw Error(plan.reason);
  const result = plan.apply();
  if (!result.ok) throw Error(result.reason);
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
