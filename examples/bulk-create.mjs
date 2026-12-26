// npm run build && node examples/bulk-create.mjs --flow > pickup.foldot
import { Board, planBulkCreate, planFlowPrototype } from '../dist/index.js';
const zh = process.argv.includes('--zh');
const text = zh
  ? '取货方式？\n自取 | 选择门店\n寄送 | 填写地址\n确认订单'
  : 'Pickup method?\nPickup | Choose a store\nDelivery | Enter address\nConfirm order';
const board = new Board({ version: 1, title: zh ? '取货方式' : 'Pickup method', grid: 'dots', shapes: [] });
if (process.argv.includes('--text')) process.stdout.write(text + '\n');
else {
  const plan = planBulkCreate(board, text, { layout: 'split-join', labelBranches: true, decision: true });
  if (!plan.ok) throw Error(plan.reason);
  if (process.argv.includes('--flow') || process.argv.includes('--screens')) {
    const result = plan.apply();
    if (!result.ok) throw Error(result.reason);
    if (process.argv.includes('--screens')) planFlowPrototype(board, result.ids[0]).apply();
  }
  process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
}
board.destroy();
