// npm run build && node examples/gallery-check.mjs --decision > gallery.foldot
import { Board, changeShapes, shape, wire } from '../dist/index.js';
const zh = process.argv.includes('--zh');
const t = (en, cn) => (zh ? cn : en);
function card(id, z, x, y, fill, text) {
  return shape('note', x, y, {
    id,
    z,
    width: 176,
    height: 176,
    fill,
    ink: '#132C40',
    bold: true,
    size: 23,
    text,
  });
}
const hang = card('hang', 1, 0, 118, '#B9DDFE', t('Hang work', '挂画'));
const check = card('check', 2, 308, 118, '#FFE394', t('Level?', '挂正了？'));
const open = card('open', 3, 674, 0, '#92E5C7', t('Open doors', '开门迎客'));
const adjust = card('adjust', 4, 674, 236, '#FFBDB0', t('Adjust', '调整位置'));
function edge(id, z, a, b, label) {
  return {
    ...wire(a, b, 'curve'),
    id,
    z,
    text: label,
    fromPort: 'right',
    toPort: 'left',
    autoRoute: true,
    stroke: '#445970',
    weight: 2,
  };
}
const board = new Board({
  version: 1,
  title: t('Gallery check', '画展开幕'),
  grid: 'dots',
  paper: '#F5F7F6',
  shapes: [
    hang,
    check,
    open,
    adjust,
    edge('inspection', 5, hang, check, t('Check', '检查')),
    edge('ready', 6, check, open, t('Yes', '是')),
    edge('retry', 7, check, adjust, t('No', '否')),
    shape('comment', 0, 0, {
      id: 'reminder',
      z: 8,
      anchor: 'check',
      pin: { u: 0.88, v: 0.11 },
      text: t('Check the center line with the artist.', '请和艺术家一起确认中心线。'),
    }),
  ],
});
if (process.argv.includes('--decision')) {
  const changed = changeShapes(board, ['check'], 'diamond');
  if (!changed.ok) throw Error(changed.reason);
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
