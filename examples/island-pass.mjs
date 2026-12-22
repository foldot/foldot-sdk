// npm run build && node examples/island-pass.mjs > island-pass.foldot
import { Board, shape, wire, prototypeFromNotes } from '../dist/index.js';
const ink = '#102f44',
  grey = '#425976',
  teal = '#076c68';
const colors = ['#bcebe2', '#cbdcf9', '#ffd7b7', '#e8dbff'];
const steps = ['Find a ferry', 'Pick a time', 'Get a ticket', 'View tide times'];
const notes = steps.map((text, i) =>
  shape('note', 86 + i * 408, 130, {
    id: 'idea-' + i,
    z: i,
    text,
    ink,
    fill: colors[i],
    size: 18,
    width: 150,
    height: 132,
    bold: true,
  }),
);
const [find, time, ticket, tide] = notes;
const first = { ...wire(find, time), id: 'book', z: 5, text: 'See times', stroke: teal };
const second = { ...wire(time, ticket), id: 'travel', z: 6, stroke: teal };
const flow = prototypeFromNotes([find, time, ticket], [...notes, first, second]);
const ids = new Map(flow.map((s, i) => [s.id, 'screen-' + i]));
const layers = flow.map((s, i) => ({
  ...s,
  id: ids.get(s.id),
  parent: ids.get(s.parent),
  storyRoot: ids.get(s.storyRoot),
  to: ids.get(s.to),
  z: 20 + i,
  ...(s.kind === 'frame' && { x: s.x - 86, fill: '#fffefa', radius: 16 }),
  ...(s.flowName && { flowName: 'Island pass' }),
  ...(s.storySlot?.role === 'title' && s.parent === flow[2].id && { text: 'Your boarding pass' }),
}));
function text(id, x, y, width, height, words, size, extra = {}) {
  return shape('text', x, y, {
    id,
    z: 100 + id.length,
    width,
    height,
    text: words,
    size,
    ink,
    align: 'left',
    ...extra,
  });
}
const accents = [];
for (const [i, frame] of layers.slice(0, 3).entries()) {
  const parent = frame.id;
  accents.push(
    text(
      'line-' + i,
      24,
      263,
      272,
      32,
      ['BAY PIER   /   NORTH QUAY', 'NEXT SAILING    09:20', 'GATE  04     ·     2 ADULTS'][i],
      13,
      { parent, ink: grey, font: 'monospace', letterSpacing: 0.055, bold: true },
    ),
    shape('ellipse', 203, 46, { z: 80, id: 'sun-' + i, parent, width: 51, height: 51, fill: '#fffefa' }),
    shape('rect', 176, 97, { id: 'sea-' + i, parent, z: 81, width: 100, height: 6, fill: ink, radius: 3 }),
    shape('rect', 198, 112, { id: 'sea2-' + i, parent, z: 82, width: 55, height: 4, fill: ink, radius: 2 }),
  );
}
const shapes = [
  ...notes,
  first,
  second,
  text('header', 0, 0, 550, 70, 'Island pass', 48, { letterSpacing: -0.06, bold: true }),
  text(
    'lead',
    0,
    74,
    1128,
    32,
    'Select a linked note or screen and press Shift F to review changes.',
    19,
    { ink: grey },
  ),
  text('stamp', 735, 14, 401, 42, 'WORKSHOP   /   FERRY BOOKING', 15, {
    font: 'monospace',
    ink: teal,
    letterSpacing: 0.06,
    align: 'right',
    bold: true,
  }),
  ...layers,
  ...accents,
];
// Leave the editor with changes to review and a fourth note to include.
time.text = 'Choose a sailing';
time.fill = '#fee69a';
first.text = 'Check departures';
ticket.text = 'Show ticket';
shapes.push({
  ...wire(ticket, tide),
  id: 'forecast',
  z: 9,
  stroke: teal,
  dash: 'dashed',
  text: 'Plan return',
});
const board = new Board({ version: 1, title: 'Island pass', grid: 'dots', shapes });
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
