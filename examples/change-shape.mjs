// Run npm run build, then node examples/change-shape.mjs > review.foldot
import { Board, changeShapes, shape, wire } from '../dist/index.js';
const zh = process.argv.includes('--zh');
const label = (en, cn) => (zh ? cn : en);
const caption = (id, z, y, size, text) =>
  shape('text', 140, y, {
    id,
    z,
    width: 800,
    height: 58,
    size,
    align: 'left',
    bold: id === 'title',
    ink: id === 'title' ? '#102339' : '#526477',
    text,
  });
const start = caption('title', 1, 60, 32, label('Does this step need a decision?', '这一步需要决策吗？'));
const guide = caption(
  'guide',
  2,
  118,
  17,
  label(
    'Select Review and open Change shape. Preview Diamond. Press Enter to apply or Esc to cancel.',
    '选中「评审」，打开 Change shape，预览菱形。按 Enter 确认，或按 Esc 取消。',
  ),
);
const keys = caption(
  'keys',
  3,
  530,
  16,
  label(
    'Alt / Option + Shift + S    Change shape        D    Diamond        O    Ellipse        R    Rectangle',
    '快捷键　⌥ / Alt + Shift + S　换形　　 D　菱形　　 O　圆形　　 R　矩形',
  ),
);
const step = (id, z, x, text) =>
  shape(id === 'release' ? 'ellipse' : 'rect', x, 254, {
    id,
    z,
    width: 160,
    height: 160,
    fill: id === 'review' ? '#007668' : '#2663ca',
    radius: 8,
    size: 23,
    bold: true,
    ink: '#ffffff',
    text,
  });
const a = step('draft', 4, 140, label('Draft', '草稿'));
const b = step('review', 5, 380, label('Review', '评审'));
const c = step('release', 6, 620, label('Release', '发布'));
const arc = (id, z, from, to) => ({
  ...wire(from, to, 'curve'),
  id,
  z,
  autoRoute: true,
  fromPort: 'right',
  toPort: 'left',
  weight: 2,
  stroke: '#42586d',
});
const board = new Board({
  version: 1,
  title: label('Review flow · Change shape', '审稿流程 · 原地换形'),
  grid: 'dots',
  paper: '#ffffff',
  shapes: [start, guide, keys, a, b, c, arc('input', 7, a, b), arc('output', 8, b, c)],
});
if (process.argv.includes('--decision')) {
  const result = changeShapes(board, ['review'], 'diamond');
  if (!result.ok) throw Error(result.reason);
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
