// Run npm run build, then node examples/night-ferry.mjs > night-ferry.pinraft
import { shape, toGraph } from '../dist/index.js';

const navy = '#102345',
  sky = '#3956a0',
  mist = '#c9dded',
  red = '#fc613a',
  sand = '#fff8e9',
  mint = '#95e0c3';
const shapes = [];
function add(kind, x, y, width, height, options) {
  const z = shapes.length;
  shapes.push(shape(kind, x, y, { id: 'ferry-' + z, z, width, height, ink: navy, ...options }));
}
function screen(id, name, x, y, fill, flowName, width = 500, height = 440) {
  add('frame', x, y, width, height, { id, text: name, fill, radius: 16, flowName });
  const item = (kind, x, y, w, h, props) => add(kind, x, y, w, h, { parent: id, ...props });
  const box = (x, y, w, h, fill, radius = 0) => item('rect', x, y, w, h, { fill, radius });
  const disc = (x, y, r, fill) => item('ellipse', x - r, y - r, 2 * r, 2 * r, { fill });
  const text = (x, y, w, content, size, ink, props = {}) =>
    item('text', x, y, w, Math.ceil(size * 1.48), { text: content, size, ink, align: 'left', ...props });
  const tag = (x, y, w, content, ink) =>
    text(x, y, w, content, 12, ink, { font: 'monospace', letterSpacing: 0.1, bold: true });
  const button = (x, y, w, text, fill, ink, to, interaction) =>
    item('button', x, y, w, 48, { text, fill, ink, to, interaction, radius: 24, size: 16 });
  const poly = (x, y, w, h, fill, points) =>
    item('compound', x, y, w, h, { fill, contours: [[[...points, points[0]]]] });
  return { box, disc, text, tag, button, poly };
}

const board = screen('crossing', '01   /   Departures', 0, 0, navy, 'Passenger');
board.tag(26, 21, 330, 'NIGHT FERRY    /    SERVICE 08', mint);
board.tag(403, 21, 75, '19:45', sand);
board.box(24, 56, 452, 206, sky, 12);
board.disc(352, 143, 58, '#ffb35a');
for (const [x, y] of [
  [61, 97],
  [186, 92],
  [114, 133],
  [255, 76],
  [294, 120],
  [413, 91],
  [443, 151],
])
  board.disc(x, y, 2, sand);
board.poly(24, 163, 452, 58, '#213d7d', [
  [0, 0.28],
  [0.12, 0.05],
  [0.28, 0.64],
  [0.41, 0.45],
  [0.61, 0.76],
  [0.74, 0.47],
  [0.82, 0.6],
  [1, 0.12],
  [1, 1],
  [0, 1],
]);
board.box(24, 203, 452, 48, '#182f62');
board.poly(108, 192, 218, 30, sand, [
  [0, 0],
  [1, 0],
  [0.85, 1],
  [0.1, 1],
]);
board.box(139, 160, 144, 31, sand);
board.box(168, 138, 76, 19, sand);
board.box(194, 115, 23, 21, red);
board.box(138, 186, 146, 5, red);
for (let n = 0; n < 6; n++) board.box(147 + n * 22, 166, 15, 12, navy, 2);
for (let n = 0; n < 3; n++) board.box(175 + n * 22, 141, 16, 12, navy, 2);
for (const [x, y, w] of [
  [69, 228, 48],
  [120, 239, 58],
  [215, 230, 94],
  [352, 213, 50],
  [324, 227, 42],
  [365, 243, 58],
  [187, 249, 50],
])
  board.box(x, y, w, 2, x > 310 ? '#ffb35a' : '#7798d2', 1);
board.text(24, 273, 450, 'The last crossing', 36, sand, { font: 'Georgia' });
board.text(26, 329, 264, 'West Pier    →    Gull Island', 18, mist);
const navigate = (effect) => ({
  action: 'navigate',
  transition: { effect, duration: 250, easing: 'ease-out' },
});
board.button(26, 369, 448, 'Show boarding pass', mint, navy, 'pass', navigate('move-left'));

const pass = screen('pass', '02   /   Boarding pass', 608, 0, sand);
pass.tag(26, 22, 360, 'PASSENGER   /   BOARDING PASS', navy);
pass.text(25, 60, 452, 'West Pier → Gull Island', 36, navy, { font: 'Georgia' });
pass.box(24, 132, 452, 204, '#ffe0ab', 14);
pass.tag(47, 154, 125, 'GATE', navy);
pass.tag(188, 154, 128, 'BOARD BY', navy);
pass.tag(353, 154, 93, 'SEAT', navy);
for (const [x, label] of [
  [46, '03'],
  [187, '19:35'],
  [353, '14A'],
])
  pass.text(x, 179, 128, label, 37, navy, { bold: true });
for (let i = 0; i < 32; i++) pass.box(31 + i * 14, 252, 6, 1, navy);
for (const x of [24, 476]) pass.disc(x, 252, 12, sand);
for (let i = 0; i < 61; i++) pass.box(49 + i * 4, 275, 1 + ((i * 17) % 3), 36, navy);
pass.tag(326, 284, 136, 'HBR    0814A', navy);
pass.button(24, 369, 194, 'Back to sailings', mist, navy, 'crossing', navigate('move-right'));
pass.button(232, 369, 244, 'Find the gate', navy, sand, 'gate', {
  action: 'overlay',
  position: 'center',
  transition: { effect: 'zoom', duration: 220, easing: 'ease-out' },
});
const gate = screen('gate', 'Gate details', 1216, 65, mint, undefined, 308, 300);
gate.tag(27, 24, 245, 'WEST PIER   /   NORTH', navy);
gate.text(25, 55, 255, 'Gate 03', 45, navy, { bold: true });
gate.text(26, 134, 254, 'Follow the blue signs.', 19, navy);
gate.text(26, 167, 254, 'Boarding closes at 19:35.', 17, navy);
gate.button(24, 225, 260, 'Return to pass', navy, sand, undefined, { action: 'close' });

const crew = screen('crew', '01   /   Crew desk', 0, 545, '#e1ede8', 'Crew');
crew.tag(26, 22, 410, 'CREW DESK   /   SERVICE 08', navy);
crew.text(24, 60, 450, 'Departure checks', 36, navy, { font: 'Georgia' });
for (const [index, [what, when]] of [
  ['Safety briefing', '18:50'],
  ['Fuel and radio', '19:05'],
  ['Passenger count', '19:32'],
].entries()) {
  const y = 131 + index * 70;
  crew.box(24, y, 452, 59, '#ffffff', 10);
  crew.disc(55, y + 29, 11, '#12685c');
  crew.disc(55, y + 29, 4, mint);
  crew.text(84, y + 15, 271, what, 19, navy, { bold: true });
  crew.tag(389, y + 20, 82, when, navy);
}
crew.button(24, 369, 452, 'Review manifest', navy, sand, 'manifest', navigate('fade'));

const manifest = screen('manifest', '02   /   Manifest', 608, 545, navy);
manifest.tag(26, 22, 410, 'CREW DESK   /   MANIFEST', mint);
manifest.text(25, 63, 440, 'Ready to sail', 36, sand, { font: 'Georgia' });
manifest.text(24, 123, 296, '48 / 60', 54, sand, { bold: true });
manifest.text(27, 203, 275, 'Passengers aboard', 18, mist);
for (let i = 0; i < 60; i++)
  manifest.disc(42 + 36 * (i % 12), 262 + Math.floor(i / 12) * 19, 6, i < 48 ? mint : sky);
manifest.button(24, 369, 452, 'Return to checks', mint, navy, 'crew');

process.stdout.write(
  JSON.stringify(toGraph({ version: 1, title: 'Night ferry · Prototype flows', shapes }), null, 2) + '\n',
);
