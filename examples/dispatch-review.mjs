// npm run build && node examples/dispatch-review.mjs > dispatch-review.foldot
import { Board, shape, wire, comment, commentLocation, planConnectorFlow } from '../dist/index.js';
const zh = process.argv.includes('--zh');
const t = (en, cn) => (zh ? cn : en);
const ink = '#152C39',
  cream = '#FAF9F4',
  green = '#155446',
  orange = '#B3401F',
  blue = '#1B4978';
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
type('edition', 90, 38, 460, 40, t('FOLIO   /   DISPATCH', '折页编辑部　/　发货'), 18, true);
type(
  'series',
  720,
  38,
  554,
  40,
  t('FIELD GUIDE     03    —    04', '自然观察手册　　03　—　04'),
  18,
  true,
  green,
  'right',
);
add('rect', 'divider', 50, 92, 1224, 2, '#C6D3C9', { locked: true });
type('title', 48, 120, 1225, 72, t('Two ways to send a book', '一本书，两种寄送方式'), 49, true);
type(
  'body',
  50,
  203,
  1220,
  52,
  t(
    'Select the green line and press Alt / Option + Shift + J to add both delivery options.',
    '选中绿色连线，按 Alt / Option + Shift + J，将下方两种寄送方式接到主线上。',
  ),
  22,
  false,
  green,
);
const order = add('note', 'order', 52, 363, 180, 144, '#FFDB84', {
  text: t('Order', '下单'),
  size: 26,
  bold: true,
});
const sent = add('ellipse', 'sent', 1092, 372, 180, 126, '#BFE4D7', {
  text: t('Track order', '查看物流'),
  size: 23,
  bold: true,
});
const route = add('diamond', 'route', 390, 680, 188, 142, blue, {
  text: t('Delivery?', '寄送方式'),
  ink: '#FFFFFF',
  size: 22,
  bold: true,
  fitText: true,
});
const regular = add('rect', 'post', 760, 624, 184, 106, '#FFD4BC', {
  text: t('By post', '普通邮寄'),
  size: 22,
  bold: true,
  radius: 14,
});
const rush = add('rect', 'rush', 760, 786, 184, 106, '#CFDCF8', {
  text: t('Courier', '加急快递'),
  size: 22,
  bold: true,
  radius: 14,
});
for (const [id, from, to, text] of [
  ['send', order, sent, t('Pack', '打包')],
  ['standard', route, regular, t('Standard', '普通')],
  ['rapid', route, rush, t('Express', '加急')],
]) {
  shapes.push({
    ...wire(from, to, 'curve'),
    id,
    z: shapes.length + 1,
    stroke: id === 'send' ? green : blue,
    routing: 'curve',
    weight: 3,
    autoRoute: true,
    fromPort: 'right',
    ...(id !== 'send' ? { toPort: 'left' } : { labelPercent: 24 }),
    text,
  });
}
shapes.push({
  ...comment(0, 0, t('Confirm pickup before 2 pm.', '请在下午两点前确认取件。')),
  ...commentLocation({ x: rush.x + 165, y: rush.y + 15 }, rush),
  id: 'pin',
  z: shapes.length + 1,
});
type('tip', 52, 673, 290, 40, t('DELIVERY OPTIONS', '寄送分支'), 17, true, orange);
type(
  'tip-more',
  52,
  733,
  280,
  130,
  t('Or select all three steps and drag them onto the line.', '也可多选右侧三个步骤，\n一起拖到主线上。'),
  18,
  false,
  ink,
);
const board = new Board({
  version: 1,
  title: t('Folio · Dispatch', '折页编辑部 · 发货'),
  grid: 'plain',
  paper: cream,
  shapes,
});
if (process.argv.includes('--joined')) {
  const plan = planConnectorFlow(board, 'send', { entryId: 'route' });
  if (!plan.ok || !plan.apply().ok) throw Error('Could not insert flow');
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
