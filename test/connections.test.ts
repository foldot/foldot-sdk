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

test('a fresh target and its wire share a history step, a rule check and a sync update', () => {
  const { board, a } = setup();
  const parent = shape('frame', 0, 300);
  board.edit([parent]);
  const peer = new Board(board.snapshot());
  const before = board.graph();
  const next = shape('diamond', 30, 20, { parent: parent.id });
  const changes: number[] = [];
  board.subscribe(() => changes.push(board.get().shapes.length));
  const result = connectShapes(board, a.id, next, {
    fromPort: { u: 0.21, v: 1 },
    autoRoute: true,
    routing: 'elbow',
    rule: (ctx) => {
      assert.equal(ctx.target.id, next.id);
      assert.deepEqual(ctx.fromPort, { u: 0.21, v: 1 });
      Object.assign(ctx.target, { text: 'Draft' });
      return rule(ctx);
    },
  });
  assert.ok(result.ok);
  assert.deepEqual(changes, [7]);
  assert.equal(result.edge.to, next.id);
  assert.equal(result.edge.routing, 'elbow');
  assert.equal(board.query({ kind: 'diamond' })[0].text, '');
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  const after = board.graph();
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
});

test('refusing a fresh target never replaces an object or leaves a disconnected card', () => {
  const { board, a, b } = setup();
  const locked = shape('frame', 0, 300, { locked: true });
  board.edit([locked]);
  const next = shape('note', 0, 720);
  const before = board.graph();
  for (const target of [
    a,
    b,
    { ...next, page: 'other' },
    { ...next, width: -10 },
    { ...next, parent: locked.id },
    { ...next, parent: 'missing' },
    { ...next, parent: a.id },
    { ...next, locked: true },
  ]) {
    assert.equal(connectShapes(board, a.id, target).ok, false);
  }
  assert.equal(connectShapes(board, a.id, next, { edgeId: b.id }).ok, false);
  assert.deepEqual(connectShapes(board, a.id, next, { rule: () => 'Not allowed' }), {
    ok: false,
    reason: 'Not allowed',
  });
  assert.deepEqual(board.graph(), before);
  board.undo();
  assert.equal(board.get().shapes.length, 4);
});

test('a new connection refuses a changed board and preserves edits made inside a rule', () => {
  const { board, a, b } = setup();
  const result = connectShapes(board, a.id, shape('rect', 230, 320), {
    rule: () => {
      board.update(b.id, { text: 'Concurrent update' });
      return undefined;
    },
  });
  assert.equal(result.ok, false);
  assert.equal(board.get().shapes.find((s) => s.id === b.id)?.text, 'Concurrent update');
  assert.equal(board.get().shapes.length, 4);
});

test('rules see the proposed route before creating a shape or changing an endpoint', () => {
  const { board, a, b, c } = setup();
  const original = board.graph();
  const seen: string[] = [];
  const permit: ConnectionRule = ({ routing }) => {
    seen.push(routing!);
    return routing === 'elbow' ? undefined : 'Use an elbow';
  };
  const fresh = shape('rect', 0, 300);
  for (const routing of [undefined, 'straight'] as const) {
    assert.deepEqual(connectShapes(board, a.id, fresh, { routing, rule: permit }), {
      ok: false,
      reason: 'Use an elbow',
    });
    assert.deepEqual(board.graph(), original);
  }
  const edge = connectShapes(board, a.id, fresh, { routing: 'elbow', rule: permit });
  assert.ok(edge.ok);
  const retarget = connectShapes(board, b.id, c.id, {
    edgeId: edge.edge.id,
    routing: 'straight',
    rule: permit,
  });
  assert.ok(retarget.ok);
  assert.equal(retarget.edge.routing, 'elbow');
  assert.deepEqual(seen, ['curve', 'straight', 'elbow', 'elbow']);
  board.destroy();
});

test('an invalid new path is rejected before calling the host or creating a card', () => {
  const { board, a } = setup();
  const original = board.graph();
  let called = false;
  const result = connectShapes(board, a.id, shape('diamond', 0, 300), {
    routing: 'spline' as never,
    rule: () => {
      called = true;
      return undefined;
    },
  });
  assert.deepEqual(result, { ok: false, reason: 'Choose a valid connector path.' });
  assert.equal(called, false);
  assert.deepEqual(board.graph(), original);
  board.destroy();
});

test('a created step and patterned wire commit together and keep the pattern when reversed', () => {
  const { board, a } = setup();
  const before = board.graph();
  const target = shape('rect', 0, 300);
  const seen: string[] = [];
  const check: ConnectionRule = ({ dash }) => {
    seen.push(dash!);
    return dash === 'dash-dot' ? undefined : 'Use the review pattern';
  };
  assert.equal(connectShapes(board, a.id, target, { rule: check }).ok, false);
  assert.deepEqual(board.graph(), before);
  const result = connectShapes(board, a.id, target, { dash: 'dash-dot', rule: check });
  assert.ok(result.ok);
  const reversed = connectShapes(board, target.id, a.id, {
    edgeId: result.edge.id,
    dash: 'dotted',
    rule: check,
  });
  assert.ok(reversed.ok);
  assert.equal(reversed.edge.dash, 'dash-dot');
  assert.deepEqual(seen, ['solid', 'dash-dot', 'dash-dot']);
  board.undo();
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.destroy();
});

test('unsupported pattern values cannot enter a connection or reach a host callback', () => {
  const { board, a, b } = setup();
  const original = board.graph();
  let calls = 0;
  for (const dash of ['unknown', 'constructor', 'toString', null, ['solid'], 0]) {
    const result = connectShapes(board, a.id, b.id, {
      dash: dash as never,
      rule: () => {
        calls++;
        return undefined;
      },
    });
    assert.deepEqual(result, { ok: false, reason: 'Choose a valid line pattern.' });
  }
  assert.equal(calls, 0);
  assert.deepEqual(board.graph(), original);
  board.destroy();
});
