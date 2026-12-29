// npm run build && node examples/spacing.mjs > spacing.foldot
import { Board, shape, wire, linearSpacing } from '../dist/index.js';
const zh = process.argv.includes('--zh');
const t = (en, cn) => (zh ? cn : en);
const vertical = process.argv.includes('--vertical');
const cards = [
  ['draft', 'rect', t('Draft', '草稿')],
  ['review', 'rect', t('Review', '评审')],
  ['publish', 'ellipse', t('Publish', '发布')],
].map(([id, kind, text], i) =>
  shape(kind, vertical ? 244 : 124 + i * 228, vertical ? 184 + i * 228 : 234, {
    id,
    text,
    z: i + 1,
    width: 156,
    height: 156,
    fill: '#245EC7',
    ink: '#FFFFFF',
    bold: true,
    size: 24,
    radius: kind === 'rect' ? 8 : undefined,
  }),
);
const links = cards.slice(1).map((s, i) => ({
  ...wire(cards[i], s),
  id: 'link' + i,
  z: 10 + i,
  autoRoute: true,
  stroke: '#3657AC',
  weight: 2,
}));
const title = t('One gap, three steps', '一起调整三个步骤的间距');
const heading = shape('text', 124, 50, {
  id: 'title',
  width: vertical ? 420 : 736,
  height: 64,
  size: vertical ? 27 : 34,
  ink: '#102339',
  align: 'left',
  bold: true,
  z: 21,
  text: title,
});
const hint = shape('text', 124, 114, {
  id: 'hint',
  width: vertical ? 420 : 736,
  height: 62,
  size: 18,
  ink: '#354A62',
  align: 'left',
  z: 22,
  text: t(
    'Select Draft. Press Alt / Option + Shift + C, then drag the gap control.',
    '选中「草稿」，按 Alt / Option + Shift + C，再拖动间距控件。',
  ),
});
const board = new Board({
  version: 1,
  title,
  grid: 'dots',
  paper: '#FFFFFF',
  shapes: [...cards, ...links, heading, hint],
});
if (process.argv.includes('--compact')) {
  const run = linearSpacing(cards);
  if (!run) throw Error('Choose a row or column');
  board.edit(run.edits(36));
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
