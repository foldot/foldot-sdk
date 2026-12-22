// Run npm run build, then node examples/ceramics.mjs > ceramics.pinraft
import { Board, instantiate, shape } from '../dist/index.js';

const layers = [];
const blue = '#172e42',
  green = '#006452',
  white = '#ffffff',
  paper = '#fffcf4',
  muted = '#576677';
const set = { id: 'time-slot', name: 'Time slot', kind: 'button', axes: ['State', 'Glaze'] };
const states = ['Available', 'Chosen', 'Full'];
const finishes = [
  ['Pine', '#075f53', '#d8eee4', '#e8f4ec'],
  ['Ochre', '#884313', '#ffda98', '#faead7'],
  ['Cobalt', '#214c9c', '#c9ddff', '#e1e9fa'],
];
const add = (kind, x, y, width, height, options) => {
  const z = layers.length;
  const item = shape(kind, x, y, { id: 'ceramic-' + z, z, width, height, ink: blue, radius: 0, ...options });
  layers.push(item);
  return item;
};
function sheet(id, x, width, title, fill) {
  const frame = add('frame', x, 0, width, 608, { id, text: title, fill, radius: 22 });
  const draw = (kind, x, y, w, h, opts) => add(kind, x, y, w, h, { parent: id, ...opts });
  const text = (x, y, w, h, label, size, opts) =>
    draw('text', x, y, w, h, { text: label, size, align: 'left', ...opts });
  const eyebrow = (x, y, label) =>
    text(x, y, width - x - 12, 22, label, 12, { letterSpacing: 0.14, ink: green, bold: true });
  return { frame, draw, text, eyebrow };
}
const kit = sheet('kit', 0, 718, '01   /   Component set', white);
kit.eyebrow(36, 31, 'FIELD KIT     /     01');
kit.text(36, 70, 630, 65, 'Pick a finish', 46, { font: 'Georgia' });
kit.text(36, 147, 645, 36, 'Nine originals   ·   One component set   ·   Two properties', 19, { ink: muted });
kit.draw('rect', 36, 211, 646, 1, { fill: '#d9e2e2' });
const masters = [];
for (const [i, [name, dark, tint, soft]] of finishes.entries()) {
  const x = 172 + i * 176;
  kit.draw('ellipse', x + 31, 254, 14, 14, { fill: dark });
  kit.text(x + 54, 244, 106, 32, name, 17, { bold: true });
  for (const [j, label] of states.entries()) {
    const y = 303 + 82 * j;
    if (!i) kit.text(36, y, 134, 48, label, 16, { ink: muted });
    masters.push(
      kit.draw('button', x, y, 155, 48, {
        name: name + ' ' + label,
        text: label,
        fill: [tint, dark, soft][j],
        ink: j === 1 ? white : dark,
        size: 16,
        bold: j !== 2,
        radius: 24,
        library: true,
        variantSet: set.id,
        variantValues: [label, name],
      }),
    );
  }
}
kit.text(36, 544, 652, 40, 'Select a time on the right. Open Properties to change State or Glaze.', 16, {
  ink: muted,
});
const shop = sheet('class', 782, 446, '02   /   Linked instances', paper);
shop.eyebrow(28, 27, 'LITTLE KILN     /     CLASSES');
shop.draw('rect', 24, 73, 398, 240, { fill: '#eed8ba', radius: 16 });
shop.draw('ellipse', 162, 88, 198, 198, { fill: '#f8edcb' });
shop.draw('rect', 24, 252, 398, 61, { fill: '#d5b286', radius: 16 });
shop.draw('rect', 24, 252, 398, 20, { fill: '#d5b286' });
function vase(x, y, w, h, color, lip, bands) {
  shop.draw('ellipse', x + 4, y + h - 8, w, 17, { fill: '#ad835a', opacity: 0.58 });
  const half = [
    [0, 0],
    [0.21, 0],
    [0.2, 0.12],
    [0.19, 0.25],
    [0.24, 0.32],
    [0.36, 0.4],
    [0.44, 0.5],
    [0.49, 0.62],
    [0.5, 0.74],
    [0.48, 0.84],
    [0.43, 0.93],
    [0.37, 1],
  ];
  const ring = [
    ...half.map(([a, b]) => [0.5 + a, b]),
    ...half
      .slice()
      .reverse()
      .map(([a, b]) => [0.5 - a, b]),
  ];
  shop.draw('compound', x, y, w, h, { fill: color, contours: [[[...ring, [0.5, 0]]]] });
  shop.draw('ellipse', x + w * 0.29, y - 4, w * 0.42, 9, { fill: lip });
  for (const [i, value] of bands.entries()) {
    const d = w * (0.4 + i * 0.08);
    shop.draw('rect', x + (w - d) / 2, y + h * (0.6 + 0.07 * i), d, h * 0.024, { fill: value, radius: 3 });
  }
}
vase(63, 147, 110, 118, '#ac5229', '#78341d', ['#ffe3bd', '#ffe3bd']);
vase(171, 108, 117, 166, green, '#00342c', ['#97c3ac', '#97c3ac', '#97c3ac']);
vase(278, 177, 99, 102, '#345796', '#192f5b', ['#fff5cd']);
shop.text(28, 330, 388, 66, 'Glaze workshop', 38, { font: 'Georgia' });
shop.text(28, 393, 390, 34, 'Sunday, 18 May    /    90 minutes', 17, { ink: muted });
shop.text(28, 450, 390, 34, 'Choose your session', 17, { bold: true });
for (const [i, caption] of ['10:00', '13:30', '16:00'].entries()) {
  const original = masters[i];
  layers.push({
    ...instantiate(original, 88 + i * 135, 524),
    id: 'slot-' + i,
    z: layers.length,
    parent: shop.frame.id,
    x: 28 + i * 134,
    y: 501,
    width: 122,
    height: 46,
    text: caption,
    overrides: ['text'],
  });
}
shop.text(28, 560, 390, 30, '13:30 selected     ·     16:00 full', 15, { ink: muted });
const board = new Board({
  version: 1,
  title: 'Little Kiln · Component variants',
  variantSets: [set],
  shapes: layers,
});
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
