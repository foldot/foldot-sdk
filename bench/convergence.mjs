import { Board, shape, wire, comment, firstSheet, duplicatePage, deletePage } from '../dist/index.js';
import assert from 'node:assert/strict';
const rounds = Number(process.argv[2] ?? 20);
let state = Number(process.argv[3] ?? 123456789);
const rand = (n) => {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return Math.floor((state * n) / 4294967296);
};
const pick = (xs) => xs[rand(xs.length)];
let changes = 0,
  checks = 0;
for (let iteration = 0; iteration < rounds; iteration++) {
  // Release temporary WASM wrappers between independent documents.
  await new Promise((resolve) => setImmediate(resolve));
  if (iteration && iteration % 20 === 0) console.log({ iteration, changes, checks });
  const seed = state;
  const first = new Board({
    version: 1,
    title: 'Convergence',
    shapes: Array.from({ length: 8 }, (_, i) =>
      shape('note', i * 200, 0, { id: 'n' + i, z: i, text: 'Note ' + i }),
    ),
  });
  const boards = [first, new Board(first.snapshot()), new Board(first.snapshot())];
  try {
    for (let step = 0; step < 15; step++) {
      for (const [who, b] of boards.entries()) {
        const id = 'item' + who + '-' + step;
        const notes = b.query({ kind: 'note' }),
          a = pick(notes),
          c = pick(notes);
        const pages = b.get().pages ?? [firstSheet];
        const choice = rand(12);
        if (choice === 0) b.undo();
        else if (choice === 1) b.redo();
        else if (choice === 2 && a && notes.length > 2) b.edit([], [a.id]);
        else if (choice === 3 && a && c && a.id !== c.id && a.page === c.page) b.edit([wire(a, c)]);
        else if (choice === 4 && a) b.update(a.id, { x: rand(900), y: rand(400) });
        else if (choice === 5 && a) b.update(a.id, { text: 'Update ' + step + '-' + who });
        else if (choice === 6 && a && a.text.length) b.format(a.id, 0, 1, 'bold');
        else if (choice === 7 && a) b.edit([comment(10, 12, id, a.page ?? 'first')]);
        else if (choice === 8 && pages.length < 3 && b.get().shapes.length < 60)
          duplicatePage(b, pick(pages).id);
        else if (choice === 9 && pages.length > 1) deletePage(b, pick(pages).id);
        else
          b.edit([
            shape('note', rand(800), rand(100), {
              id,
              text: id,
              page: pages[0].id === 'first' ? undefined : pages[0].id,
            }),
          ]);
        changes++;
      }
      const snapshots = boards.map((b) => b.snapshot());
      for (let i = 0; i < 3; i++) {
        boards[i].merge(snapshots[(i + 1) % 3]);
        boards[i].merge(snapshots[(i + 2) % 3]);
        const fresh = new Board(boards[i].snapshot());
        assert.deepEqual(fresh.graph(), boards[i].graph());
        fresh.destroy();
        checks++;
      }
      assert.deepEqual(boards[0].graph(), boards[1].graph());
      assert.deepEqual(boards[1].graph(), boards[2].graph());
    }
  } catch (e) {
    console.error({
      iteration,
      seed,
      changes,
      checks,
      error: e.message.slice(0, 800),
      stack: e.stack
        .split('\n')
        .filter((s) => s.includes(' at '))
        .slice(0, 4),
    });
    process.exitCode = 1;
    break;
  } finally {
    for (const b of boards) b.destroy();
  }
}
console.log({ rounds, changes, checks });
