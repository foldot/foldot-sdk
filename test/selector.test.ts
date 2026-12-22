import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape } from '../src/model';
import { subscribeSelector } from '../src/selector';
test('subscriptions skip irrelevant updates and report one previous value per edit including sync and undo', () => {
  const board = new Board(),
    peer = new Board(board.snapshot());
  const events: number[][] = [];
  const off = subscribeSelector(
    board,
    (d) => d.shapes.length,
    (n, old) => events.push([old, n]),
  );
  const a = shape('note', 0, 0),
    b = shape('text', 0, 0);
  board.edit([a, b]);
  board.update(a.id, { x: 1 });
  board.undo();
  board.undo();
  board.redo();
  peer.edit([shape('rect', 0, 0)]);
  board.merge(peer.snapshot());
  off();
  board.edit([], [a.id]);
  assert.deepEqual(events, [
    [0, 2],
    [2, 0],
    [0, 2],
    [2, 3],
  ]);
});
test('derived lists use custom equality and independent caches on two boards', () => {
  const item = shape('text', 0, 0, { text: 'Hello' });
  const board = new Board({ version: 1, title: 'Host', shapes: [item] }),
    other = new Board(board.snapshot());
  const seen: string[] = [];
  const read = (source: Board) =>
    subscribeSelector(
      source,
      (doc) => doc.shapes.map((s) => s.text),
      (next, prev) => seen.push(prev[0] + ' -> ' + next[0]),
      (a, b) => a.length === b.length && a.every((v, i) => v === b[i]),
    );
  const first = read(board),
    second = read(other);
  board.update(item.id, { x: 30 });
  other.update(item.id, { text: 'Other' });
  board.update(item.id, { text: 'Edited' });
  first();
  second();
  assert.deepEqual(seen, ['Hello -> Other', 'Hello -> Edited']);
});
