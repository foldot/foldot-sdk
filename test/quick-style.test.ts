import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { connectShapes } from '../src/connections';
import { reviewQuickLinks } from '../src/quick-link';
import { incomingConnectorStyle, type FlowLineStyle } from '../src/wire-style';
import { quickStartPort } from '../src/quick-create';
import { wireTips } from '../src/contract';
import { wirePath, wirePaint, wireEnds, connectionPort } from '../src/connector';

const a = shape('rect', 20, 20, { id: 'first', text: 'First' });
const b = shape('ellipse', 360, 20, { id: 'second', text: 'Second' });
const c = shape('diamond', 360, 280, { id: 'third', text: 'Third' });
const paint = {
  dash: 'dash-dot',
  routing: 'elbow',
  weight: 3.25,
  stroke: '#007668',
  startTip: 'circle',
  endTip: 'triangle',
} as const;
const init = (items: Shape[]) => new Board({ title: 'New branch', version: 1, shapes: items });
test('quick style with a new card validates one detached proposal and preserves the parent on undo', () => {
  const prior = { ...wire(a, b), ...paint, fromPort: 'right' as const, text: 'from the past', locked: true };
  const board = init([a, b, prior]);
  const before = board.graph();
  const line = incomingConnectorStyle(board.query(), b.id);
  assert.deepEqual(line, paint);
  assert.deepEqual(
    connectShapes(board, b.id, c, {
      ...line,
      rule: ({ weight }) => (weight === 3.25 ? 'Use a thinner line' : undefined),
    }),
    { ok: false, reason: 'Use a thinner line' },
  );
  assert.deepEqual(board.graph(), before);
  const options = {
    ...line,
    autoRoute: true,
    fromPort: 'bottom' as const,
    rule: () => {
      options.weight = 0;
      options.routing = 'straight';
      options.endTip = 'none';
      options.autoRoute = false;
      return undefined;
    },
  };
  const result = connectShapes(board, b.id, c, options);
  assert.ok(result.ok);
  assert.deepEqual(incomingConnectorStyle(board.query(), c.id), paint);
  assert.equal(result.edge.fromPort, 'bottom');
  assert.equal(result.edge.toPort, undefined);
  assert.equal(result.edge.autoRoute, true);
  assert.equal(result.edge.text, '');
  assert.ok(!result.edge.locked);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.destroy();
});
test('quick style on a return wire uses the same tips, weight, dash and route for review, validation and handoff', () => {
  for (const startTip of wireTips)
    for (const endTip of wireTips) {
      const board = init([a, b]);
      const before = board.graph();
      const style = { ...paint, startTip, endTip };
      const opts = { ...style, label: 'Return', fromPort: 'bottom' as const, toPort: 'left' as const };
      const plan = reviewQuickLinks(board, b.id).plan(a.id, opts);
      assert.ok(plan.ok);
      const expected = wirePaint(
        plan.edge,
        wirePath(
          plan.edge,
          b,
          a,
          new Map([
            [a.id, a],
            [b.id, b],
          ]),
        ),
      );
      assert.deepEqual(wireEnds(plan.edge), { startTip, endTip });
      plan.edge.weight = 21;
      plan.edge.startTip = 'bar';
      opts.endTip = 'open';
      assert.deepEqual(board.graph(), before);
      const result = plan.apply((context) => {
        for (const k of Object.keys(style) as (keyof FlowLineStyle)[]) assert.equal(context[k], style[k]);
        return undefined;
      });
      assert.ok(result.ok);
      assert.deepEqual(
        wirePaint(
          result.edge,
          wirePath(
            result.edge,
            b,
            a,
            new Map([
              [a.id, a],
              [b.id, b],
            ]),
          ),
        ),
        expected,
      );
      assert.deepEqual(incomingConnectorStyle(board.query(), a.id), style);
      const handoff = new Board(board.graph());
      assert.deepEqual(handoff.graph(), board.graph());
      board.undo();
      assert.deepEqual(board.graph(), before);
      board.destroy();
      handoff.destroy();
    }
});
test('quick style rejects invalid appearance before host calls, preview or writes', () => {
  const board = init([a, b]);
  const before = board.graph();
  let calls = 0;
  for (const bad of [
    { weight: -2 },
    { weight: NaN },
    { weight: 41 },
    { stroke: 'red' },
    { stroke: 'url(#marker)' },
    { endTip: 'constructor' },
    { startTip: null },
    { dash: 'toString' },
  ] as unknown as FlowLineStyle[]) {
    assert.equal(reviewQuickLinks(board, a.id).plan(b.id, bad).ok, false);
    const result = connectShapes(board, b.id, c, {
      ...bad,
      rule: () => {
        calls++;
        return undefined;
      },
    });
    assert.equal(result.ok, false);
  }
  assert.equal(calls, 0);
  assert.deepEqual(board.graph(), before);
  board.destroy();
});
test('quick style retargeting ignores creation options and never changes existing wire appearance', () => {
  const original = { ...wire(a, b), ...paint, text: 'Approved' };
  const board = init([a, b, c, original]);
  const before = board.graph();
  const result = connectShapes(board, a.id, c.id, {
    edgeId: original.id,
    dash: 'solid',
    weight: 12,
    stroke: '#ffffff',
    endTip: 'bar',
    routing: 'straight',
    rule: (context) => {
      for (const k of Object.keys(paint) as (keyof FlowLineStyle)[]) assert.equal(context[k], paint[k]);
      return undefined;
    },
  });
  assert.ok(result.ok);
  assert.deepEqual(incomingConnectorStyle(board.query(), c.id), paint);
  assert.equal(result.edge.text, 'Approved');
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.destroy();
});

test('quick style separates marked branches on a rotated outline and keeps ordinary or crowded ports intact', () => {
  for (const angle of [0, Math.PI / 4, Math.PI / 2, -Math.PI / 3])
    for (const side of ['left', 'right', 'top', 'bottom'] as const) {
      const origin = { ...a, width: 180, height: 150, angle };
      const point = connectionPort(origin, side);
      const edge = { ...wire(origin, b), ...paint, fromPort: side };
      const routes = new Map([[edge.id, { x: point.x, y: point.y, tx: 0, ty: 0 }]]);
      const to = { x: point.x - point.normal.y * 210, y: point.y + point.normal.x * 210 };
      const port = quickStartPort(origin, side, to, paint, [edge], routes);
      assert.equal(typeof port, 'object');
      const result = connectionPort(origin, port);
      assert.ok(Math.hypot(result.x - point.x, result.y - point.y) > 26);
      assert.ok((result.x - point.x) * (to.x - point.x) + (result.y - point.y) * (to.y - point.y) > 0);
      assert.equal(edge.fromPort, side);
      assert.equal(quickStartPort(origin, side, to, paint, [edge], new Map()), side);
      const plain = { ...edge, startTip: 'none' as const };
      assert.equal(quickStartPort(origin, side, to, plain, [plain], routes), side);
      const tiny = { ...origin, width: 8, height: 8 };
      const corner = connectionPort(tiny, side);
      routes.set(edge.id, { x: corner.x, y: corner.y, tx: 0, ty: 0 });
      assert.equal(quickStartPort(tiny, side, to, paint, [edge], routes), side);
    }
});
