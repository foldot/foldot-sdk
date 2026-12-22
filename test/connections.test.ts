import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, toGraph, reviewDocument } from '../src/model';
import { connectShapes, createsCycle, type ConnectionRule } from '../src/connections';

const rule: ConnectionRule = (proposal) => (createsCycle(proposal) ? 'Cycle' : undefined);
function setup() {
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id, i) => shape('note', i * 240, 0, { id }));
  const board = new Board({ version: 1, title: 'Tasks', shapes: [a, b, c, d] });
  return { board, a, b, c, d };
}
test('rules check creates, endpoint changes and reversals without adding rejected actions to history', () => {
  const { board } = setup();
  const ab = connectShapes(board, 'a', 'b', { rule });
  const bc = connectShapes(board, 'b', 'c', { rule });
  assert.ok(ab.ok && bc.ok);
  const before = board.graph();
  assert.deepEqual(connectShapes(board, 'c', 'a', { rule }), { ok: false, reason: 'Cycle' });
  assert.deepEqual(connectShapes(board, 'c', 'b', { edgeId: ab.edge.id, rule }), {
    ok: false,
    reason: 'Cycle',
  });
  assert.deepEqual(board.graph(), before);
  board.undo();
  assert.deepEqual(
    board.query({ kind: 'wire' }).map((s) => s.id),
    [ab.edge.id],
  );
  board.redo();
  board.update(bc.edge.id, { text: 'Review', routing: 'elbow', props: { port: 'north' } });
  const reversed = connectShapes(board, 'c', 'b', { edgeId: bc.edge.id, rule });
  assert.ok(reversed.ok);
  assert.equal(reversed.edge.routing, 'elbow');
  assert.equal(reversed.edge.text, 'Review');
  assert.equal(reversed.edge.props?.port, 'north');
  assert.equal(reversed.edge.id, bc.edge.id);
  assert.doesNotMatch(JSON.stringify(toGraph(reviewDocument(board.get()))), /north/);
  assert.deepEqual(new Board(board.graph()).graph(), board.graph());
});
test('a concurrent connector label survives a rewire, sync and author-specific undo', () => {
  const { board } = setup();
  const res = connectShapes(board, 'a', 'b');
  assert.ok(res.ok);
  const id = res.edge.id;
  const peer = new Board(board.snapshot());
  peer.update(id, { text: 'New label' });
  assert.ok(connectShapes(board, 'd', 'b', { edgeId: id, rule }).ok);
  peer.merge(board.snapshot());
  board.merge(peer.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.equal(board.query({ kind: 'wire' })[0].from, 'd');
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.equal(board.query({ kind: 'wire' })[0].from, 'a');
  assert.equal(board.query({ kind: 'wire' })[0].text, 'New label');
});
test('invalid inputs and a failing host rule leave the document untouched', () => {
  const { board, a, b } = setup();
  const frame = shape('frame', 0, 0, { locked: true });
  board.edit([frame, { ...a, parent: frame.id }]);
  const original = board.graph();
  for (const [from, to] of [
    ['a', 'b'],
    ['b', 'b'],
    ['b', 'missing'],
  ])
    assert.equal(connectShapes(board, from, to).ok, false);
  assert.equal(connectShapes(board, 'b', 'c', { edgeId: a.id }).ok, false);
  assert.equal(
    connectShapes(board, 'b', 'c', {
      rule(ctx) {
        Object.assign(ctx.source, { text: 'Mutated' });
        throw Error('Host error');
      },
    }).ok,
    false,
  );
  assert.deepEqual(board.graph(), original);
  const other = shape('note', 0, 0, { page: 'other' });
  assert.throws(() => wire(b, other));
});
test('cycle lookup ignores unrelated loops and a replaced edge, with only same-page wires', () => {
  const { a, b, c, d } = setup();
  const loop = [wire(a, b), wire(b, a)];
  assert.equal(createsCycle({ source: c, target: d, wires: loop }), false);
  const edge = wire(c, d);
  const e = shape('note', 0, 0, { page: 'other' }),
    f = shape('note', 400, 0, { page: 'other' });
  const board = new Board({
    version: 1,
    title: 'Two pages',
    pages: [
      { id: 'first', name: 'Tasks' },
      { id: 'other', name: 'Notes' },
    ],
    shapes: [a, b, c, d, ...loop, edge, e, f, wire(e, f)],
  });
  let count = 0;
  const result = connectShapes(board, d.id, c.id, {
    edgeId: edge.id,
    rule(ctx) {
      count = ctx.wires.length;
      return rule(ctx);
    },
  });
  assert.ok(result.ok);
  assert.equal(count, 2);
});
