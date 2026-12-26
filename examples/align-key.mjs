// npm run build && node examples/align-key.mjs --aligned > handoff.foldot
import { Board, shape, wire, planAlignment } from '../dist/index.js';
const t = (en, cn) => (process.argv.includes('--zh') ? cn : en);
const a = shape('rect', 0, 0, {
  id: 'a',
  width: 174,
  height: 128,
  text: t('Design', '设计'),
  fill: '#E7DEFF',
  ink: '#312761',
  stroke: '#E7DEFF',
  size: 21,
  radius: 15,
  bold: true,
  z: 1,
});
const b = {
  ...a,
  id: 'b',
  kind: 'diamond',
  x: 310,
  y: 87,
  fill: '#FFDB94',
  stroke: '#FFDB94',
  ink: '#633609',
  width: 218,
  height: 180,
  text: t('Review', '评审'),
  z: 2,
};
const c = {
  ...a,
  id: 'c',
  kind: 'ellipse',
  x: 665,
  y: 246,
  width: 156,
  height: 116,
  fill: '#A6E8CA',
  ink: '#104435',
  stroke: '#A6E8CA',
  z: 3,
  text: t('Deliver', '交付'),
};
const arrows = [
  { ...wire(a, b), id: 'ab', stroke: '#5753B5', weight: 3, z: 4 },
  { ...wire(b, c), id: 'bc', stroke: '#5753B5', weight: 3, z: 5 },
];
const source = new Board({
  version: 1,
  title: t('Studio handoff', '设计交付'),
  grid: 'dots',
  paper: '#FAFAF8',
  shapes: [a, b, c, ...arrows],
});

if (process.argv.includes('--aligned')) {
  const plan = planAlignment(source, ['a', 'b', 'c'], { reference: { keyId: 'b' }, vertical: 'middle' });
  if (!plan.ok) throw Error(plan.reason);
  const result = plan.apply();
  if (!result.ok) throw Error(result.reason);
}
process.stdout.write(JSON.stringify(source.graph(), null, 2) + '\n');
source.destroy();
