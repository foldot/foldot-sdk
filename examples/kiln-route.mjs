// npm run build && node examples/kiln-route.mjs > kiln-route.foldot
import { Board, shape, wire } from '../dist/index.js';
const zh = process.argv.includes('--zh');
const t = (en, cn) => (zh ? cn : en);
const ink = '#182F38',
  cream = '#FFF9EE',
  blue = '#255568',
  clay = '#AB472D',
  muted = '#566467';
const shapes = [];
function add(kind, id, x, y, width, height, fill, properties = {}) {
  const item = shape(kind, x, y, { id, width, height, fill, ink, z: shapes.length + 1, ...properties });
  shapes.push(item);
  return item;
}
function type(id, x, y, width, height, text, size, bold = false, color = ink, align = 'left') {
  add('text', id, x, y, width, height, cream, { text, size, ink: color, bold, align });
}
add('ellipse', 'stamp', 48, 45, 24, 24, clay);
add('ellipse', 'inside', 54, 51, 12, 12, cream);
type('edition', 86, 38, 480, 38, t('STUDIO   /   KILN NOTES', '小窑手记　/　工序卡'), 18, true);
type(
  'series',
  642,
  38,
  498,
  38,
  t('STONEWARE     01    —    03', '粗陶器皿　　01　—　03'),
  18,
  true,
  muted,
  'right',
);
add('rect', 'divider', 48, 92, 1092, 2, '#DACDBC');
type('title', 48, 112, 1092, 86, t('From clay to glaze', '从一团泥到一层釉'), 58, true);
type(
  'body',
  50,
  204,
  1090,
  48,
  t(
    'Select the line, then use the plus to add the first firing before glazing.',
    '点一下连线，再点旁边的加号，给这段工序补上「素烧」。',
  ),
  23,
  false,
  muted,
);
const first = add('rect', 'throw', 48, 358, 216, 148, blue, {
  radius: 16,
  text: t('Shape the clay', '拉坯成型'),
  ink: '#FFFFFF',
  size: 24,
  bold: true,
});
const last = add('ellipse', 'glaze', 924, 358, 216, 148, '#F1BD9D', {
  text: t('Apply glaze', '施釉'),
  size: 26,
  bold: true,
});
shapes.push({
  ...wire(first, last, 'curve'),
  id: 'kiln',
  z: shapes.length + 1,
  stroke: clay,
  weight: 3,
  fromPort: 'right',
  toPort: 'left',
  autoRoute: false,
  bend: -68,
  text: t('Air dry', '自然阴干'),
  labelPercent: 21,
});
type(
  'key',
  48,
  635,
  700,
  48,
  t('Try a diamond for a quality check.', '试试插入菱形，增加一次质量检查。'),
  19,
  true,
  blue,
);
type('footer', 732, 635, 408, 48, t('FIRING LOG    /    06', '烧制记录　/　06'), 17, true, muted, 'right');
const board = new Board({
  version: 1,
  title: t('Kiln notes · Stoneware', '小窑手记 · 粗陶'),
  grid: 'plain',
  paper: cream,
  shapes,
});
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
