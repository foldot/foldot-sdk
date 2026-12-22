// npm run build && node examples/rail-services.mjs > rail-services.foldot
import { Board, shape, wire } from '../dist/index.js';

const ink = '#152640',
  muted = '#465c77',
  green = '#006f63',
  orange = '#bd4c23',
  blue = '#285fb8',
  purple = '#6a4fb5';
const items = [
  shape('frame', 0, 0, {
    id: 'map',
    text: 'Wayfinding    /    Rail services',
    width: 1120,
    height: 670,
    radius: 14,
    z: 0,
  }),
];
function add(id, kind, text, x, y, width, height, extra = {}) {
  const item = shape(kind, x, y, {
    id,
    text,
    width,
    height,
    parent: 'map',
    z: items.length,
    fill: '#fffefe',
    ink,
    bold: true,
    align: 'center',
    size: 19,
    ...extra,
  });
  items.push(item);
  return item;
}
const tag = { size: 13, ink: muted, font: 'monospace', letterSpacing: 0.065, align: 'left' };
add('heading', 'text', 'Rail services', 52, 24, 598, 65, { size: 46, letterSpacing: -0.055, align: 'left' });
add('edition', 'text', 'CITY RAIL    /    WEEKDAYS', 693, 40, 368, 34, { ...tag, align: 'right' });
for (const [id, y] of [
  ['rule', 108],
  ['footer', 584],
])
  add(id, 'rect', '', 52, y, 1016, 1, { fill: '#d6e0e6', radius: 0 });
add('a', 'text', '01   DEPARTURE', 104, 127, 245, 30, tag);
add('b', 'text', '02   SERVICE', 448, 127, 224, 30, { ...tag, align: 'center' });
add('c', 'text', '03   ARRIVAL', 819, 127, 245, 30, tag);
function service(id, i, from, to, depart, arrive, text, stroke, fill, startTip, endTip, dash, routing) {
  const cy = 214 + i * 102;
  const origin = add(id + '-from', 'rect', from, 104, cy - 33, 197, 66, { radius: 15, fill });
  const dest = add(id + '-to', 'rect', to, 819, cy - 33, 197, 66, { radius: 15, fill });
  add(id + '-code', 'ellipse', id[0].toUpperCase(), 48, cy - 18, 36, 36, {
    size: 15,
    fill: stroke,
    ink: '#ffffff',
  });
  for (const [station, time] of [
    [origin, depart],
    [dest, arrive],
  ]) {
    add(station.id + '-time', 'text', time, station.x + station.width / 2 - 36, cy + 34, 72, 26, {
      ...tag,
      align: 'center',
      size: 13,
      ink: stroke,
    });
  }
  items.push({
    ...wire(origin, dest, routing),
    id,
    z: items.length,
    startTip,
    endTip,
    dash,
    weight: 4,
    stroke,
    text,
    fromPort: 'right',
    toPort: 'left',
  });
}
service(
  'express',
  0,
  'Harbour',
  'Central',
  '08:00',
  '08:18',
  'Express',
  green,
  '#cff2e6',
  'circle',
  'arrow',
  'solid',
  'straight',
);
service(
  'local',
  1,
  'Market',
  'Riverside',
  '08:12',
  '08:41',
  'Local',
  blue,
  '#dbe9ff',
  'diamond',
  'open',
  'dashed',
  'curve',
);
service(
  'shuttle',
  2,
  'Museum',
  'Airport',
  '08:20',
  '08:46',
  'Shuttle',
  orange,
  '#ffe4d5',
  'bar',
  'triangle',
  'dash-dot',
  'straight',
);
service(
  'night',
  3,
  'Old Town',
  'West End',
  '23:40',
  '00:05',
  'Night train',
  purple,
  '#eae2ff',
  'open',
  'diamond',
  'dotted',
  'curve',
);
add(
  'hint',
  'text',
  'Select a service label, then open Line style to change either tip. Shift Y swaps the tips.',
  52,
  602,
  1016,
  46,
  { size: 16, ink: muted, align: 'left' },
);
const board = new Board({ version: 1, title: 'Rail services', shapes: items, grid: 'dots' });
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
