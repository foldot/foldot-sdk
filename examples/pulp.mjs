// Run npm run build, then node examples/pulp.mjs > pulp.pinraft
import { Board, shape } from '../dist/index.js';

const ink = '#1c3629',
  paper = '#fff9e9',
  white = '#ffffff',
  mango = '#ffb741',
  berry = '#922453',
  rose = '#ffbbce',
  citrus = '#ec5826';
const shapes = [];
const variables = [
  { id: 'flavor', name: 'Flavor', initial: 'Citrus' },
  { id: 'quantity', name: 'Bottles', initial: 1 },
  { id: 'cold', name: 'Serve cold', initial: false },
];
function add(kind, x, y, width, height, options) {
  const z = shapes.length;
  shapes.push(shape(kind, x, y, { id: 'juice-' + z, z, width, height, ink, ...options }));
}
function screen(id, x, y, name, fill = paper, height = 506) {
  add('frame', x, y, 366, height, {
    id,
    text: name,
    fill,
    radius: 20,
    ...(id === 'menu' ? { flowName: 'Juice bar' } : {}),
  });
  const part = (kind, x, y, w, h, options) => add(kind, x, y, w, h, { parent: id, ...options });
  const box = (x, y, w, h, fill, radius = 0) => part('rect', x, y, w, h, { fill, radius });
  const disc = (x, y, r, fill) => part('ellipse', x - r, y - r, r * 2, r * 2, { fill });
  const text = (x, y, w, label, size, other = {}) =>
    part('text', x, y, w, Math.ceil(size * 1.52), { text: label, size, align: 'left', ...other });
  const button = (x, y, w, label, fill, color, to, extra = {}) =>
    part('button', x, y, w, 48, { text: label, fill, ink: color, to, radius: 24, size: 16, ...extra });
  const tag = (x, y, w, label, color = ink) =>
    text(x, y, w, label, 12, { bold: true, letterSpacing: 0.11, font: 'monospace', ink: color });
  return { part, box, disc, text, button, tag };
}
const set = (variable, value) => ({ assignment: { variable, op: 'set', value } });
const fruit = (p, x, y, red) => {
  const fill = red ? berry : citrus;
  p.disc(x, y, 55, fill);
  p.disc(x, y, 45, paper);
  p.disc(x, y, 40, red ? '#d93258' : mango);
  for (let i = 0; i < 4; i++) {
    p.part('rect', x - 41, y - 1.6, 82, 3.2, { fill: paper, angle: (i * Math.PI) / 4 });
  }
  p.disc(x, y, 6, paper);
  p.part('ellipse', x + 2, y - 72, 46, 19, { fill: ink, angle: -0.57 });
};
const p = screen('menu', 0, 200, '01    Choose');
p.tag(25, 21, 316, 'PULP   /   FRESHLY PRESSED');
p.text(24, 49, 322, 'Pick a juice', 38, { font: 'Georgia', bold: true });
p.box(22, 114, 322, 178, '#ffe6b1', 18);
fruit(p, 116, 209, false);
fruit(p, 248, 209, true);
p.text(26, 298, 315, 'Pressed to order.', 16);
p.button(22, 338, 322, 'Citrus', mango, ink, 'order', set('flavor', 'Citrus'));
p.button(22, 398, 322, 'Berry', berry, white, 'order', set('flavor', 'Berry'));
p.text(26, 461, 315, 'Prototype only · No payment', 13, { ink: '#59685e', align: 'center' });

const o = screen('order', 496, 200, '02   Order');
o.tag(25, 21, 316, 'PULP   /   YOUR ORDER');
o.text(24, 49, 320, 'Citrus', 38, { font: 'Georgia', bold: true, displayVariable: 'flavor' });
o.box(22, 128, 322, 108, '#e1edde', 14);
o.tag(40, 143, 194, 'BOTTLES');
o.text(40, 164, 92, '1', 36, { displayVariable: 'quantity', bold: true });
o.button(153, 168, 90, 'Reset', white, ink, undefined, set('quantity', 1));
o.button(253, 168, 70, '+ 1', ink, white, undefined, {
  assignment: { variable: 'quantity', op: 'add', value: 1 },
});
o.box(22, 248, 322, 84, '#e1edde', 14);
o.text(39, 273, 72, 'Cold', 18, { bold: true });
o.text(110, 273, 85, 'No', 18, { displayVariable: 'cold' });
o.button(212, 266, 111, 'Toggle', white, ink, undefined, { assignment: { variable: 'cold', op: 'toggle' } });
o.text(25, 347, 317, 'Your choice sets the collection counter.', 15);
o.button(22, 384, 322, 'Find my counter', ink, white, 'orange', {
  condition: { variable: 'flavor', op: 'eq', value: 'Citrus', otherwise: 'pink' },
});
o.button(22, 441, 322, 'Change flavor', paper, ink, undefined, { interaction: { action: 'back' } });

for (const red of [false, true]) {
  const name = red ? 'Berry' : 'Citrus',
    bg = red ? rose : mango;
  const s = screen(red ? 'pink' : 'orange', 992, red ? 478 : 0, red ? '04   Berry' : '03   Citrus', bg, 428);
  s.tag(26, 22, 311, 'PULP    /    PICKUP');
  s.text(24, 52, 319, red ? 'Counter B' : 'Counter A', 38, { font: 'Georgia', bold: true });
  s.box(22, 130, 322, 180, paper, 15);
  fruit(s, 101, 231, red);
  s.text(180, 157, 150, name, 26, { font: 'Georgia', bold: true });
  s.text(180, 209, 75, 'Bottles', 17, { bold: true });
  s.text(258, 209, 68, '1', 17, { displayVariable: 'quantity' });
  s.text(180, 246, 75, 'Cold', 16, { bold: true });
  s.text(258, 246, 68, 'No', 16, { displayVariable: 'cold' });
  s.button(22, 352, 322, 'Edit order', ink, white, undefined, { interaction: { action: 'back' } });
}
const board = new Board({ version: 1, title: 'Pulp · Juice bar', variables, shapes });
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
