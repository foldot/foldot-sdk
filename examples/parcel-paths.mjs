// npm run build && node examples/parcel-paths.mjs > parcel-paths.foldot
import { Board, shape, wire, connectedSelection } from '../dist/index.js';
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
type('edition', 90, 38, 450, 40, t('FOLIO   /   WAYFINDING', '折页编辑部　/　路径'), 18, true);
type(
  'series',
  720,
  38,
  600,
  40,
  t('FIELD GUIDE     04    —    04', '自然观察手册　　04　—　04'),
  18,
  true,
  green,
  'right',
);
add('rect', 'divider', 50, 92, 1270, 2, '#C6D3C9', { locked: true });
type('title', 48, 119, 1272, 72, t('Which routes reach the reader?', '这本书怎样送到读者手里？'), 47, true);
type(
  'body',
  50,
  202,
  1270,
  52,
  t(
    'Select Dispatch, press Alt / Option + Shift + R, then try Upstream and Downstream.',
    '选中「发货」，按 Alt / Option + Shift + R。试试上游、下游和最短路径。',
  ),
  22,
  false,
  green,
);
const draft = add('note', 'order', 52, 425, 158, 132, '#FFDB84', {
  text: t('Order', '下单'),
  size: 25,
  bold: true,
});
const sort = add('diamond', 'route', 320, 410, 178, 162, blue, {
  text: t('Delivery?', '寄送方式'),
  ink: '#FFFFFF',
  size: 22,
  bold: true,
  fitText: true,
});
const regular = add('rect', 'post', 625, 300, 174, 106, '#FFD4BC', {
  text: t('By post', '普通邮寄'),
  size: 22,
  bold: true,
  radius: 14,
});
const rush = add('rect', 'rush', 625, 576, 174, 106, '#CFDCF8', {
  text: t('Courier', '加急快递'),
  size: 22,
  bold: true,
  radius: 14,
});
const dispatch = add('rect', 'dispatch', 914, 430, 168, 122, green, {
  text: t('Dispatch', '发货'),
  ink: '#ffffff',
  size: 25,
  bold: true,
  radius: 12,
});
const done = add('ellipse', 'reader', 1182, 438, 150, 106, '#BFE4D7', {
  text: t('Reader', '读者签收'),
  size: 22,
  bold: true,
  fitText: true,
});
const proof = add('rect', 'invoice', 922, 714, 152, 90, '#F0E5F8', {
  text: t('Invoice', '开票'),
  size: 20,
  bold: true,
  radius: 12,
});
for (const [id, from, to, text] of [
  ['pack', draft, sort, t('Pack', '打包')],
  ['standard', sort, regular, t('Standard', '普通')],
  ['express', sort, rush, t('Express', '加急')],
  ['stamp', regular, dispatch, ''],
  ['pickup', rush, dispatch, ''],
  ['deliver', dispatch, done, ''],
  ['bill', dispatch, proof, ''],
]) {
  const side = id === 'bill';
  shapes.push({
    ...wire(from, to, 'curve'),
    id,
    z: shapes.length + 1,
    stroke: side ? muted : green,
    routing: 'curve',
    weight: 3,
    autoRoute: true,
    ...(side ? { fromPort: 'bottom', toPort: 'top', dash: 'dashed' } : {}),
    text,
  });
}
type('tip', 52, 717, 460, 40, t('FIND BOTH SHORTEST PATHS', '找出两条最短路径'), 18, true, orange);
type(
  'tip-more',
  52,
  765,
  803,
  60,
  t(
    'Select Order and Reader. Press Alt / Option + Shift + B.',
    '多选「下单」和「读者签收」，按 Alt / Option + Shift + B。',
  ),
  19,
  false,
  muted,
);
const board = new Board({
  version: 1,
  title: t('Folio · Wayfinding', '折页编辑部 · 路径'),
  grid: 'plain',
  paper: cream,
  shapes,
});
const trace = connectedSelection(board.query(), ['order', 'reader'], 'between');
if (trace.wires.length !== 6 || trace.distance !== 4 || trace.ids.includes('invoice'))
  throw Error('Missing routes');
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
