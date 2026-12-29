// npm run build && node examples/museum-arrivals.mjs --arranged > museum.foldot
import { Board, shape, wire, planConnectorLabels } from '../dist/index.js';
const zh = process.argv.includes('--zh'),
  t = (en, cn) => (zh ? cn : en);
const card = (id, x, y, text, fill, z) =>
  shape('rect', x, y, {
    id,
    text,
    fill,
    stroke: fill,
    width: 214,
    height: 108,
    ink: '#102339',
    bold: true,
    radius: 14,
    size: 21,
    z,
  });
const a = card('school', 60, 50, t('School groups', '学生团'), '#DCE5FC', 1);
const b = card('adults', 60, 322, t('General entry', '普通观众'), '#FFE5BC', 2);
const c = card('west', 788, 50, t('West hall', '西展厅'), '#FFE5BC', 3);
const d = card('east', 788, 322, t('East hall', '东展厅'), '#DCE5FC', 4);
const trip = (from, to, id, stroke, text, z) => ({
  ...wire(from, to, 'curve'),
  id,
  fromPort: 'right',
  toPort: 'left',
  stroke,
  text,
  weight: 3,
  z,
});
const board = new Board({
  version: 1,
  title: t('Museum arrivals', '入馆路线'),
  grid: 'dots',
  paper: '#FFFFFF',
  shapes: [
    a,
    b,
    c,
    d,
    trip(a, d, 'blue', '#2358C6', t('Guided visit', '团体讲解'), 5),
    trip(b, c, 'orange', '#A55015', t('Self guided', '自由参观'), 6),
  ],
});
if (process.argv.includes('--arranged')) {
  const plan = planConnectorLabels(board);
  if (!plan.ok) throw Error(plan.reason);
  const result = plan.apply();
  if (!result.ok) throw Error(result.reason);
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
