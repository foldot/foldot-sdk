// npm run build && node examples/ridge-club.mjs > ridge-club.foldot
// Add --linked to start with four screens and one local type override.
import { Board, shape, wire, prototypeFromNotes } from '../dist/index.js';
const ink = '#152e35',
  paper = '#fffdf5',
  teal = '#13594e',
  moss = '#216b56',
  blue = '#467f94',
  plum = '#79618b',
  sun = '#ff8048';
const items = [];
function add(id, kind, x, y, width, height, options = {}) {
  const item = shape(kind, x, y, {
    id,
    z: items.length,
    width,
    height,
    ink,
    fill: paper,
    align: 'left',
    ...options,
  });
  items.push(item);
  return item;
}
const tag = { font: 'monospace', size: 13, bold: true, letterSpacing: 0.06, ink: teal };
add('heading', 'text', 0, 0, 640, 65, { text: 'Ridge Club', size: 52, letterSpacing: -0.06, bold: true });
add('stamp', 'text', 660, 16, 600, 42, { text: 'TRIP PLANNER   /   SCREEN DESIGN', align: 'right', ...tag });
add('guide', 'text', 0, 82, 1240, 42, {
  text: 'Select the first three notes and press Shift H. Use the Summit card from the Design page.',
  size: 21,
  ink: '#365260',
});
const labels = ['Find a trail', 'Choose a date', 'Reserve a spot', 'View packing list'];
const notes = labels.map((text, i) =>
  add('note-' + i, 'note', i * 356, 175, 192, 154, {
    text,
    fill: ['#c7eacf', '#c9e6f4', '#ffcbac', '#e0d3f0'][i],
    size: 21,
    bold: true,
    align: 'center',
  }),
);
for (const [i, text] of ['Explore dates', 'Check spots', 'Prepare'].entries())
  items.push({
    ...wire(notes[i], notes[i + 1]),
    z: 20 + i,
    id: 'line-' + i,
    text,
    stroke: teal,
    weight: 2.5,
    dash: i === 2 ? 'dashed' : 'solid',
  });
add('hint', 'text', 0, 378, 1140, 42, {
  text: 'LATER    /    Include the last note when you update the prototype with Shift F.',
  ...tag,
  size: 15,
});
const page = 'art';
const frame = add('summit', 'frame', 60, 50, 360, 516, {
  page,
  fill: paper,
  radius: 20,
  text: 'Summit card',
});
function layer(id, kind, x, y, width, height, options) {
  return add(id, kind, x, y, width, height, { page, parent: frame.id, ...options });
}
layer('banner', 'rect', 18, 18, 324, 204, { fill: '#c7eacf', name: 'Sky', radius: 16 });
layer('sun', 'ellipse', 235, 42, 72, 72, { fill: sun });
layer('peak', 'triangle', 84, 66, 235, 141, { fill: blue, stroke: blue, weight: 1 });
layer('snow', 'triangle', 177.5, 65, 48, 29, { fill: paper, stroke: paper, weight: 1 });
layer('ridge', 'triangle', 32, 107, 203, 100, { fill: moss, stroke: moss, weight: 1 });
layer('close', 'triangle', 135, 138, 178, 69, { fill: teal, stroke: teal, weight: 1 });
layer('badge', 'text', 36, 31, 104, 48, {
  text: '01',
  name: 'Step',
  size: 23,
  font: 'monospace',
  bold: true,
});
layer('brand', 'text', 25, 240, 290, 27, { text: 'RIDGE CLUB   /   DAY HIKE', name: 'Trail label', ...tag });
layer('title', 'text', 24, 274, 312, 87, {
  text: 'Choose a trail',
  name: 'Headline',
  size: 32,
  letterSpacing: -0.038,
  bold: true,
});
layer('action', 'button', 24, 437, 312, 54, {
  text: 'Continue',
  name: 'Primary action',
  size: 17,
  align: 'center',
  ink: paper,
  fill: ink,
  bold: true,
  radius: 27,
});
const board = new Board({
  version: 1,
  title: 'Ridge Club',
  pages: [
    { id: 'first', name: 'Workshop' },
    { id: page, name: 'Design' },
  ],
  shapes: items,
  grid: 'dots',
});
const review = process.argv.includes('--review');
const followLayout = review || process.argv.includes('--layout');
if (review) board.update('sun', { name: 'Afternoon sun' });
if (followLayout || process.argv.includes('--linked')) {
  const draft = prototypeFromNotes(notes, board.get().shapes, {
    frame: frame.id,
    title: 'title',
    action: 'action',
    index: 'badge',
    accent: 'banner',
    linked: true,
    followLayout,
  });
  // Make the downloadable example reproducible. Live work should keep the generated IDs.
  const ids = new Map(draft.map((s, i) => [s.id, 'copy-' + i]));
  const screens = draft.map((s, i) => ({
    ...s,
    id: ids.get(s.id),
    parent: ids.get(s.parent),
    to: ids.get(s.to),
    storyRoot: ids.get(s.storyRoot),
    z: 100 + i,
  }));
  board.edit(screens);
  const local = screens.find((s) => s.parent === screens[1].id && s.storySlot?.role === 'title');
  board.update(local.id, { size: 26, ...(followLayout && { x: 44, y: 330, width: 270 }) });
  board.update('guide', {
    text: 'Select a screen title and open Properties → Go to design. Change the original to update the set.',
  });
  board.update('hint', {
    text: followLayout
      ? 'TRY IT    /    Select the second headline. Reset X in Properties to match the design and keep Y.'
      : 'TRY IT    /    Screen 02 has its own title size. Use Reset appearance on that frame to match the others.',
  });
}
if (review) {
  const parent = { parent: frame.id, page };
  const tagFrame = shape('frame', 24, 239, {
    ...parent,
    id: 'tag-frame',
    name: 'Trail tag',
    text: '',
    width: 312,
    height: 30,
    radius: 8,
    fill: '#e5f1ea',
    z: 62,
  });
  const time = shape('text', 24, 376, {
    ...parent,
    id: 'meet',
    name: 'Meeting time',
    text: '08:30   ·   East trailhead',
    width: 288,
    height: 36,
    size: 17,
    ink: teal,
    align: 'left',
    bold: true,
    z: 63,
  });
  const brand = board.get().shapes.find((s) => s.id === 'brand');
  board.edit([tagFrame, time, { ...brand, parent: tagFrame.id, x: 10, y: 2 }], ['sun']);
  board.update('guide', { text: 'Select a screen title, then choose Properties → Review design layers.' });
  board.update('hint', {
    text: 'TRY IT    /    Compare Screen 02 with the others before adding the meeting time.',
  });
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
