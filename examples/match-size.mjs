// npm run build && node examples/match-size.mjs --matched > print.foldot
import { Board, shape, wire, planMatchSize } from '../dist/index.js';
const t = (en, zh) => (process.argv.includes('--zh') ? zh : en);
const steps = [
  ['draft', 60, 216, 124, t('Draft', '初稿'), '#DFE8FE', '#193664'],
  ['proof', 392, 296, 182, t('Proof', '校样'), '#FFDE97', '#623B0D'],
  ['press', 804, 196, 144, t('Print', '印刷'), '#A8E6D2', '#16433A'],
].map(([id, x, width, height, text, fill, ink], i) =>
  shape('rect', x, 248 - height / 2, {
    id,
    width,
    height,
    text,
    fill,
    stroke: fill,
    ink,
    z: i + 1,
    size: 24,
    bold: true,
    radius: 16,
  }),
);
const links = steps.slice(1).map((target, i) => ({
  ...wire(steps[i], target),
  id: i ? 'accept' : 'review',
  fromPort: 'right',
  toPort: 'left',
  text: i ? t('Approve', '确认') : t('Check', '检查'),
  weight: 3,
  stroke: '#436487',
  z: i + 4,
}));
const board = new Board({
  version: 1,
  title: t('Print run', '印刷排期'),
  grid: 'dots',
  paper: '#F9FAF8',
  shapes: [...steps, ...links],
});
if (process.argv.includes('--matched')) {
  const plan = planMatchSize(
    board,
    steps.map((s) => s.id),
    { reference: { keyId: 'proof' }, keepGaps: true },
  );
  if (!plan.ok) throw Error(plan.reason);
  const result = plan.apply();
  if (!result.ok) throw Error(result.reason);
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
