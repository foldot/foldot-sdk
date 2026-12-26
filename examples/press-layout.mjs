// npm run build && node examples/press-layout.mjs > press-layout.foldot
import { Board, shape, wire, comment, commentLocation, planFlowLayout } from '../dist/index.js';
const zh = process.argv.includes('--zh');
const t = (en, cn) => (zh ? cn : en);
const ink = '#152C39',
  cream = '#FAF9F4',
  green = '#155446',
  orange = '#B3401F',
  blue = '#1B4978',
  muted = '#465F65';
const shapes = [];
function add(kind, id, x, y, width, height, fill, properties = {}) {
  const item = shape(kind, x, y, { id, width, height, fill, ink, z: shapes.length + 1, ...properties });
  shapes.push(item);
  return item;
}
function type(id, x, y, width, height, text, size, bold = false, color = ink, align = 'left') {
  add('text', id, x, y, width, height, cream, { text, size, ink: color, bold, align });
}
add('rect', 'mark', 50, 46, 16, 24, green, { locked: true });
add('rect', 'spine', 70, 46, 8, 24, orange, { locked: true });
type('edition', 90, 38, 450, 40, t('FOLIO   /   THE PRINT ROOM', '折页编辑部　/　印制间'), 18, true);
type(
  'series',
  720,
  38,
  600,
  40,
  t('WEEKLY EDITION     /     05', '每周一刊　　/　　05'),
  18,
  true,
  green,
  'right',
);
add('rect', 'divider', 50, 92, 1270, 2, '#C6D3C9', { locked: true });
type('title', 48, 119, 1272, 72, t('A clearer route to print', '把印刷流程理清楚'), 47, true);
type(
  'body',
  50,
  202,
  1270,
  52,
  t(
    'Select Draft and press Alt / Option + Shift + A. Preview the layout before applying it.',
    '选中「草稿」，按 Alt / Option + Shift + A。先看预览，确认后再整理布局。',
  ),
  22,
  false,
  green,
);
const draft = add('note', 'draft', 60, 360, 144, 122, '#FFDB84', {
  text: t('Draft', '草稿'),
  size: 25,
  bold: true,
});
const sort = add('diamond', 'route', 320, 580, 164, 132, blue, {
  text: t('Format?', '发布形式'),
  ink: '#FFFFFF',
  size: zh ? 22 : 16,
  bold: true,
  fitText: true,
});
const regular = add('rect', 'print', 610, 310, 172, 102, '#FFD4BC', {
  text: t('Print', '纸质版'),
  size: 22,
  bold: true,
  radius: 14,
});
const rush = add('rect', 'web', 727, 682, 156, 98, '#CFDCF8', {
  text: t('Digital', '电子版'),
  size: 22,
  bold: true,
  radius: 14,
});
const dispatch = add('rect', 'review', 955, 472, 156, 112, green, {
  text: t('Review', '校对'),
  ink: '#ffffff',
  size: 25,
  bold: true,
  radius: 12,
});
const done = add('ellipse', 'publish', 1180, 319, 150, 106, '#BFE4D7', {
  text: t('Publish', '发布'),
  size: 22,
  bold: true,
  fitText: true,
});
for (const [id, from, to, text] of [
  ['submit', draft, sort, t('Prepare', '准备')],
  ['standard', sort, regular, t('Paper', '印刷')],
  ['digital', sort, rush, t('Web', '线上')],
  ['proof', regular, dispatch, ''],
  ['read', rush, dispatch, ''],
  ['send', dispatch, done, ''],
]) {
  shapes.push({
    ...wire(from, to, 'curve'),
    id,
    z: shapes.length + 1,
    stroke: green,
    routing: 'curve',
    weight: 3,
    autoRoute: true,
    text,
  });
}
shapes.push({
  ...comment(0, 0, t('Check the page numbers.', '请复核页码。')),
  ...commentLocation({ x: regular.x + 150, y: regular.y + 15 }, regular),
  id: 'pin',
  z: shapes.length + 1,
});
const board = new Board({
  version: 1,
  title: t('Folio · Print room', '折页编辑部 · 印制间'),
  grid: 'plain',
  paper: cream,
  shapes,
});
if (process.argv.includes('--arranged')) {
  const plan = planFlowLayout(board, ['draft', 'route', 'print', 'web', 'review', 'publish']);
  if (!plan.ok || !plan.apply().ok) throw Error('Could not arrange');
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
