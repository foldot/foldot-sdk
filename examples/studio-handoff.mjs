// Run npm run build, then node examples/studio-handoff.mjs > studio-handoff.foldot
import { Board, shape, wire, planFlowPrototype } from '../dist/index.js';
const zh = process.argv.includes('--zh');
const label = (en, cn) => (zh ? cn : en);
const ink = '#152924',
  muted = '#465950',
  green = '#006552',
  lime = '#DBF59E',
  white = '#FFFFFF';
const shapes = [];
function add(kind, id, x, y, width, height, fill, props = {}) {
  const obj = shape(kind, x, y, {
    id,
    z: shapes.length + 1,
    width,
    height,
    fill,
    ink,
    text: '',
    size: 18,
    ...props,
  });
  shapes.push(obj);
  return obj;
}
const text = (id, caption, x, y, width, height, size, bold = false, color = ink, align = 'left') =>
  add('text', id, x, y, width, height, white, {
    parent: 'studio',
    ink: color,
    text: caption,
    size,
    bold,
    align,
  });
add('frame', 'studio', 750, 530, 1120, 684, '#FBFAF4', {
  text: label('Editorial studio', '编辑工作室'),
  radius: 18,
});
add('ellipse', 'logo', 54, 49, 20, 20, green, { parent: 'studio' });
add('ellipse', 'accent', 78, 61, 8, 8, '#fb8759', { parent: 'studio' });
text('caption', label('FOLIO    /    STUDIO', '折页编辑部　/　FOLIO'), 100, 40, 520, 39, 19, true);
text('index', label('PUBLISHING    /    05', '出版流程　/　05'), 704, 40, 360, 39, 17, true, muted, 'right');
add('rect', 'rule', 54, 96, 1012, 1, '#CED5C8', { parent: 'studio' });
text('title', label('A handoff across two teams', '从编辑部到印刷厂'), 54, 116, 993, 75, 46, true);
text(
  'intro',
  label(
    'Pick Submit proof and press Alt / Option + Shift + P. Follow the links into the print room.',
    '选中「提交校样」，按 ⌥ / Alt + Shift + P，预览跨画框的印前流程。',
  ),
  56,
  200,
  1010,
  44,
  21,
  false,
  muted,
);
add('frame', 'desk', 54, 276, 558, 286, '#EBEDE4', {
  text: label('Editorial', '编辑组'),
  parent: 'studio',
  radius: 16,
  layout: 'horizontal',
  padding: 36,
  gap: 80,
  crossAlign: 'center',
});
const draft = add('note', 'draft', 500, 900, 190, 154, '#FFE6A5', {
  parent: 'desk',
  text: label('Submit proof', '提交校样'),
  size: 25,
  bold: true,
});
const review = add('diamond', 'review', 0, 0, 216, 190, green, {
  parent: 'desk',
  text: label('Ready?', '确认付印？'),
  size: 25,
  bold: true,
  fitText: true,
  ink: white,
});
add('frame', 'press', 750, 276, 316, 286, '#E6EDE7', {
  parent: 'studio',
  text: label('Print room', '印刷组'),
  radius: 16,
  layout: 'vertical',
  padding: 32,
  gap: 34,
  crossAlign: 'center',
});
const print = add('ellipse', 'print', 0, 0, 214, 94, lime, {
  parent: 'press',
  text: label('Print issue', '印刷装订'),
  size: 23,
  bold: true,
  fitText: true,
});
const revise = add('rect', 'revise', 0, 0, 214, 94, '#F9CDAD', {
  parent: 'press',
  text: label('Adjust colors', '调整色彩'),
  size: 23,
  radius: 12,
  bold: true,
  fitText: true,
});
for (const [id, from, to, caption, fromPort, toPort] of [
  ['submit', draft, review, label('Review', '送审'), 'right', 'left'],
  ['approve', review, print, label('Approve', '通过'), 'right', 'left'],
  ['return', review, revise, label('Revise', '退回调整'), 'right', 'left'],
])
  shapes.push({
    ...wire(from, to, 'curve'),
    id,
    z: shapes.length + 1,
    autoRoute: true,
    fromPort,
    toPort,
    text: caption,
    weight: 3,
    stroke: green,
  });
add('rect', 'line', 54, 592, 1012, 1, '#CED5C8', { parent: 'studio' });
text(
  'keys',
  label('Working copy   /   internal notes', '工作底稿　/　内部备注'),
  54,
  611,
  510,
  42,
  18,
  true,
  muted,
);
text(
  'footer',
  label('SPRING ISSUE    /    08', '春季刊　·　印前审核'),
  628,
  611,
  436,
  42,
  17,
  true,
  muted,
  'right',
);
const board = new Board({
  version: 1,
  title: label('Folio · Studio handoff', '折页编辑部 · 跨画框交接'),
  paper: '#E7EBE8',
  grid: 'plain',
  shapes,
});
if (process.argv.includes('--screens')) planFlowPrototype(board, 'draft').apply();
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
