// node examples/print-branches.mjs --connected | node examples/edit-choices.mjs > updated.foldot
import { readFileSync } from 'node:fs';
import { Board, planFlowChoices, planFlowPrototype, reviewPrototype } from '../dist/index.js';

const board = new Board(JSON.parse(readFileSync(0, 'utf8')));
const [first] = planFlowPrototype(board, 'choice').apply();
if (!process.argv.includes('--initial')) {
  const snapshot = planFlowChoices(board, 'choice');
  if (!snapshot.ok) throw Error(snapshot.reason);
  const rush = snapshot.choices.find((item) => item.target === 'rush');
  const standard = snapshot.choices.find((item) => item.target === 'standard');
  if (!rush || !standard || snapshot.choices.length !== 2)
    throw Error('Use the connected print desk example.');
  const zh = process.argv.includes('--zh');
  const proposal = planFlowChoices(board, 'choice', {
    choices: [
      { ...rush, label: zh ? '当日' : 'Same day' },
      { ...standard, label: zh ? '三天内' : 'In three days' },
    ],
  });
  if (!proposal.ok) throw Error(proposal.reason);
  const saved = proposal.apply();
  if (!saved.ok) throw Error(saved.reason);
  const review = reviewPrototype(board, first);
  if (review.changes.some((c) => c.kept)) throw Error('Check the customized controls before updating.');
  review.apply();
}
process.stdout.write(JSON.stringify(board.graph(), null, 2) + '\n');
board.destroy();
