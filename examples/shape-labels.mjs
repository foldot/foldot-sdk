// Build the SDK, then run node examples/shape-labels.mjs > shape-labels.foldot
import { Board, shape, wire } from '../dist/index.js';
const zh = process.argv.includes('--zh');
const label = (en, cn) => (zh ? cn : en);
const ink = '#152924',
  muted = '#465950',
  green = '#006552',
  lime = '#DBF59E',
  paper = '#FBFAF4',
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
add('frame', 'page', 0, 0, 1100, 656, paper, { text: label('Review desk', '审稿台'), radius: 18 });
const text = (id, caption, x, y, width, height, size, bold = false, color = ink, align = 'left') =>
  add('text', id, x, y, width, height, white, {
    parent: 'page',
    ink: color,
    text: caption,
    size,
    bold,
    align,
  });
add('ellipse', 'logo', 54, 49, 20, 20, green, { parent: 'page' });
add('ellipse', 'accent', 78, 61, 8, 8, '#fb8759', { parent: 'page' });
text('caption', label('FOLIO    /    EDITORIAL', '折页编辑部　/　FOLIO'), 100, 40, 520, 39, 19, true);
text(
  'index',
  label('DESIGN REVIEW    /    03', '设计评审　/　03'),
  704,
  40,
  340,
  39,
  17,
  true,
  muted,
  'right',
);
add('rect', 'rule', 54, 96, 992, 1, '#CED5C8', { parent: 'page' });
text('title', label('Ready for the press?', '春季画册，可以付印了吗？'), 54, 116, 993, 75, 46, true);
text(
  'intro',
  label(
    'Select the diamond and toggle Fit text to shape to compare the label.',
    '选中中间的菱形，切换「Fit text to shape」，对比文字排版。',
  ),
  56,
  200,
  977,
  44,
  21,
  false,
  muted,
);
const step = (kind, id, x, y, w, h, caption, fill, ink, size) =>
  add(kind, id, x, y, w, h, fill, {
    ink,
    size,
    parent: 'page',
    text: caption,
    bold: true,
    fitText: true,
    radius: 14,
  });
const a = step(
  'rect',
  'draft',
  62,
  319,
  226,
  132,
  label('Submit final proofs', '提交终稿和样张'),
  '#E3E8DC',
  ink,
  28,
);
const b = step(
  'diamond',
  'decision',
  378,
  266,
  344,
  238,
  label('Has the editorial team signed off?', '编辑团队是否已经确认最终版式？'),
  green,
  white,
  30,
);
const c = step('ellipse', 'release', 812, 311, 226, 148, label('Send to print', '交付印刷厂'), lime, ink, 28);
for (const [id, from, to] of [
  ['left', a, b],
  ['right', b, c],
])
  shapes.push({
    ...wire(from, to, 'curve'),
    id,
    z: shapes.length + 1,
    autoRoute: true,
    fromPort: 'right',
    toPort: 'left',
    weight: 3,
    stroke: green,
  });
add('rect', 'baseline', 54, 555, 992, 1, '#CED5C8', { parent: 'page' });
text(
  'keys',
  label('Alt / Option + Shift + F    Fit text to shape', '⌥ / Alt + Shift + F　　适应形状'),
  54,
  577,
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
  577,
  416,
  42,
  17,
  true,
  muted,
  'right',
);
const board = new Board({
  version: 1,
  title: label('Review desk · Fit text to shape', '审稿台 · 文字适应图形'),
  paper: '#E7EBE8',
  grid: 'plain',
  shapes,
});
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
