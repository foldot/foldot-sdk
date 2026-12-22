// Run npm run build, then node examples/weekend-guide.mjs > weekend-guide.pinraft
import { shape, toGraph } from '../dist/index.js';
const layers = [];
const sea = '#0d4c4b',
  blue = '#196c71',
  fog = '#eff5ee',
  gold = '#f8bb57',
  clay = '#df6c4b',
  night = '#123c40';
function add(parent, kind, x, y, width, height, opts = {}) {
  const z = layers.length;
  const result = shape(kind, x, y, {
    parent,
    id: 'item-' + z,
    z,
    width,
    height,
    radius: 0,
    ink: night,
    ...opts,
  });
  layers.push(result);
  return result.id;
}
const page = add(undefined, 'frame', 0, 0, 400, 1210, {
  id: 'page',
  text: '01    Weekend guide',
  fill: fog,
  viewportHeight: 605,
});
const row = (kind, x, y, w, h, opts) => add(page, kind, x, y, w, h, opts);
const label = (y, text, size, opts = {}) =>
  row('text', 20, y, 360, Math.ceil(size * 1.6), { text, size, ...opts });
const start = row('rect', 0, 0, 400, 2, { fill: fog, name: 'Start' });
const stops = row('rect', 0, 605, 400, 2, { fill: fog, name: 'Itinerary' });
row('rect', 20, 86, 360, 240, { fill: '#f6cf95' });
row('ellipse', 208, 113, 98, 98, { fill: clay });
function ridge(y, h, fill, points) {
  row('compound', 20, y, 360, h, { fill, contours: [[[...points, [1, 1], [0, 1], points[0]]]] });
}
ridge(160, 117, '#75a5a0', [
  [0, 0.55],
  [0.24, 0.1],
  [0.39, 0.52],
  [0.62, 0.18],
  [0.81, 0.62],
  [1, 0.3],
]);
ridge(180, 100, sea, [
  [0, 0.16],
  [0.25, 0.68],
  [0.48, 0.23],
  [0.7, 0.81],
  [1, 0.35],
]);
row('rect', 20, 271, 360, 55, { fill: '#37999a' });
for (const [x, y, w] of [
  [33, 280, 70],
  [222, 285, 58],
  [193, 296, 44],
  [140, 307, 60],
  [250, 316, 108],
  [59, 300, 40],
])
  row('rect', x, y, w, 2, { fill: '#f9dfaa' });
for (const [x, y, h] of [
  [56, 235, 91],
  [105, 254, 72],
  [23, 268, 58],
  [321, 258, 68],
])
  row('triangle', x, y, Math.round(h * 0.78), h, { fill: night });
label(351, 'WALKING NOTES    /    05', 12, { letterSpacing: 0.18, bold: true, ink: blue });
label(386, 'The ridge path', 39, { font: 'Georgia' });
label(460, 'A slow morning above the water.', 17);
row('button', 32, 519, 336, 54, { text: 'See all stops   ↓', fill: sea, ink: fog, radius: 27, to: stops });
label(695, 'Three stops', 32, { font: 'Georgia' });
label(750, '4.8 km    ·    2 hours    ·    Easy', 15, { ink: blue });
const places = [
  ['08:00', 'The old jetty', 'Meet at the boathouse. Fill your bottle before the climb.', gold],
  ['09:00', 'Juniper ridge', 'Stay on the marked trail through the low junipers.', '#86d0c2'],
  ['10:00', 'South lookout', 'Look west to spot the island and the lighthouse.', '#ef9a83'],
];
places.forEach(([time, title, details, fill], i) => {
  const target = add(undefined, 'frame', 490, 407 * i, 332, 336, {
    text: '0' + (i + 2) + '    ' + title,
    fill: fog,
  });
  row('button', 25, 812 + 91 * i, 350, 74, {
    text: time + '      ' + title + '   ↗',
    fill,
    ink: night,
    radius: 16,
    size: 18,
    to: target,
    interaction: { action: 'overlay', position: 'bottom' },
  });
  add(target, 'ellipse', 146, 24, 40, 40, { fill });
  add(target, 'text', 16, 76, 300, 48, { text: title, size: 28, font: 'Georgia' });
  add(target, 'text', 36, 137, 260, 92, { text: details, size: 17, lineHeight: 1.4 });
  add(target, 'button', 30, 250, 272, 50, {
    text: 'Back to the route',
    size: 16,
    ink: fog,
    fill: night,
    radius: 25,
    interaction: { action: 'close' },
  });
});
row('button', 25, 1116, 350, 50, { text: 'Back to the top   ↑', fill: fog, ink: sea, size: 16, to: start });
const header = row('frame', 0, 0, 400, 68, {
  text: '',
  name: 'Navigation',
  fill: night,
  fixedOnScroll: true,
});
add(header, 'text', 20, 12, 170, 44, {
  text: 'NORTHLINE',
  size: 18,
  bold: true,
  letterSpacing: 0.12,
  ink: fog,
  to: start,
});
add(header, 'button', 270, 14, 108, 40, {
  text: 'Stops   ↓',
  size: 15,
  fill: gold,
  ink: night,
  radius: 20,
  to: stops,
});
process.stdout.write(
  JSON.stringify(toGraph({ version: 1, title: 'Northline · The ridge path', shapes: layers }), null, 2) +
    '\n',
);
