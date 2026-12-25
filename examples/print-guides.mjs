// npm run build && node examples/print-guides.mjs --guides > posters.foldot
import { Board, shape, editGuides } from '../dist/index.js';
const zh = process.argv.includes('--zh');
const t = (en, cn) => (zh ? cn : en);
const items = [];
for (const dark of [false, true]) {
  const id = dark ? 'night' : 'day',
    ink = dark ? '#FFEAC0' : '#202F44',
    paper = dark ? '#202F44' : '#FFEAC0';
  const add = (key, kind, x, y, width, height, options) =>
    items.push(
      shape(kind, x, y, {
        parent: id,
        id: id + '-' + key,
        z: items.length + 1,
        text: '',
        width,
        height,
        ink,
        ...options,
      }),
    );
  items.push(
    shape('frame', dark ? 516 : 0, 0, {
      id,
      text: t(dark ? '02 · Evening' : '01 · Matinee', dark ? '02 · 晚场' : '01 · 日场'),
      width: 432,
      height: 548,
      fill: paper,
      z: items.length + 1,
    }),
  );
  add('program', 'text', 40, 30, 352, 30, {
    text: t('CAROUSEL   /   LIVE', '回旋   /   现场'),
    align: 'left',
    bold: true,
    size: 15,
  });
  const accent = dark ? '#BFB2FF' : '#EF673E',
    alt = dark ? '#E79760' : '#5282C5';
  for (let i = 0; i < 6; i++) {
    const rise = dark ? 5 - i : i;
    add('bar' + i, 'rect', 40 + i * 60, 103 + rise * 22, 52, 210 - rise * 22, {
      radius: 26,
      fill: i % 3 === 0 ? ink : accent,
    });
  }
  add('orb', 'ellipse', dark ? 42 : 295, 84, 94, 94, { fill: alt });
  add('title', 'text', dark ? 40 : 64, 345, 315, 72, {
    text: t(dark ? 'Nightfall' : 'Daylight', dark ? '入夜' : '初昼'),
    align: 'left',
    size: 56,
    bold: true,
  });
  add('time', 'text', 40, 415, 350, 28, {
    text: dark ? '20:30    /    STUDIO B' : '14:00    /    STUDIO A',
    size: 17,
    align: 'left',
    bold: true,
  });
  add('next', 'button', 40, 474, 352, 45, {
    text: t(dark ? 'Matinee' : 'Evening', dark ? '查看日场' : '查看晚场'),
    size: 18,
    bold: true,
    fill: ink,
    ink: paper,
    radius: 10,
    to: dark ? 'day' : 'night',
  });
}
const board = new Board({
  version: 1,
  title: t('Carousel · Poster study', '回旋 · 海报排版'),
  grid: 'plain',
  paper: '#EDF1F3',
  shapes: items,
});
if (process.argv.includes('--guides')) {
  const result = editGuides(board, 'first', {
    type: 'from-selection',
    x: [40, 392, 556, 908],
    y: [84, 313, 345, 474],
  });
  if (!result.ok) throw Error(result.reason);
}
if (process.argv.includes('--aligned')) board.update('day-title', { x: 40 });
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
