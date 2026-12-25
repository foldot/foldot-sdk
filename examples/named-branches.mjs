// npm run build && node examples/named-branches.mjs --linked > decision.foldot
import { Board, connectShapes, shape } from '../dist/index.js';
const zh = process.argv.includes('--zh');
const t = (en, cn) => (zh ? cn : en);
const paint = {
  width: 194,
  height: 140,
  fill: '#245FC6',
  stroke: '#245FC6',
  ink: '#FFFFFF',
  size: 19,
  bold: true,
};
const source = shape('diamond', 0, 0, { ...paint, id: 'review', z: 1, text: t('Ready?', '样品合格？') });
const board = new Board({
  version: 1,
  title: t('Print review', '打样评审'),
  grid: 'dots',
  paper: '#F8FAFC',
  shapes: [source],
});
if (process.argv.includes('--linked')) {
  const branches = [
    ['print', 'rect', t('Yes', '通过'), t('Print', '印刷')],
    ['revise', 'ellipse', t('No', '退回'), t('Revise', '修改')],
  ];
  for (const [i, [id, kind, label, text]] of branches.entries()) {
    const step = shape(kind, 274, i * 164, { ...paint, id, text, z: i + 2 });
    const result = connectShapes(board, source.id, step, {
      label,
      fromPort: 'right',
      autoRoute: true,
      rule: ({ label: choice }) => (choice ? undefined : 'Give each branch a name.'),
    });
    if (!result.ok) throw Error(result.reason);
  }
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
