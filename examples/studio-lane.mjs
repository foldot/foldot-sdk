// Build with npm run build, then run node examples/studio-lane.mjs > studio-lane.foldot
import { Board, shape, wire } from '../dist/index.js';

const zh = process.argv.includes('--zh');
const label = (en, cn) => (zh ? cn : en);
const ink = '#102339';
const frame = shape('frame', 100, 100, {
  id: 'release',
  z: 1,
  text: label('Studio   /   Release', '工作室   /   发布流程'),
  width: 596,
  height: 184,
  layout: 'grid',
  crossAlign: 'center',
  gap: 116,
  rowGap: 68,
  padding: 36,
  radius: 18,
  fill: '#ffffff',
});
const card = (id, z, text, fill) =>
  shape('rect', 0, 0, {
    id,
    z,
    parent: frame.id,
    text,
    fill,
    ink: '#ffffff',
    bold: true,
    width: 204,
    height: 112,
    size: 22,
    radius: 14,
  });
const a = card('draft', 2, label('Draft', '提交草稿'), '#284896');
const b = card('publish', 3, label('Publish', '正式发布'), '#007668');
const connection = {
  ...wire(a, b),
  id: 'review',
  z: 4,
  fromPort: 'right',
  toPort: 'left',
  autoRoute: true,
  stroke: '#236a66',
  weight: 3,
};
const title = shape('text', 100, -116, {
  id: 'title',
  z: 5,
  text: label('Add a review step', '在流程中补上评审'),
  size: 32,
  bold: true,
  width: 660,
  height: 56,
  ink,
  align: 'left',
});
const guide = shape('text', 100, -46, {
  id: 'guide',
  z: 6,
  width: 660,
  height: 84,
  size: 18,
  lineHeight: 1.55,
  text: label(
    'Select the line and choose Insert step. Name it Review.\nCheck Expand frame and insert. Undo restores the original grid.',
    '选中连线，点击 Insert step，输入「团队评审」。\n勾选 Expand frame 后插入，试试一次撤销恢复原布局。',
  ),
  ink: '#465b70',
  align: 'left',
});
const board = new Board({
  version: 1,
  title: label('Studio · Release grid', '工作室 · 自动布局'),
  paper: '#f5f7f6',
  grid: 'dots',
  shapes: [frame, a, b, connection, title, guide],
});
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
