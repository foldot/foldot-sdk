// Run npm run build, then node examples/print-shop.mjs > print-shop.pinraft
import { shape, toGraph } from '../dist/index.js';

const ink = '#142443',
  blue = '#183e9f',
  cream = '#fffaf0',
  sky = '#ffb986',
  orange = '#ed5427';
const shapes = [];
function add(kind, x, y, width, height, options) {
  const z = shapes.length;
  const item = shape(kind, x, y, { id: 'layer-' + z, z, width, height, ink, ...options });
  shapes.push(item);
  return item;
}
function frame(id, title, x, y, width, height) {
  add('frame', x, y, width, height, { id, text: title, fill: cream });
  const part = (kind, x, y, w, h, options) => add(kind, x, y, w, h, { parent: id, ...options });
  const text = (y, label, size, options = {}) =>
    part('text', 12, y, width - 24, Math.ceil(size * 1.56), { text: label, size, ...options });
  const button = (y, label, options) =>
    part('button', 24, y, width - 48, 48, {
      size: 16,
      text: label,
      fill: ink,
      ink: cream,
      radius: 24,
      ...options,
    });
  const tag = (y, label) => text(y, label, 11, { letterSpacing: 0.17, bold: true, ink: blue });
  const titleAt = (y, label) => text(y, label, 32, { font: 'Georgia' });
  return { part, text, button, tag, titleAt };
}
const open = (to, position = 'center') => ({ to, interaction: { action: 'overlay', position } });
const close = { fill: cream, ink: blue, interaction: { action: 'close' } };
const shop = frame('shop', '01    Print shop', 0, 0, 400, 660);
shop.tag(26, 'JETTY   /   SMALL EDITIONS');
shop.part('rect', 26, 68, 348, 346, { fill: sky, radius: 0 });
shop.part('ellipse', 124, 105, 152, 152, { fill: orange });
shop.part('rect', 26, 238, 348, 176, { fill: blue, radius: 0 });
function polygon(x, y, w, h, fill, points) {
  shop.part('compound', x, y, w, h, { fill, contours: [[[...points, points[0]]]] });
}
polygon(26, 167, 159, 84, ink, [
  [0, 0],
  [0.37, 0.46],
  [0.65, 0.52],
  [1, 1],
  [0, 1],
]);
polygon(245, 174, 129, 79, ink, [
  [0, 1],
  [0.4, 0.45],
  [0.85, 0.35],
  [1, 0],
  [1, 1],
]);
for (let i = 0; i < 14; i++) {
  const length = 12 + ((i * 37) % 75);
  const x = 34 + ((i * 73) % 245);
  shop.part('rect', x, 263 + i * 10, length, 2, { radius: 1, fill: i % 3 === 0 ? sky : '#7a9acb' });
}
polygon(151, 312, 103, 15, ink, [
  [0, 0],
  [1, 0],
  [0.86, 1],
  [0.14, 1],
]);
polygon(159, 200, 50, 107, cream, [
  [1, 0],
  [1, 1],
  [0, 1],
]);
polygon(215, 223, 35, 84, sky, [
  [0, 0],
  [1, 1],
  [0, 1],
]);
for (const [x, y, w] of [
  [78, 114, 29],
  [103, 101, 18],
  [290, 142, 23],
]) {
  polygon(x, y, w, 8, ink, [
    [0, 0],
    [0.5, 0.5],
    [1, 0],
    [0.5, 1],
  ]);
}
shop.titleAt(436, 'Last Light');
shop.text(492, 'Giclée print    /    Edition of 50', 15);
shop.button(552, 'Choose a size   →', open('sizes', 'bottom'));
shop.text(620, 'Concept store · No actual purchases', 12, { ink: '#5b6571' });

const sizes = frame('sizes', '02    Size sheet', 490, 0, 360, 318);
sizes.tag(24, 'LAST LIGHT');
sizes.titleAt(51, 'Select a size');
for (const [index, format, price] of [
  [0, 'A4', 28],
  [1, 'A3', 42],
]) {
  const id = 'review-' + format;
  sizes.button(120 + index * 58, format + '      /      $' + price, {
    to: id,
    interaction: { action: 'swap', position: 'bottom' },
  });
  const review = frame(id, 'Review    /    ' + format, 920, 372 * index, 360, 318);
  review.tag(28, 'PRINT SUMMARY');
  review.titleAt(58, 'Last Light · ' + format);
  review.text(116, 'One unframed print    /    $' + price, 16);
  review.button(172, 'Preview confirmation', { to: 'complete' });
  review.button(234, 'Change size', {
    fill: cream,
    ink: blue,
    to: 'sizes',
    interaction: { action: 'swap', position: 'bottom' },
  });
}
sizes.button(246, 'About the paper', { fill: cream, ink: blue, ...open('paper') });
const paper = frame('paper', '03    Paper details', 490, 372, 316, 228);
paper.tag(26, 'MATERIALS');
paper.titleAt(52, 'Cotton rag');
paper.text(108, '310 gsm   /   Soft matte finish', 15);
paper.button(147, 'Close details', close);

const done = frame('complete', '04    Confirmation', 1360, 0, 400, 660);
done.tag(26, 'JETTY   /   SMALL EDITIONS');
done.part('ellipse', 120, 152, 160, 160, { fill: sky });
done.part('ellipse', 148, 180, 104, 104, { fill: orange });
done.titleAt(367, 'Thank you');
done.text(437, 'This was a preview. No order was placed.', 15);
done.button(552, 'Return to the shop', { to: 'shop' });

const graph = toGraph({ version: 1, title: 'Jetty · Print shop', shapes });
process.stdout.write(JSON.stringify(graph, null, 2) + '\n');
