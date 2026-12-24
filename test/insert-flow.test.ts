import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { comment } from '../src/comments';
import { projectScene, commentLocation } from '../src/projection';
import { connectorFlowCandidates, planConnectorFlow } from '../src/insert-flow';
import { planFlowPrototype, reviewPrototype } from '../src/storyboard';
import { diagramPaths } from '../src/connector';
import { createsCycle } from '../src/connections';
import { presentationDocument, prototypeFlow } from '../src/presentation';

const get = (b: Board, id: string) => b.query().find((s) => s.id === id)!;
const choices = (b: Board) => connectorFlowCandidates(b.query(), get(b, 'main'));
const points = (b: Board) => new Map(projectScene(b.query()).map((s) => [s.id, s]));
function studio(mode = 'fork') {
  const card = (id: string, x: number, y: number, z: number) =>
    shape('rect', x, y, { id, z, width: 160, height: 100, text: id, fill: '#ecadc8', bold: true });
  const a = card('order', 0, 0, 1),
    b = card('sent', 1080, 0, 2);
  const start = card('review', 240, 500, 3),
    left = card('post', 520, 380, 4),
    right = card('rush', 520, 620, 5);
  const link = (from: Shape, to: Shape, id: string, z: number) => ({
    ...wire(from, to),
    id,
    text: id,
    z,
    stroke: '#113355',
    weight: 3,
    autoRoute: true,
  });
  const main = {
    ...link(a, b, 'main', 6),
    text: 'Pack',
    fromPort: 'right' as const,
    dash: 'dash-dot' as const,
    endTip: 'arrow' as const,
  };
  const pin = {
    ...comment(0, 0, 'Internal discussion'),
    ...commentLocation({ x: right.x + 20, y: right.y + 30 }, right),
    id: 'pin',
    z: 20,
  };
  const items = [
    a,
    b,
    start,
    left,
    right,
    main,
    pin,
    link(start, left, 'standard', 7),
    link(mode === 'fork' ? start : left, right, 'express', 8),
  ];
  if (mode === 'cycle') items.push(link(right, start, 'repeat', 9));
  if (mode === 'loop') items.push(link(left, start, 'again', 9));
  if (mode === 'join') items.push(link(start, right, 'shortcut', 9));
  return new Board({ version: 1, title: 'Studio', shapes: items });
}

test('joining a fork preserves original edges, relative placement, pins, both exits and one undo', () => {
  const board = studio(),
    peer = new Board(board.snapshot()),
    before = board.graph();
  assert.deepEqual(choices(board), [
    {
      ids: ['review', 'post', 'rush'],
      entries: ['review'],
      exits: ['post', 'rush'],
      wires: ['standard', 'express'],
      canMove: true,
    },
  ]);
  const original = points(board);
  const plan = planConnectorFlow(board, 'main', { entryId: 'review' });
  assert.ok(plan.ok);
  assert.deepEqual(board.graph(), before);
  assert.equal(board.canUndo(), false);
  assert.equal(plan.incoming.id, 'main');
  assert.equal(plan.incoming.text, 'Pack');
  assert.equal(plan.incoming.to, 'review');
  assert.equal(plan.incoming.fromPort, 'right');
  assert.deepEqual(
    plan.outgoing.map((w) => [w.from, w.to, w.dash, w.endTip, w.text]),
    [
      ['post', 'sent', 'dash-dot', 'arrow', ''],
      ['rush', 'sent', 'dash-dot', 'arrow', ''],
    ],
  );
  const svg = plan.previewSVG();
  assert.ok(svg.includes('rush'));
  assert.doesNotMatch(svg, /Internal discussion/);
  const cards = structuredClone(plan.cards);
  plan.cards[0].text = 'Tampered';
  plan.incoming.to = 'sent';
  plan.outgoing[0].from = 'review';
  assert.ok(plan.apply().ok);
  const after = board.graph(),
    next = points(board);
  const paths = diagramPaths(board.query({ kind: 'wire' }), next);
  assert.equal(paths.size, 5);
  for (const p of paths.values()) assert.ok(svg.includes('d="' + p.d + '"'), p.d);
  for (const id of ['standard', 'express', 'pin', 'order', 'sent'])
    assert.deepEqual(
      get(board, id),
      original.get(id)?.kind === 'comment' ? peer.query().find((s) => s.id === id) : original.get(id),
    );
  for (const item of cards) assert.deepEqual(get(board, item.id), item);
  assert.equal(next.get('pin')!.x, next.get('rush')!.x + 20);
  assert.equal(next.get('pin')!.y, next.get('rush')!.y + 30);
  assert.equal(next.get('rush')!.y - next.get('post')!.y, 240);
  assert.equal(after.entities.length, before.entities.length + 2);
  assert.deepEqual(choices(board), []);
  assert.deepEqual(new Board(after).graph(), after);
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), after);
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
  assert.equal(plan.apply().ok, false);
});

test('one selected end reconnects while the other ends its own path', () => {
  const board = studio();
  const plan = planConnectorFlow(board, 'main', { entryId: 'review', exitId: 'post', keepPosition: true });
  assert.ok(plan.ok);
  const before = board.query().filter((s) => s.kind !== 'wire');
  assert.equal(plan.outgoing.length, 1);
  assert.ok(plan.apply().ok);
  assert.deepEqual(
    board.query().filter((s) => s.kind !== 'wire'),
    before,
  );
  const generated = planFlowPrototype(board, 'order');
  const frames = generated.apply();
  assert.equal(frames.length, 5);
  assert.equal(reviewPrototype(board, frames[0]).count, 0);
  assert.equal(prototypeFlow(board.query(), frames[0])?.screens.length, 5);
  const buttons = (id: string) =>
    board
      .query({ parent: frames[generated.sources.indexOf(id)] })
      .filter((s) => s.kind === 'button')
      .map((s) => s.text);
  assert.deepEqual(buttons('review'), ['standard', 'express']);
  assert.deepEqual(buttons('rush'), ['Restart']);
  assert.deepEqual(buttons('post'), ['sent']);
  const presentation = presentationDocument(board.get(), undefined, frames[0], 'flow');
  assert.doesNotMatch(JSON.stringify(presentation.data), /Internal discussion|sourceNote|storySlot/);
});

test('a cycle requires an explicit return and supports any entry that reaches all cards', () => {
  const board = studio('cycle');
  const [candidate] = choices(board);
  assert.deepEqual(candidate.entries, ['review', 'post', 'rush']);
  assert.deepEqual(candidate.exits, []);
  assert.equal(planConnectorFlow(board, 'main', { entryId: 'rush' }).ok, false);
  assert.equal(planConnectorFlow(board, 'main', { entryId: 'rush', exitId: 'order' }).ok, false);
  const original = board.graph();
  const plan = planConnectorFlow(board, 'main', { entryId: 'post', exitId: 'rush', percent: 42 });
  assert.ok(plan.ok && plan.apply().ok);
  assert.equal(get(board, 'repeat').to, 'review');
  assert.equal(get(board, 'main').to, 'post');
  assert.deepEqual(planFlowPrototype(board, 'order').sources.sort(), [
    'order',
    'post',
    'review',
    'rush',
    'sent',
  ]);
  board.undo();
  assert.deepEqual(board.graph(), original);
  const loop = studio('loop');
  assert.deepEqual(choices(loop)[0].entries, ['review', 'post']);
  assert.deepEqual(choices(loop)[0].exits, ['rush']);
  assert.equal(planConnectorFlow(loop, 'main', { entryId: 'rush' }).ok, false);
});
test('a join and parallel edges keep one exit and preserve the original internal graph', () => {
  const b = studio('join');
  b.edit([{ ...wire(get(b, 'review'), get(b, 'post')), text: 'Other choice', id: 'other' }]);
  const p = planConnectorFlow(b, 'main', { entryId: 'review' });
  assert.ok(p.ok);
  assert.equal(p.outgoing.length, 1);
  assert.ok(p.apply().ok);
  const plan = planFlowPrototype(b, 'order');
  assert.equal(plan.sources.length, 5);
  const frames = plan.apply();
  assert.equal(b.query({ parent: frames[1] }).filter((s) => s.kind === 'button').length, 3);
});

test('incomplete components and direct or hidden references cannot be silently pulled into the target', () => {
  for (const patch of [
    { hidden: true },
    { locked: true },
    { group: 'art' },
    { to: 'sent' },
    { library: true },
  ]) {
    const b = studio();
    b.update('rush', patch);
    const old = b.graph();
    assert.deepEqual(choices(b), []);
    assert.equal(planConnectorFlow(b, 'main', { entryId: 'review' }).ok, false);
    assert.deepEqual(b.graph(), old);
  }
  for (const change of [{ hidden: true }, { locked: true }, { to: 'order' }]) {
    const b = studio();
    b.update('express', change);
    assert.deepEqual(choices(b), []);
  }
  const b = studio();
  b.update('standard', { from: 'post', to: 'review' });
  b.update('express', { from: 'rush', to: 'review' });
  assert.deepEqual(choices(b), []);
  for (const percent of [0, 99, NaN])
    assert.equal(planConnectorFlow(studio(), 'main', { entryId: 'review', percent }).ok, false);
});

test('a host checks every changed link against the full proposal and can reject the final exit atomically', () => {
  const b = studio(),
    old = b.graph(),
    calls: string[] = [];
  const plan = planConnectorFlow(b, 'main', {
    entryId: 'review',
    rule: (c) => {
      assert.equal(c.wires.length, 4);
      assert.equal(createsCycle(c), false);
      calls.push(c.source.id);
      if (c.source.id === 'rush') return 'Courier disabled';
    },
  });
  assert.ok(plan.ok);
  assert.deepEqual(calls, []);
  assert.deepEqual(plan.apply(), { ok: false, reason: 'Courier disabled' });
  assert.deepEqual(calls, ['order', 'post', 'rush']);
  assert.deepEqual(b.graph(), old);
  assert.equal(b.canUndo(), false);
  const stale = planConnectorFlow(b, 'main', { entryId: 'review' });
  assert.ok(stale.ok);
  const peer = new Board(b.snapshot());
  peer.update('rush', { text: 'Courier' });
  b.merge(peer.snapshot());
  assert.equal(stale.apply().ok, false);
  assert.equal(get(b, 'rush').text, 'Courier');
  assert.equal(get(b, 'main').to, 'sent');
});

test('an auto-layout group stays in place and a free frame can receive the entire group without coordinate drift', () => {
  for (const layout of ['free', 'grid'] as const) {
    const b = studio();
    const frame = shape('frame', 120, 90, { id: 'work', width: 1400, height: 520, layout });
    b.edit([frame, ...['order', 'sent'].map((id) => ({ ...get(b, id), parent: 'work', y: 190 }))]);
    const before = points(b),
      original = b.graph();
    const p = planConnectorFlow(b, 'main', { entryId: 'review' });
    assert.ok(p.ok);
    assert.equal(p.keepPosition, layout === 'grid');
    if (layout === 'grid')
      assert.equal(planConnectorFlow(b, 'main', { entryId: 'review', keepPosition: false }).ok, false);
    assert.ok(p.apply().ok);
    for (const s of p.cards) {
      const node = points(b).get(s.id)!;
      if (layout === 'grid') assert.deepEqual(node, before.get(s.id));
      else {
        assert.equal(node.parent, 'work');
        assert.equal(node.x, s.x + 120);
        assert.equal(node.y, s.y + 90);
      }
    }
    b.undo();
    assert.deepEqual(b.graph(), original);
  }
});
