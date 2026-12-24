// npm run build && node examples/grid-order.mjs > grid-order.foldot
import { Board, shape, wire, gridOrder, comment, commentLocation } from '../dist/index.js';
const spaced = process.argv.includes('--spaced');
const zh = process.argv.includes('--zh');
const text = (en, cn) => (zh ? cn : en);
const ink = '#152C39',
  green = '#115346',
  cream = '#FAF9F4';
const title = text('A day at the print studio', '印刷工作室的一天');
const items = [];
function add(kind, id, x, y, width, height, props) {
  const s = shape(kind, x, y, { id, width, height, z: items.length + 1, ink, fill: cream, ...props });
  items.push(s);
  return s;
}
add('rect', 'mark', 64, 42, 16, 24, { fill: green, locked: true });
add('rect', 'spine', 84, 42, 8, 24, { fill: '#B3401F', locked: true });
add('text', 'edition', 108, 32, 921, 44, {
  text: text('FOLIO    /    OPEN STUDIO      07', '折页编辑部　/　开放日　　07'),
  size: 18,
  align: 'left',
  bold: true,
});
add('text', 'title', 62, 88, 1004, 68, { text: title, size: 42, bold: true, align: 'left' });
add('text', 'hint', 64, 167, 1020, 72, {
  text: spaced
    ? text(
        'Select Sketch. Press Alt / Option + Shift + C. Drag either gap.',
        '选中「草图」，按 Alt / Option + Shift + C，拖动横向或纵向间距。',
      )
    : text(
        'Select Sketch. Press Alt / Option + Shift + C. Swap Bind and Ink.',
        '选中「草图」，按 Alt / Option + Shift + C。把「装订」和「上墨」换个位置。',
      ),
  size: 22,
  align: 'left',
  ink: green,
});
const cells = [
  ['draft', text('Sketch', '草图'), '#FFDA82'],
  ['bind', text('Bind', '装订'), '#F7C5A7'],
  ['proof', text('Proof', '校样'), '#D9E3FD'],
  ['show', text('Exhibit', '展出'), green],
  ['ink', text('Ink', '上墨'), '#CEE9DF'],
  ['dry', text('Dry', '晾干'), '#E8DCF6'],
].map(([id, label, fill], i) =>
  add(
    i === 0 ? 'note' : i === 3 ? 'ellipse' : 'rect',
    id,
    64 + (i % 3) * 342,
    350 + Math.floor(i / 3) * 234,
    238,
    140,
    {
      text: label,
      fill,
      ink: i === 3 ? '#FFFFFF' : ink,
      size: 27,
      bold: true,
      ...(i !== 0 && i !== 3 ? { radius: 16 } : {}),
    },
  ),
);
const [draft, bind, proof, show, inkStep, dry] = cells;
const route = [draft, inkStep, proof, dry, bind, show];
for (const [i, dest] of route.slice(1).entries()) {
  const start = route[i];
  items.push({
    ...wire(start, dest, 'curve'),
    id: 'path' + i,
    z: items.length + 1,
    autoRoute: true,
    weight: 3,
    stroke: green,
  });
}
items.push({
  ...comment(0, 0, text('Check the binding before the show.', '展出前检查装订是否牢固。')),
  ...commentLocation({ x: bind.x + bind.width - 18, y: bind.y + 18 }, bind),
  id: 'pin',
  z: items.length + 1,
});
const board = new Board({ version: 1, title, grid: 'plain', paper: cream, shapes: items });
if (spaced || process.argv.includes('--ordered')) {
  const run = gridOrder(cells);
  if (!run) throw Error('Expected a grid');
  board.edit(run.move('bind', run.ids.indexOf('ink')));
}
if (spaced) {
  // Each operation reads the previous result so neither overwrites the other axis.
  const selection = () => gridOrder(board.query().filter((s) => cells.some((c) => c.id === s.id)));
  board.edit(selection().horizontal.edits(72));
  board.edit(selection().vertical.edits(48));
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
