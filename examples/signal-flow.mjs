// Run npm run build, then node examples/signal-flow.mjs > signal-flow.foldot
import { Board, shape, wire } from '../dist/index.js';
const ink = '#142538',
  muted = '#54677a',
  teal = '#007c70',
  purple = '#6252ce',
  amber = '#bb580c';
const items = [
  shape('frame', 0, 0, {
    id: 'work',
    text: 'Studio    /    Signal flow',
    width: 1120,
    height: 670,
    z: 0,
    radius: 14,
  }),
];
function add(id, kind, text, x, y, width, height, extra = {}) {
  const item = shape(kind, x, y, {
    id,
    text,
    width,
    height,
    parent: 'work',
    z: items.length,
    ink,
    fill: '#f1f3f6',
    bold: true,
    align: 'center',
    size: 18,
    ...extra,
  });
  items.push(item);
  return item;
}
const tag = (id, s, x, y, width) =>
  add(id, 'text', s, x, y, width, 25, {
    size: 13,
    ink: muted,
    font: 'monospace',
    letterSpacing: 0.075,
    align: 'left',
  });
const rule = (id, y) => add(id, 'rect', '', 46, y, 1028, 1, { fill: '#dbe3eb', radius: 0 });
add('heading', 'text', 'Signal flow', 46, 21, 530, 68, { size: 46, align: 'left', letterSpacing: -0.06 });
tag('tag', '05   /   LIVE SOUND', 871, 40, 208);
rule('top', 106);
tag('in', '01   INPUTS', 48, 129, 205);
tag('bus', '02   MIX', 462, 129, 198);
tag('out', '03   OUTPUTS', 877, 129, 188);
rule('bottom', 591);
add(
  'legend',
  'text',
  'Press L and drag between any two edges. Hold Alt or Option to skip the center snap.',
  46,
  607,
  1023,
  40,
  { size: 16, bold: false, ink: muted, align: 'left' },
);
const a = add('voice', 'rect', 'Lead vocal', 46, 191, 191, 80, { fill: '#e5e0ff', radius: 16 });
const b = add('synth', 'rect', 'Synth', 46, 331, 191, 80, { fill: '#d8ebff', radius: 16 });
const c = add('bass', 'rect', 'Bass', 46, 471, 191, 80, { fill: '#ffead4', radius: 16 });
const mixer = add('mixer', 'rect', 'Mix bus', 456, 221, 208, 300, {
  fill: '#1b3042',
  ink: '#ffffff',
  radius: 22,
  size: 25,
  letterSpacing: -0.04,
});
const d = add('phones', 'ellipse', 'Headphones', 867, 191, 208, 125, { fill: '#c6f0e2' });
const e = add('monitors', 'rect', 'Monitors', 876, 431, 191, 101, {
  fill: '#c6f0e2',
  angle: -0.105,
  radius: 21,
});
function edge(id, from, to, fromPort, toPort, text, stroke) {
  items.push({
    ...wire(from, to),
    id,
    z: items.length,
    autoRoute: true,
    fromPort,
    toPort,
    weight: 2.5,
    stroke,
    text,
  });
}
edge('one', a, mixer, 'right', { u: 0, v: 0.18 }, 'Input 1', purple);
edge('two', b, mixer, 'right', 'left', 'Input 2', '#166fbd');
edge('three', c, mixer, 'right', { u: 0, v: 0.82 }, 'Input 3', amber);
edge('cue', mixer, d, { u: 1, v: 0.28 }, { u: 0.1, v: 0.8 }, 'Cue', teal);
edge('main', mixer, e, { u: 1, v: 0.72 }, { u: 0, v: 0.27 }, 'Main', teal);
const board = new Board({ version: 1, title: 'Signal flow', shapes: items, grid: 'dots' });
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
