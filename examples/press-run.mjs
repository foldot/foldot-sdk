// Run npm run build, then node examples/press-run.mjs > press-run.foldot
import { Board, shape, wire, planFlowPrototype } from '../dist/index.js';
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
const text = (id, caption, x, y, width, height, size, bold = false, color = ink, align = 'left') =>
  add('text', id, x, y, width, height, white, { ink: color, text: caption, size, bold, align });
add('ellipse', 'logo', 54, 49, 20, 20, green);
add('ellipse', 'accent', 78, 61, 8, 8, '#fb8759');
text('caption', label('FOLIO    /    BOOKS', '折页编辑部　/　FOLIO'), 100, 40, 520, 39, 19, true);
text(
  'index',
  label('PRODUCTION    /    16 STEPS', '图书制作　/　16 个步骤'),
  704,
  40,
  394,
  39,
  17,
  true,
  muted,
  'right',
);
add('rect', 'rule', 54, 96, 1044, 1, '#CED5C8');
text('title', label('A book from pitch to print', '一本书的诞生'), 54, 112, 1024, 65, 46, true);
text(
  'intro',
  label(
    'Select Pitch and press Alt / Option + Shift + P. Use Go to screen to find a step.',
    '选中「选题」，按 ⌥ / Alt + Shift + P。点击 Go to screen，搜索「装订」或输入 13。',
  ),
  56,
  185,
  1012,
  44,
  21,
  false,
  muted,
);
const captions = [
  ['Pitch', '选题'],
  ['Outline', '拟定提纲'],
  ['Manuscript', '完成初稿'],
  ['Copy edit', '文字编辑'],
  ['Photo selection', '图片筛选'],
  ['Cover design', '封面设计'],
  ['Typesetting', '内文排版'],
  ['Proofreading', '校对'],
  ['Color check', '色彩检查'],
  ['Paper choice', '纸张选择'],
  ['Preflight', '印前检查'],
  ['Printing', '印刷'],
  ['Binding', '装订'],
  ['Quality check', '成品质检'],
  ['Packaging', '包装'],
  ['Book launch', '新书发布'],
];
const next = [
  ['Develop', '立项'],
  ['Write', '写作'],
  ['Edit', '编辑'],
  ['Find visuals', '选图'],
  ['Design', '设计'],
  ['Set pages', '排版'],
  ['Check text', '校对'],
  ['Check color', '检查色彩'],
  ['Choose stock', '选纸'],
  ['Prepare', '印前准备'],
  ['Print', '付印'],
  ['Bind', '装订成册'],
  ['Inspect', '质检'],
  ['Pack', '打包'],
  ['Publish', '发布'],
];
const steps = captions.map(([en, cn], i) => {
  const row = Math.floor(i / 4),
    col = row % 2 === 0 ? i % 4 : 3 - (i % 4);
  const fill = [green, '#E7EDE3', '#FFE5B5', lime][row];
  return add(
    i === 0 ? 'note' : i === 15 ? 'ellipse' : 'rect',
    'step-' + (i + 1),
    54 + 284 * col,
    267 + 156 * row,
    192,
    96,
    fill,
    {
      text: label(en, cn),
      ink: row ? ink : white,
      bold: true,
      size: 22,
      ...(i ? { radius: 14, fitText: true } : {}),
    },
  );
});
for (let i = 0; i < 15; i++) {
  const vertical = (i + 1) % 4 === 0,
    left = Math.floor(i / 4) % 2 === 1;
  shapes.push({
    ...wire(steps[i], steps[i + 1], 'curve'),
    id: 'action-' + (i + 1),
    z: shapes.length + 1,
    autoRoute: true,
    fromPort: vertical ? 'bottom' : left ? 'left' : 'right',
    toPort: vertical ? 'top' : left ? 'right' : 'left',
    text: label(...next[i]),
    weight: 2,
    stroke: green,
  });
}
text(
  'footer',
  label('SPRING ISSUE    /    08', '春季刊　·　印制清单'),
  672,
  867,
  426,
  42,
  17,
  true,
  muted,
  'right',
);
const board = new Board({
  version: 1,
  title: label('Folio · A book in 16 steps', '折页编辑部 · 图书制作'),
  paper,
  grid: 'plain',
  shapes,
});
if (process.argv.includes('--screens')) planFlowPrototype(board, 'step-1').apply();
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
