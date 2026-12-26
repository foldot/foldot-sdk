// npm run build && node examples/print-check.mjs > print-check.foldot
import { Board, shape, wire, comment, commentLocation, planConnectorStep } from '../dist/index.js';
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
add('rect', 'mark', 50, 46, 16, 24, green);
add('rect', 'spine', 70, 46, 8, 24, orange);
type('edition', 90, 38, 460, 40, t('FOLIO   /   PROOFS', '折页编辑部　/　校样'), 18, true);
type(
  'series',
  622,
  38,
  518,
  40,
  t('FIELD GUIDE     02    —    04', '自然观察手册　　02　—　04'),
  18,
  true,
  green,
  'right',
);
add('rect', 'divider', 50, 92, 1090, 2, '#C6D3C9');
type('title', 48, 114, 1092, 82, t('One last check before print', '付印前，再校对一次'), 51, true);
type(
  'body',
  50,
  198,
  1090,
  50,
  t(
    'Press V. Drag the yellow note onto the line between Layout and Print.',
    '按 V，拖动黄色便签到「排版」和「印刷」之间的连线上。',
  ),
  22,
  false,
  green,
);
// Keep decorative marks out of the list of movable diagram steps.
for (const layer of shapes) if (layer.kind === 'rect') layer.locked = true;
const draft = add('rect', 'layout', 56, 318, 224, 132, blue, {
  radius: 16,
  text: t('Layout', '排版'),
  ink: '#FFFFFF',
  size: 27,
  bold: true,
});
const print = add('ellipse', 'press', 910, 318, 224, 132, '#BFE4D7', {
  text: t('Print', '印刷'),
  size: 27,
  bold: true,
});
shapes.push({
  ...wire(draft, print, 'curve'),
  id: 'publish',
  z: shapes.length + 1,
  stroke: green,
  weight: 3,
  fromPort: 'right',
  toPort: 'left',
  autoRoute: true,
  text: t('Send proof', '送样'),
  labelPercent: 23,
});
const check = add('note', 'proof', 502, 526, 186, 164, '#FFE08C', {
  text: t('Proofread', '校对'),
  size: 25,
  bold: true,
});
const discussion = {
  ...comment(0, 0, t('Check the map legend on page 6.', '请复核第六页的地图图例。')),
  ...commentLocation({ x: check.x + 167, y: check.y + 20 }, check),
  id: 'pin',
  z: shapes.length + 1,
};
shapes.push(discussion);
type('tip', 52, 538, 378, 48, t('MOVE AN EXISTING NOTE', '使用已有便签'), 18, true, orange);
type(
  'tip-more',
  52,
  600,
  378,
  92,
  t('Select the line and press\nAlt / Option + Shift + E.', '也可选中线段后按\nAlt / Option + Shift + E。'),
  19,
  false,
  ink,
);
type('footer', 752, 627, 384, 58, t('WORKSHOP    /    04', '编辑工作坊　/　04'), 16, true, green, 'right');
const board = new Board({
  version: 1,
  title: t('Folio · Proofs', '折页编辑部 · 校样'),
  grid: 'plain',
  paper: cream,
  shapes,
});
if (process.argv.includes('--joined')) {
  const plan = planConnectorStep(board, 'publish', { existingId: 'proof' });
  if (!plan.ok || !plan.apply().ok) throw Error('Could not insert proof');
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
