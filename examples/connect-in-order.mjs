// npm run build && node examples/connect-in-order.mjs > sequence.foldot
import { Board, planSequence, shape } from '../dist/index.js';

const zh = process.argv.includes('--zh');
const steps = [
  ['draft', 'Draft', '草稿', '#ffdf88'],
  ['review', 'Review', '评审', '#ffc49e'],
  ['proof', 'Proof', '校样', '#dbd8fc'],
  ['publish', 'Publish', '发布', '#b5e7cc'],
  ['bind', 'Bind', '装订', '#f4c2db'],
  ['print', 'Print', '印刷', '#c4e6f9'],
];
const cards = steps.map(([id, en, cn, fill], i) =>
  shape('note', 96 + (i % 3) * 295, 88 + Math.floor(i / 3) * 257, {
    id,
    text: zh ? cn : en,
    ink: '#102339',
    fill,
    size: 25,
    bold: true,
    z: i + 1,
  }),
);
const board = new Board({
  version: 1,
  title: zh ? '从草稿到发布' : 'From draft to print',
  shapes: cards,
  grid: 'dots',
  paper: '#faf9f5',
});
const plan = planSequence(board, cards.map((s) => s.id), { order: 'snake' });
if (!plan.ok) throw Error(plan.reason);
if (process.argv.includes('--connected')) {
  const change = plan.apply();
  if (!change.ok) throw Error(change.reason);
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
