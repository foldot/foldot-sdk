// Run npm run build, then node examples/observatory.mjs > observatory.pinraft
import { Board, shape } from '../dist/index.js';
const colors = [
  ['page', 'Paper', '#faf6ec', '#12223d'],
  ['ink', 'Heading', '#172d48', '#fff2c8'],
  ['label', 'Secondary', '#345766', '#b0c9db'],
  ['light', 'Starlight', '#fffbed', '#fff7cd'],
  ['sky', 'Sky', '#bbdee3', '#234175'],
  ['sun', 'Planet', '#f47d51', '#ffce7e'],
  ['ridge', 'Hills', '#529697', '#506cb8'],
  ['dark', 'Foreground', '#225767', '#101d37'],
  ['accent', 'Accent', '#9f401b', '#9ad9cb'],
  ['cta', 'Button', '#164f4c', '#17685a'],
];
const styles = colors.map(([id, name, fill]) => ({ id, name, fill }));
const night = Object.fromEntries(colors.map(([id, , , value]) => [id, value]));
const shapes = [];
function add(kind, x, y, width, height, style, options = {}) {
  const z = shapes.length;
  const s = shape(kind, x, y, { id: 'object-' + z, z, width, height, style, radius: 0, ...options });
  shapes.push(s);
  return s;
}
for (const [i, name] of ['Daylight', 'Midnight'].entries()) {
  const frame = add('frame', i * 508, 0, 456, 626, 'page', {
    id: 'screen-' + i,
    text: name,
    colorMode: i ? 'night' : undefined,
    radius: 20,
  });
  const counters = new Map();
  const part = (kind, x, y, w, h, style, options) => {
    const index = (counters.get(style) ?? 0) + 1;
    counters.set(style, index);
    const label = styles.find((c) => c.id === style).name;
    return add(kind, x, y, w, h, style, {
      parent: frame.id,
      name: index === 1 ? label : label + ' ' + index,
      ...options,
    });
  };
  const text = (x, y, w, h, label, size, style, options) =>
    part('text', x, y, w, h, style, { text: label, size, align: 'left', ...options });
  text(26, 26, 390, 26, 'SOLSTICE   /   OBSERVATORY', 13, 'accent', { letterSpacing: 0.14, bold: true });
  part('rect', 26, 82, 404, 254, 'sky', { radius: 16 });
  part('ellipse', i ? 272 : 114, i ? 106 : 124, i ? 88 : 115, i ? 88 : 115, 'sun');
  for (const [x, y, s] of [
    [63, 142, 8],
    [91, 126, 5],
    [141, 152, 5],
    [190, 104, 4],
    [214, 154, 6],
    [369, 133, 4],
    [82, 182, 5],
    [168, 127, 3],
    [391, 169, 6],
  ])
    part('ellipse', i ? x : x - 10, y, s, s, 'light', { opacity: i ? 1 : 0.22 });
  function mountain(y, h, fill, pts) {
    part('compound', 26, y, 404, h, fill, { contours: [[[...pts, [1, 1], [0, 1], pts[0]]]] });
  }
  mountain(176, 143, 'ridge', [
    [0, 0.46],
    [0.18, 0.25],
    [0.38, 0.54],
    [0.59, 0.18],
    [0.77, 0.57],
    [1, 0.23],
  ]);
  mountain(197, 124, 'dark', [
    [0, 0.63],
    [0.21, 0.34],
    [0.49, 0.62],
    [0.68, 0.37],
    [0.83, 0.56],
    [1, 0.44],
  ]);
  part('rect', 26, 308, 404, 28, 'dark', { radius: 12 });
  part('ellipse', 134, 180, 108, 108, 'light');
  part('rect', 130, 231, 116, 69, 'light');
  part('rect', 130, 233, 116, 8, 'accent');
  part('rect', 176, 263, 24, 37, 'sky');
  const angle = i ? 0.65 : -0.32;
  const tube = (length, w, h, name) =>
    part(
      'rect',
      181 + Math.sin(angle) * length - w / 2,
      224 - Math.cos(angle) * length - h / 2,
      w,
      h,
      'dark',
      { angle, name },
    );
  tube(34, 13, 68, 'Telescope');
  tube(72, 21, 14, 'Lens');
  text(26, 364, 402, 60, 'A sky full of stars', 39, 'ink', { font: 'Georgia' });
  text(26, 437, 402, 36, 'Guided skywatch    /    Saturday at 20:30', 17, 'label');
  text(26, 479, 402, 32, 'Hilltop dome     ·     45 minutes', 16, 'label');
  part('button', 26, 542, 404, 54, 'cta', {
    radius: 27,
    text: 'View ' + (i ? 'daylight' : 'midnight') + ' edition   →',
    ink: '#ffffff',
    size: 17,
    to: 'screen-' + (1 - i),
    interaction: {
      action: 'navigate',
      transition: { effect: 'smart', duration: 550, easing: 'ease-in-out' },
    },
  });
}
const b = new Board({
  version: 1,
  title: 'Solstice · Color modes',
  styles,
  colorModes: [{ id: 'night', name: 'Midnight', values: night }],
  shapes,
});
process.stdout.write(JSON.stringify(b.graph(), null, 2) + '\n');
b.destroy();
