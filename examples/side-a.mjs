// Run npm run build, then node examples/side-a.mjs > side-a.foldot
import { Board, shape, orderedAssignment, branchCondition } from '../dist/index.js';

const ink = '#201d2b',
  cream = '#fff9ed',
  peach = '#ffc090',
  purple = '#b9a2ff',
  yellow = '#f8dd5d',
  green = '#afecca',
  white = '#ffffff';
const shapes = [];
const variables = [
  { id: 'club', name: 'Membership', initial: false, labels: { on: 'Member', off: 'Guest' } },
  { id: 'records', name: 'Records', initial: 1 },
  { id: 'subtotal', name: 'Subtotal', initial: 24 },
];
const set = (variable, value) => ({ variable, op: 'set', value });
const add = (variable, value) => ({ variable, op: 'add', value });
const newBag = [set('records', 1), set('subtotal', 24)];
function screen(id, x, y, caption, fill, height = 544) {
  function part(kind, x, y, width, height, options) {
    const z = shapes.length;
    shapes.push(shape(kind, x, y, { id: 'vinyl-' + z, z, width, height, ink, parent: id, ...options }));
  }
  part('frame', x, y, 366, height, {
    parent: undefined,
    id,
    text: caption,
    fill,
    radius: 14,
    ...(id === 'shop' && { flowName: 'Record club' }),
  });
  const text = (x, y, w, label, size, other = {}) =>
    part('text', x, y, w, Math.ceil(size * 1.52), { align: 'left', size, text: label, ...other });
  const tag = (x, y, w, label) =>
    text(x, y, w, label, 12, { font: 'monospace', letterSpacing: 0.07, bold: true });
  const box = (x, y, w, h, fill, radius = 0) => part('rect', x, y, w, h, { fill, radius });
  const disc = (x, y, r, fill) => part('ellipse', x - r, y - r, r * 2, r * 2, { fill });
  const button = (x, y, w, label, fill, color, options) =>
    part('button', x, y, w, 46, { text: label, fill, ink: color, radius: 23, size: 16, ...options });
  function vinyl(x, y, r, label) {
    disc(x, y, r, ink);
    for (const k of [0.9, 0.78, 0.66, 0.54]) {
      part('ellipse', x - r * k, y - r * k, r * k * 2, r * k * 2, {
        fill: ink,
        stroke: '#575163',
        weight: 1,
      });
    }
    disc(x, y, r * 0.4, label);
    disc(x, y, r * 0.067, ink);
  }
  tag(24, 18, 236, 'SIDE A    /    RECORD CLUB');
  box(24, 49, 318, 2, ink);
  return { text, tag, box, disc, button, vinyl, part };
}
const shop = screen('shop', 0, 188, '01   Store', cream);
shop.text(21, 62, 325, 'Fresh press', 40, { bold: true, letterSpacing: -0.055 });
shop.box(23, 136, 320, 186, purple, 7);
shop.vinyl(230, 229, 81, yellow);
shop.box(53, 155, 148, 148, peach);
for (let i = 0; i < 5; i++) {
  shop.part('ellipse', 66 + i * 19, 166 + i * 4, 45, 83, { fill: i % 2 ? purple : ink, angle: 0.28 });
}
shop.tag(64, 274, 130, 'STEREO   01');
shop.text(24, 335, 316, 'Night Shift LP', 22, { bold: true });
shop.text(24, 372, 318, '$24 each   ·   Simulated checkout', 15);
for (const [i, member] of [true, false].entries()) {
  shop.button(
    23,
    415 + i * 54,
    320,
    member ? 'Shop as member' : 'Continue as guest',
    member ? ink : purple,
    member ? white : ink,
    {
      to: 'bag',
      assignment: orderedAssignment([set('club', member), ...newBag]),
    },
  );
}
const bag = screen('bag', 492, 188, '02   Bag', cream);
bag.text(23, 63, 321, 'Your bag', 38, { bold: true, letterSpacing: -0.045 });
bag.box(241, 76, 101, 33, purple, 17);
bag.text(243, 81, 97, 'Guest', 15, { displayVariable: 'club', align: 'center', bold: true });
bag.box(23, 136, 320, 163, peach, 9);
bag.vinyl(82, 195, 43, purple);
bag.tag(144, 154, 168, 'NIGHT SHIFT LP');
bag.text(145, 179, 174, '1', 32, { bold: true, displayVariable: 'records' });
bag.button(38, 239, 107, 'Reset', cream, ink, { assignment: orderedAssignment(newBag) });
bag.button(155, 239, 172, 'Add a record', ink, white, {
  assignment: orderedAssignment([add('records', 1), add('subtotal', 24)]),
});
bag.tag(24, 329, 139, 'SUBTOTAL · USD');
bag.text(153, 311, 188, '24', 33, { displayVariable: 'subtotal', align: 'right', bold: true });
bag.text(24, 377, 324, 'Free shipping for members with 2+ LPs.', 15);
bag.button(23, 415, 320, 'Check shipping', ink, white, {
  to: 'free',
  condition: branchCondition(
    [
      { variable: 'club', op: 'eq', value: true },
      { variable: 'records', op: 'gte', value: 2 },
    ],
    'standard',
    'all',
  ),
});
bag.button(23, 469, 320, 'Change account', cream, ink, { interaction: { action: 'back' } });
for (const free of [true, false]) {
  const screenId = free ? 'free' : 'standard';
  const end = screen(
    screenId,
    984,
    free ? 0 : 483,
    free ? '03   Club' : '04   Standard',
    free ? green : yellow,
    438,
  );
  end.text(20, 68, 328, free ? 'Free shipping' : 'Standard rate', 37, { bold: true, letterSpacing: -0.045 });
  end.box(23, 143, 320, 149, cream, 10);
  end.vinyl(97, 217, 57, free ? green : peach);
  end.tag(172, 162, 165, 'SHIPPING');
  end.text(170, 186, 148, free ? '$0' : '$6', 42, { bold: true });
  end.text(173, 254, 150, free ? 'Member' : 'Guest', 16, { displayVariable: 'club', bold: true });
  end.text(25, 309, 317, 'Nothing has been charged.', 15);
  end.button(23, 360, 320, 'Edit bag', ink, white, { interaction: { action: 'back' } });
}
const board = new Board({ version: 1, title: 'Side A · Record club', shapes, variables });
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
