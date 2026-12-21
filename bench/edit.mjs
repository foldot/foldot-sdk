import { Board, shape } from '../dist/index.js';
import assert from 'node:assert/strict';
const count = Number(process.argv[2] ?? 2000);
const mode = process.argv[3] ?? 'plain';
if (!['plain', 'style', 'component'].includes(mode)) throw Error('Expected plain, style or component');
const board = new Board({
  ...(mode === 'style' ? { styles: [{ id: 'mint', name: 'Mint', fill: '#ddffaa' }] } : {}),
  version: 1,
  title: 'bench',
  shapes: Array.from({ length: count }, (_, i) =>
    shape('note', i * 2, i % 40, {
      id: 'n' + i,
      z: i,
      text: 'Item ' + i,
      ...(mode === 'style' ? { style: 'mint' } : {}),
      ...(mode === 'component' && i > 0 && i % 4 === 0 ? { instanceOf: 'n0' } : {}),
    }),
  ),
});
for (const [label, run] of [
  ['move', (i) => board.update('n0', { x: i + 10 })],
  [
    'batch',
    (i) =>
      board.edit(
        board
          .get()
          .shapes.slice(0, 100)
          .map((s) => ({ ...s, y: i + 20 })),
      ),
  ],
  ['undo', () => board.undo()],
]) {
  const samples = [];
  for (let i = 0; i < 12; i++) {
    const start = performance.now();
    run(i);
    samples.push(performance.now() - start);
  }
  console.log({ mode, count, label, medianMs: Number(samples.sort((a, b) => a - b)[6].toFixed(2)) });
}
const copy = new Board(board.snapshot());
assert.deepEqual(copy.get(), board.get());
copy.destroy();
board.destroy();
