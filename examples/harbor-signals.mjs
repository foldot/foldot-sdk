// npm run build && node examples/harbor-signals.mjs --named > signals.foldot
import { Board, shape, planLayerNames } from '../dist/index.js';
const zh = process.argv.includes('--zh'),
  t = (en, cn) => (zh ? cn : en);
const shapes = [];
for (const night of [false, true]) {
  const id = night ? 'evening' : 'morning',
    x = night ? 550 : 0,
    ink = night ? '#F3F4FF' : '#182E48',
    bg = night ? '#192A46' : '#FDF9EF';
  function layer(name, kind, x, y, width, height, props) {
    shapes.push(
      shape(kind, x, y, {
        id: id + '-' + name,
        parent: id,
        z: shapes.length + 1,
        width,
        height,
        text: '',
        ink,
        ...props,
      }),
    );
  }
  shapes.push(
    shape('frame', x, 0, {
      width: 472,
      height: 468,
      id,
      fill: bg,
      text: t(night ? 'Evening' : 'Morning', night ? '傍晚' : '早晨'),
      z: shapes.length + 1,
    }),
  );
  layer('caption', 'text', 40, 29, 390, 30, {
    text: t('HARBOR  /  03', '海湾  /  03'),
    size: 16,
    bold: true,
    align: 'left',
  });
  layer('title', 'text', 40, 67, 390, 61, {
    text: t(night ? 'Evening tide' : 'Morning tide', night ? '晚潮' : '晨潮'),
    size: 39,
    bold: true,
    align: 'left',
  });
  const colors = night ? ['#BB9AFD', '#F79369', '#FFE288'] : ['#5F8EFB', '#59BEBC', '#FFB744'];
  for (let i = 0; i < 3; i++) {
    const size = night ? [64, 86, 128][i] : [128, 86, 64][i];
    const fill = colors[i];
    layer('dot' + i, 'ellipse', [110, 236, 362][i] - size / 2, 238 - size / 2, size, size, {
      fill,
      stroke: fill,
    });
  }
  layer('btn', 'button', 40, 363, 392, 62, {
    text: t(night ? 'Back to morning' : 'See evening', night ? '回到早晨' : '切换至傍晚'),
    fill: ink,
    ink: bg,
    size: 19,
    radius: 12,
    to: night ? 'morning' : 'evening',
    interaction: {
      action: 'navigate',
      transition: { effect: 'smart', duration: 850, easing: 'ease-in-out' },
    },
  });
}
const board = new Board({
  version: 1,
  title: t('Harbor signals', '海湾信号'),
  grid: 'plain',
  paper: '#E4EBEF',
  shapes,
});
if (process.argv.includes('--named')) {
  const names = planLayerNames(
    board,
    shapes.filter((s) => s.kind === 'ellipse').map((s) => s.id),
    { pattern: t('Signal {nn}', '信号 {nn}'), restartPerParent: true },
  );
  if (!names.ok) throw Error(names.reason);
  const result = names.apply();
  if (!result.ok) throw Error(result.reason);
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
