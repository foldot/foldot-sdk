// npm run build && node examples/coast-grid.mjs --grids > coast.foldot
import { Board, shape, planLayoutGrids } from '../dist/index.js';
const zh = process.argv.includes('--zh');
const t = (en, cn) => (zh ? cn : en);
const navy = '#17324B',
  cream = '#FFF9EC',
  sea = '#337DA1',
  sand = '#FAD093';
const items = [];
for (const small of [false, true]) {
  const id = small ? 'route' : 'cover',
    width = small ? 336 : 624;
  items.push(
    shape('frame', small ? 716 : 0, 0, {
      id,
      text: t(small ? '02 · Trail' : '01 · Cover', small ? '02 · 路线' : '01 · 封面'),
      width,
      height: 448,
      fill: small ? navy : cream,
      z: items.length + 1,
    }),
  );
  const add = (part, kind, x, y, width, height, props = {}) =>
    items.push(
      shape(kind, x, y, {
        id: id + '-' + part,
        parent: id,
        x,
        y,
        width,
        height,
        z: items.length + 1,
        ink: small ? cream : navy,
        text: '',
        ...props,
      }),
    );
  const text = (part, x, y, w, h, words, size, bold = false) =>
    add(part, 'text', x, y, w, h, { text: words, size, bold, align: 'left' });
  const x = small ? 24 : 320,
    y = 24,
    w = small ? 288 : 280,
    h = small ? 180 : 400;
  add('sky', 'rect', x, y, w, h, { radius: 0, fill: small ? '#91C4C9' : '#A9D2DB' });
  const radius = small ? 26 : 47;
  add('sun', 'ellipse', x + w * 0.66 - radius, y + h * 0.28 - radius, 2 * radius, 2 * radius, {
    fill: '#FF8952',
  });
  function land(name, color, points) {
    add(name, 'path', x, y, w, h, {
      closed: true,
      noStroke: true,
      fill: color,
      interior: color,
      points: points.map(([a, b]) => [a * w, b * h]),
    });
  }
  land('sea', sea, [
    [0, 0.5],
    [1, 0.5],
    [1, 1],
    [0, 1],
  ]);
  land('cove', sand, [
    [0, 0.38],
    [0.22, 0.45],
    [0.46, 0.62],
    [0.26, 0.68],
    [0.63, 0.76],
    [0.82, 0.84],
    [1, 0.9],
    [1, 1],
    [0, 1],
  ]);
  land('cliff', '#174D53', [
    [0, 0.37],
    [0.2, 0.43],
    [0.38, 0.57],
    [0.1, 0.63],
    [0.36, 0.79],
    [0.68, 1],
    [0, 1],
  ]);
  land('grass', '#629989', [
    [0, 0.33],
    [0.23, 0.4],
    [0.38, 0.57],
    [0.11, 0.51],
    [0, 0.52],
  ]);
  for (let i = 0; i < 3; i++)
    add(
      'swell' + i,
      'rect',
      x + w * (0.57 + 0.07 * i),
      y + h * (0.55 + 0.056 * i),
      w * (0.18 - 0.03 * i),
      2,
      { fill: cream, radius: 1 },
    );
  if (small) {
    text('chapter', 24, 220, 288, 26, t('WALK  /  01', '路线  /  01'), 14, true);
    text('title', 24, 255, 288, 50, t('North point', '北岬小径'), 33, true);
    text('length', 24, 309, 288, 30, t('4.2 km    ·    75 min', '4.2 公里    ·    75 分钟'), 18);
  } else {
    text('chapter', 24, 28, 275, 28, t('FIELD NOTES   /   07', '漫游手记   /   07'), 16, true);
    text('title', 48, 132, 260, 124, t('Coast\nwalks', '海岸\n漫步'), 54, true);
    text('length', 24, 272, 278, 48, t('A pocket trail guide', '一本随身步道指南'), 21);
  }
  add('open', 'button', 24, 368, small ? 288 : 280, 56, {
    text: t(small ? 'Back to cover' : 'Explore the trail', small ? '返回封面' : '查看路线'),
    to: small ? 'cover' : 'route',
    fill: small ? cream : navy,
    ink: small ? navy : cream,
    size: 18,
    radius: 8,
    bold: true,
  });
}
const board = new Board({
  version: 1,
  title: t('Coast walks', '海岸漫步'),
  shapes: items,
  grid: 'plain',
  paper: '#E9EFEE',
});
if (process.argv.includes('--grids')) {
  const plan = planLayoutGrids(
    board,
    ['cover', 'route'],
    [
      {
        kind: 'columns',
        alignment: 'stretch',
        count: 4,
        gutter: 16,
        margin: 24,
        color: '#2865DF',
        opacity: 0.12,
      },
      {
        kind: 'rows',
        alignment: 'stretch',
        count: 4,
        gutter: 16,
        margin: 24,
        color: '#e46e51',
        opacity: 0.12,
      },
    ],
  );
  if (!plan.ok) throw Error(plan.reason);
  const result = plan.apply();
  if (!result.ok) throw Error(result.reason);
}
if (process.argv.includes('--aligned')) board.update('cover-title', { x: 24, y: 128 });
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
