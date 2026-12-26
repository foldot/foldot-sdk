// Build the SDK, then run node examples/flow-prototype.mjs > editorial-flow.foldot
import { Board, shape, wire, planFlowPrototype } from '../dist/index.js';
const parallel = process.argv.includes('--parallel');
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
  add('text', id, x, y, width, height, white, { ink: color, text: caption, size, bold, align });
add('ellipse', 'logo', 54, 49, 20, 20, green);
add('ellipse', 'accent', 78, 61, 8, 8, '#fb8759');
text('caption', label('FOLIO    /    EDITORIAL', '折页编辑部　/　FOLIO'), 100, 40, 520, 39, 19, true);
text(
  'index',
  label('RELEASE PLAN    /    04', '出版流程　/　04'),
  704,
  40,
  340,
  39,
  17,
  true,
  muted,
  'right',
);
add('rect', 'rule', 54, 96, 992, 1, '#CED5C8');
text('title', label('From a sketch to a printed issue', '从一张草稿到春季刊'), 54, 116, 993, 75, 46, true);
text(
  'intro',
  parallel
    ? label(
        'Select the sticky note. Preview the flow and try both options for printing the issue.',
        '选中黄色便签，预览流程。试试普通印刷和加急印刷，两种选择都到达同一个交付页面。',
      )
    : label(
        'Select the sticky note and choose Prototype from flow. Try both routes before you create the screens.',
        '选中黄色便签，点击 Prototype from flow。试走两条分支，再生成可点击的原型。',
      ),
  56,
  200,
  977,
  44,
  21,
  false,
  muted,
);
const offset = parallel ? 174 : 0;
const draft = add('note', 'draft', 62, 375 + offset, 208, 166, '#FFE6A5', {
  text: label('Submit the draft', '提交初稿'),
  size: 26,
  bold: true,
});
const review = add('diamond', 'review', 424, 352 + offset, 238, 212, green, {
  text: label('Approved?', '评审通过？'),
  size: 27,
  bold: true,
  fitText: true,
  ink: white,
});
const print = add('ellipse', 'print', 825, 284 + offset, 210, 130, lime, {
  text: label('Send to print', '交付印刷'),
  size: 25,
  bold: true,
  fitText: true,
});
const revise = add('rect', 'revise', 825, 505 + offset, 210, 130, '#F9CDAD', {
  text: label('Revise the cover', '修改封面'),
  size: 24,
  radius: 14,
  bold: true,
  fitText: true,
});
for (const [id, from, to, caption, fromPort, toPort] of [
  ['submit', draft, review, label('Review', '送审'), 'right', 'left'],
  [
    'approve',
    review,
    print,
    parallel ? label('Standard print', '普通印刷') : label('Approve', '通过'),
    'right',
    'left',
  ],
  ...(parallel ? [['rush', review, print, label('Rush print', '加急印刷'), 'top', 'top']] : []),
  ['return', review, revise, label('Request changes', '退回修改'), 'right', 'left'],
  ['send', revise, draft, label('Resubmit', '重新提交'), 'bottom', 'bottom'],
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
    ...(id === 'rush' ? { autoRoute: false, bend: -32 } : {}),
    ...(id === 'send' ? { autoRoute: false, bend: 12 } : {}),
  });
text(
  'keys',
  label('Alt / Option + Shift + P     Preview flow', '⌥ / Alt + Shift + P　　预览流程'),
  54,
  846 + offset,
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
  846 + offset,
  416,
  42,
  17,
  true,
  muted,
  'right',
);
const board = new Board({
  version: 1,
  title: label('Folio · Editorial flow', '折页编辑部 · 春季刊'),
  paper: '#FBFAF4',
  grid: 'plain',
  shapes,
});
if (process.argv.includes('--screens')) planFlowPrototype(board, 'draft').apply();
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
