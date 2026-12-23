// Run npm run build, then node examples/release-stack.mjs > release-stack.foldot
import { Board, shape, wire } from '../dist/index.js';

const zh = process.argv.includes('--zh');
const crowded = process.argv.includes('--neighbor');
const label = (en, cn) => (zh ? cn : en);
const ink = '#102339';
const boardFrame = shape('frame', 0, 0, {
  id: 'workspace',
  text: label('Editorial studio', '内容工作室'),
  fill: '#ffffff',
  width: 728,
  height: 456,
  z: 1,
  layout: 'vertical',
  padding: 32,
  gap: 36,
  radius: 16,
});
const title = shape('text', 0, 0, {
  id: 'title',
  z: 2,
  parent: boardFrame.id,
  width: 664,
  height: 38,
  size: 28,
  bold: true,
  ink,
  align: 'left',
  text: label('Release workflow', '发布流程'),
});
const section = shape('frame', 0, 0, {
  id: 'section',
  z: 3,
  parent: boardFrame.id,
  width: 664,
  height: 254,
  fill: '#e5efee',
  text: label('Production', '制作区'),
  layout: 'vertical',
  insets: { left: 32, right: 32, top: 52, bottom: 22 },
  radius: 12,
});
const grid = shape('frame', 0, 0, {
  id: 'release',
  z: 4,
  parent: section.id,
  width: 600,
  height: 180,
  text: label('Review lane', '评审环节'),
  layout: 'grid',
  padding: 36,
  gap: 120,
  rowGap: 64,
  radius: 12,
  fill: '#ffffff',
});
const card = (id, z, text, fill) =>
  shape('rect', 0, 0, {
    id,
    z,
    parent: grid.id,
    width: 204,
    height: 108,
    fill,
    ink: '#ffffff',
    bold: true,
    size: 22,
    radius: 12,
    text,
  });
const draft = card('draft', 5, label('Draft', '提交草稿'), '#284896');
const publish = card('publish', 6, label('Publish', '正式发布'), '#007668');
const route = {
  ...wire(draft, publish),
  id: 'review',
  z: 7,
  autoRoute: true,
  fromPort: 'right',
  toPort: 'left',
  stroke: '#236a66',
  weight: 3,
};
const guide = shape('text', 0, 0, {
  id: 'guide',
  z: 8,
  parent: boardFrame.id,
  width: 664,
  height: 28,
  size: 15,
  ink: '#465b70',
  align: 'left',
  text: label(
    'Select the line and choose Insert step. Name it Review and expand all three frames.',
    '选中连线，点击 Insert step，输入「团队评审」。核对三层画框的尺寸后确认扩展。',
  ),
});
const calendar = shape('rect', 0, 504, {
  id: 'calendar',
  z: 9,
  width: 728,
  height: 96,
  radius: 12,
  size: 22,
  bold: true,
  fill: '#FFE9B9',
  ink: '#67451A',
  text: label('Publication calendar', '发布日历'),
});
if (crowded)
  guide.text = label(
    'Insert Review on the line. Move the frame up to leave the calendar in place.',
    '在连线上插入「团队评审」。选择向上移动画框，保留发布日历的位置。',
  );
const board = new Board({
  version: 1,
  title: label('Editorial studio · Nested frames', '内容工作室 · 嵌套画框'),
  paper: '#f5f7f6',
  grid: 'dots',
  shapes: [boardFrame, title, section, grid, draft, publish, route, guide, ...(crowded ? [calendar] : [])],
});
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
