import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { normalizeBoardTable } from '../src/canvas-table';
import { reviewTextReplacements, replaceBoardText, searchBoard } from '../src/text-replace';

const make = (...shapes: Shape[]) => new Board({ version: 1, title: 'Press', shapes });
const note = (id: string, text: string, opts: Partial<Shape> = {}) =>
  shape('note', 0, 0, { id, text, ...opts });
test('choose one occurrence inside a formatted layer and a single table cell, undo and reopen', () => {
  const title = note('title', '🌅 one one end', {
    marks: [
      { start: 3, end: 6, format: 'bold' },
      { start: 7, end: 10, format: 'italic' },
      { start: 11, end: 14, format: 'underline' },
    ],
  });
  const table = shape('table', 0, 0, {
    table: normalizeBoardTable({ cells: { '0:column-1': 'one one', '1:column-1': 'one' } }),
  });
  const b = make(title, table);
  const before = b.graph(),
    r = reviewTextReplacements(b, 'one');
  assert.equal(r.count, 5);
  assert.equal(r.editable, 5);
  const picks = r
    .page()
    .filter((o) => (o.layer === 'title' ? o.start === 7 : o.start === 4))
    .map((o) => o.id);
  assert.equal(picks.length, 2);
  assert.deepEqual(b.graph(), before);
  assert.equal(r.apply('$& 🌊', [...picks, ...picks]), 2);
  const changed = b.query({ kind: 'note' })[0];
  assert.equal(changed.text, '🌅 one $& 🌊 end');
  assert.deepEqual(changed.marks, [
    { start: 3, end: 6, format: 'bold' },
    { start: 7, end: 12, format: 'italic' },
    { start: 13, end: 16, format: 'underline' },
  ]);
  assert.deepEqual(b.query({ kind: 'table' })[0].table!.cells, {
    '0:column-1': 'one $& 🌊',
    '1:column-1': 'one',
  });
  const after = b.graph();
  assert.deepEqual(new Board(after).graph(), after);
  b.undo();
  assert.deepEqual(b.graph(), before);
  b.redo();
  assert.deepEqual(b.graph(), after);
  b.destroy();
});
test('whole words respect Unicode letters, combining marks, punctuation and case', () => {
  const b = make(note('a', 'one ONE one_2 one2 one. 甲one one甲 one\u0301 甲 甲乙 [A]'));
  assert.equal(reviewTextReplacements(b, 'one', { wholeWord: true }).count, 3);
  assert.equal(reviewTextReplacements(b, 'one', { wholeWord: true, matchCase: true }).count, 2);
  assert.equal(reviewTextReplacements(b, '甲', { wholeWord: true }).count, 1);
  assert.equal(reviewTextReplacements(b, '[A]').count, 1);
  assert.equal(reviewTextReplacements(b, '').count, 0);
  assert.equal(reviewTextReplacements(b, 'one', { ids: [] }).count, 0);
  b.destroy();
});
test('selection includes nested layers and internal connectors, excluding external and hidden endpoints', () => {
  const f = shape('frame', 0, 0, { id: 'frame' }),
    g = shape('frame', 0, 0, { parent: f.id, id: 'g' });
  const a = note('a', 'Proof', { parent: f.id }),
    b = note('b', 'Proof', { parent: g.id }),
    c = note('outside', 'Proof'),
    hidden = note('hidden', 'Proof', { hidden: true, parent: f.id });
  const edge = (target: Shape) => ({ ...wire(a, target), text: 'Proof', id: 'wire-' + target.id });
  const board = make(f, g, a, b, c, hidden, edge(b), edge(c), edge(hidden));
  const r = reviewTextReplacements(board, 'Proof', { ids: [f.id], connectors: true });
  assert.deepEqual(
    r
      .page()
      .map((o) => o.layer)
      .sort(),
    ['a', 'b', 'wire-b'],
  );
  assert.equal(searchBoard(board.get().shapes, 'Proof').length, 3);
  assert.equal(r.apply('Ready'), 3);
  assert.equal(board.query().find((s) => s.id === 'wire-outside')?.text, 'Proof');
  assert.equal(board.query().find((s) => s.id === 'outside')?.text, 'Proof');
  assert.equal(board.query().find((s) => s.id === 'wire-b')?.text, 'Ready');
  board.destroy();
});
test('protected results and invalid or stale picks cannot partially commit a replacement', () => {
  const a = note('a', 'Proof'),
    b = note('b', 'Proof', { locked: true });
  const board = make(a, b, { ...wire(a, b), id: 'line', text: 'Proof' });
  const review = reviewTextReplacements(board, 'proof', { connectors: true }),
    before = board.graph();
  assert.equal(review.editable, 1);
  assert.equal(review.count, 3);
  assert.throws(
    () =>
      review.apply(
        'Draft',
        review.page().map((o) => o.id),
      ),
    /editable/,
  );
  assert.throws(() => review.apply('Draft', ['missing']), /editable/);
  assert.deepEqual(board.graph(), before);
  const peer = new Board(board.snapshot());
  peer.update(a.id, { text: 'Latest' });
  board.merge(peer.snapshot());
  assert.throws(() => review.apply('Draft'), /changed/);
  assert.equal(board.query().find((s) => s.id === 'a')?.text, 'Latest');
  board.destroy();
  peer.destroy();
});
test('connection rules see the final labels and endpoints, invalid parallel captions reject the whole batch', () => {
  const a = note('a', 'Proof'),
    b = note('b', 'Send');
  const first = { ...wire(a, b), text: 'Proof', id: 'first' },
    second = { ...wire(a, b), text: 'Rush', id: 'second' };
  const board = make(a, b, first, second),
    before = board.graph();
  const r = reviewTextReplacements(board, 'Proof', { connectors: true });
  assert.throws(() => r.apply('Rush'), /parallel/);
  assert.throws(() => r.apply(''), /parallel/);
  assert.throws(() => r.apply('z'.repeat(121)), /120/);
  assert.throws(
    () =>
      r.apply('Draft', undefined, ({ source, label, previous }) =>
        source.text === 'Draft' && label === 'Draft' && previous?.id === 'first' ? 'Rejected' : undefined,
      ),
    /Rejected/,
  );
  assert.deepEqual(board.graph(), before);
  assert.equal(r.apply('Sample'), 2);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.destroy();
});
test('paged matches beyond the first batch preserve offsets and empty replacements remove only selected words', () => {
  const board = make(note('a', 'x '.repeat(150)));
  const r = reviewTextReplacements(board, 'x');
  assert.equal(r.page().length, 60);
  assert.equal(r.page(120).length, 30);
  assert.equal(r.page(149, 1)[0].start, 298);
  assert.equal(r.apply('', []), 0);
  assert.equal(r.apply('', [r.page(149, 1)[0].id]), 1);
  assert.equal(board.query()[0].text, 'x '.repeat(149) + ' ');
  assert.equal(replaceBoardText(board, 'x', 'x'), 0);
  board.destroy();
});

test('equal length replacement and removal keep the remaining rich text ranges', () => {
  const b = make(
    note('rich', 'red and red', {
      marks: [
        { format: 'bold', start: 0, end: 3 },
        { format: 'italic', start: 8, end: 11 },
      ],
    }),
  );
  const original = b.graph();
  const current = () => b.get().shapes[0];
  const marks = current().marks;
  replaceBoardText(b, 'red', 'tan');
  assert.equal(current().text, 'tan and tan');
  assert.deepEqual(current().marks, marks);
  const plan = reviewTextReplacements(b, 'tan');
  plan.apply('', [plan.page()[0].id]);
  assert.equal(current().text, ' and tan');
  assert.deepEqual(current().marks, [{ format: 'italic', start: 5, end: 8 }]);
  b.undo();
  b.undo();
  assert.deepEqual(b.graph(), original);
  b.destroy();
});

test('a selected replacement synchronizes with an independent peer edit and undo keeps that edit', () => {
  const b = make(
    note('first', 'red and red', { marks: [{ format: 'bold', start: 0, end: 3 }] }),
    note('second', 'rough'),
  );
  const peer = new Board(b.snapshot());
  const r = reviewTextReplacements(b, 'red');
  r.apply('tan', [r.page()[0].id]);
  peer.update('second', { text: 'final' });
  b.merge(peer.snapshot());
  peer.merge(b.snapshot());
  assert.deepEqual(b.graph(), peer.graph());
  assert.equal(b.query().find((s) => s.id === 'first')!.text, 'tan and red');
  assert.deepEqual(b.query().find((s) => s.id === 'first')!.marks, [{ format: 'bold', start: 0, end: 3 }]);
  b.undo();
  peer.merge(b.snapshot());
  assert.equal(peer.query().find((s) => s.id === 'second')!.text, 'final');
  assert.equal(peer.query().find((s) => s.id === 'first')!.text, 'red and red');
  b.destroy();
  peer.destroy();
});
