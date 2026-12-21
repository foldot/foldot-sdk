import { Board, shape } from '../dist/index.js';
import assert from 'node:assert/strict';
import { setImmediate as yieldTurn } from 'node:timers/promises';

const count = Number(process.argv[2] ?? 2000);
const writer = new Board({
  title: 'Merge load',
  version: 1,
  shapes: Array.from({ length: 32 }, (_, i) => shape('note', 0, i * 50, { id: 'n' + i, text: 'Hello' })),
});
const reader = new Board(writer.snapshot());
const stop = writer.onLocal((bytes) => reader.merge(bytes));
try {
  for (let i = 1; i <= count; i++) {
    writer.update('n' + (i % 32), { x: i, text: 'Title ' + i });
    if (i % 10 === 0) await yieldTurn();
    if (i % 250 === 0 || i === count) {
      assert.deepEqual(reader.graph(), writer.graph());
      global.gc?.();
      await yieldTurn();
      global.gc?.();
      await yieldTurn();
      const { rss, external, heapUsed } = process.memoryUsage();
      const mib = (n) => Math.round(n / 104857.6) / 10;
      console.log({ merges: i, rssMiB: mib(rss), externalMiB: mib(external), heapMiB: mib(heapUsed) });
    }
  }
} finally {
  stop();
  reader.destroy();
  writer.destroy();
}
