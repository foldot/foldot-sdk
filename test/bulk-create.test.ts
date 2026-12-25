import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Board, shape, wire, firstSheet, type Shape } from '../src/model';
import { planBulkCreate, type BulkCreateOptions } from '../src/bulk-create';
import { planFlowPrototype } from '../src/storyboard';
import { presentationDocument } from '../src/presentation';
import { projectScene, vector } from '../src/scene';
const fresh = (shapes: Shape[] = []) =>
  new Board({ version: 1, title: 'Pickup method', grid: 'dots', shapes });
const demo = 'Pickup method?\nPickup | Choose a store\nDelivery | Enter address\nConfirm order';
const decision = { layout: 'split-join', decision: true, labelBranches: true } as const;
function preview(b: Board, text = demo, options: BulkCreateOptions = decision) {
  const p = planBulkCreate(b, text, options);
  assert.ok(p.ok, p.ok ? '' : p.reason);
  return p;
}
test('bulk create previews and commits a decision with named choices, preserving one undo across graph and prototype', () => {
  const board = fresh(),
    before = board.graph(),
    plan = preview(board);
  assert.equal(board.canUndo(), false);
  assert.deepEqual(board.graph(), before);
  assert.equal(plan.wires.length, 4);
  assert.deepEqual(
    plan.cards.map((s) => s.kind),
    ['diamond', 'note', 'note', 'note'],
  );
  assert.deepEqual(
    plan.cards.map((s) => s.text),
    ['Pickup method?', 'Choose a store', 'Enter address', 'Confirm order'],
  );
  assert.deepEqual(
    plan.wires.map((s) => s.text),
    ['Pickup', 'Delivery', '', ''],
  );
  assert.equal(new Set([...plan.cards, ...plan.wires].map((s) => s.z)).size, 8);
  const [start, a, b, end] = plan.cards;
  assert.deepEqual(
    plan.wires.map((s) => [s.from, s.to]),
    [
      [start.id, a.id],
      [start.id, b.id],
      [a.id, end.id],
      [b.id, end.id],
    ],
  );
  assert.ok(plan.wires.every((s) => s.autoRoute && s.routing === 'curve'));
  assert.ok(start.y === end.y && start.y === (a.y + b.y) / 2);
  const image = plan.previewSVG();
  assert.match(image.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), /Choose a store/);
  const result = plan.apply();
  assert.ok(result.ok);
  assert.deepEqual(
    result.ids,
    plan.cards.map((c) => c.id),
  );
  const saved = board.graph();
  assert.deepEqual(new Board(saved).graph(), saved);
  assert.equal(vector(projectScene(board.query())).svg, image);
  assert.equal(plan.apply().ok, false);
  const screens = planFlowPrototype(board, start.id).apply();
  assert.equal(screens.length, 4);
  const graph = board.graph();
  assert.equal(graph.relations.filter((r) => r.kind === 'sourceWire').length, 4);
  assert.equal(graph.relations.filter((r) => r.kind === 'sourceNote').length, 4);
  assert.doesNotMatch(
    JSON.stringify(presentationDocument(board.get())),
    /sourceWire|sourceNote|choiceSource/,
  );
  board.undo();
  assert.deepEqual(board.graph(), saved);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), saved);
});
test('bulk create reads CRLF, paragraphs and tab-separated cells, skips empties and only removes markers by request', () => {
  const board = fresh();
  const read = (text: string, options: BulkCreateOptions = {}) =>
    preview(board, text, options).cards.map((s) => s.text);
  assert.deepEqual(read('  First\r\n第二个\n \n- 3. Plan\rLast '), ['First', '第二个', '- 3. Plan', 'Last']);
  assert.deepEqual(read('Phase I\n• Design\r\n \r\nPhase II\nBuild', { split: 'paragraphs' }), [
    'Phase I\n• Design',
    'Phase II\nBuild',
  ]);
  assert.deepEqual(read('A\tB\t\n  \tC\tD', { split: 'cells' }), ['A', 'B', 'C', 'D']);
  assert.deepEqual(read('1. Name\n2) 署名\n• 3. test\n3.14\n-2°C\n- tags', { removeMarkers: true }), [
    'Name',
    '署名',
    '3. test',
    '3.14',
    '-2°C',
    'tags',
  ]);
  assert.deepEqual(read('A | B\n<svg> & «☀️»\n\nA | B'), ['A | B', '<svg> & «☀️»', 'A | B']);
  assert.deepEqual(read('A|B\nC|D\nE|F', { layout: 'branch', labelBranches: true }), ['A|B', 'D', 'F']);
  assert.deepEqual(read('A|B\nC|D\nE|F', { layout: 'merge', labelBranches: true }), ['B', 'D', 'E|F']);
});
test('bulk create positions rows, columns and wrapped sequences in reading order and fits labels on diagram shapes', () => {
  const b = fresh();
  const list = 'One\nTwo\nThree\nFour\nFive';
  for (const layout of ['row', 'column', 'grid', 'chain'] as const) {
    const { cards: c, wires } = preview(b, list, {
      kind: 'ellipse',
      layout,
      columns: 3,
      fill: '#171717',
      routing: 'straight',
    });
    assert.ok(c.every((card) => card.fitText && card.ink === '#ffffff'));
    if (layout === 'column') assert.ok(c.every((card) => card.x === c[0].x));
    else if (layout === 'row') assert.ok(c.every((card) => card.y === c[0].y));
    else {
      assert.equal(c[3].x, c[layout === 'chain' ? 2 : 0].x);
      assert.ok(c[3].y > c[2].y);
    }
    assert.equal(wires.length, layout === 'chain' ? 4 : 0);
    assert.ok(
      wires.every(
        (s, i) => s.routing === 'straight' && !s.autoRoute && s.from === c[i].id && s.to === c[i + 1].id,
      ),
    );
  }
  const merge = preview(b, 'A | Draft\nB | Copy\nDone', {
    layout: 'merge',
    labelBranches: true,
    routing: 'elbow',
  });
  assert.ok(merge.wires.every((s) => s.routing === 'elbow' && s.to === merge.cards[2].id));
  assert.deepEqual(
    merge.wires.map((s) => s.text),
    ['A', 'B'],
  );
});
test('bulk create reserves space beside rotated objects on the requested page and never moves existing layers', () => {
  const frame = shape('frame', -72, -32, { id: 'frame', page: 'other', width: 150, height: 190 });
  const source = shape('rect', 104, 0, {
    id: 's',
    page: 'other',
    parent: 'frame',
    angle: Math.PI / 4,
    locked: true,
  });
  const b = new Board({
    version: 1,
    title: 'Pages',
    pages: [firstSheet, { id: 'other', name: 'Other' }],
    shapes: [frame, source, shape('note', 0, 0, { id: 'hidden', hidden: true })],
  });
  const before = b.graph();
  const p = preview(b, 'A\nB', { page: 'other', layout: 'chain' });
  assert.ok(p.moved);
  assert.ok(p.cards[0].x >= frame.x + frame.width + 24);
  assert.ok(p.cards.every((c) => c.page === 'other') && p.wires[0].page === 'other');
  assert.ok(!preview(b, 'A\nB', { layout: 'chain' }).moved);
  assert.ok(p.apply().ok);
  assert.ok(
    before.entities.every(
      (old) => JSON.stringify(b.graph().entities.find((e) => e.id === old.id)) === JSON.stringify(old),
    ),
  );
  b.undo();
  assert.deepEqual(b.graph(), before);
});
test('bulk create checks rules only on confirmation and rejects a whole batch on veto, throw or peer edit', () => {
  const a = shape('rect', 0, 0),
    b = shape('rect', 500, 0);
  const board = fresh([a, b, wire(a, b)]);
  const initial = board.graph();
  const seen: string[] = [];
  const p = preview(board, demo, {
    ...decision,
    rule: (ctx) => {
      seen.push(ctx.label ?? '');
      assert.equal(ctx.wires.length, 4);
      return ctx.label === 'Delivery' ? 'Closed' : undefined;
    },
  });
  assert.deepEqual(seen, []);
  assert.deepEqual(p.apply(), { ok: false, reason: 'Closed' });
  assert.deepEqual(seen, ['Pickup', 'Delivery']);
  assert.deepEqual(board.graph(), initial);
  assert.equal(
    preview(board, demo, {
      ...decision,
      rule: () => {
        throw Error();
      },
    }).apply().ok,
    false,
  );
  assert.deepEqual(board.graph(), initial);
  assert.equal(board.canUndo(), false);
  const stale = preview(board, demo, {
    ...decision,
    rule: () => {
      board.update(a.id, { text: 'Peer' });
      return undefined;
    },
  });
  assert.equal(stale.apply().ok, false);
  assert.equal(board.query().length, 3);
});
test('bulk create preserves peer work on refresh and undo and isolates the editable preview', () => {
  const board = fresh(),
    peer = new Board(board.snapshot());
  const stale = preview(board);
  peer.edit([shape('note', 0, 0, { id: 'peer', text: 'Keep' })]);
  board.merge(peer.snapshot());
  const previous = board.graph();
  assert.equal(stale.apply().ok, false);
  const p = preview(board);
  p.cards[1].text = 'Preview only';
  p.wires[0].text = 'Preview only';
  assert.ok(p.apply().ok);
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.doesNotMatch(JSON.stringify(board.graph()), /Preview only/);
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), previous);
  assert.deepEqual(peer.graph(), previous);
});
test('bulk create fails invalid input atomically and accepts exactly 500 cards', () => {
  const b = fresh(),
    before = b.graph();
  for (const [source, opts] of [
    ['', {}],
    [' \n\t', {}],
    ['x'.repeat(257), {}],
    ['x\n'.repeat(501), {}],
    ['a', { layout: 'chain' }],
    ['a\nb', { layout: 'branch' }],
    ['a\nb\nc', decision],
    ['a\nTitle | \nb\nc', decision],
    ['a\n' + 'x'.repeat(26) + '| Part\nb\nc', decision],
    [demo, { page: 'missing' }],
    [demo, { kind: 'wire' }],
    [demo, { layout: 'bad' }],
    [demo, { fill: 'red' }],
    [demo, { columns: 0 }],
    [demo, { columns: 2.5 }],
    [demo, { center: { x: NaN, y: 0 } }],
  ] as [string, BulkCreateOptions][]) {
    assert.equal(planBulkCreate(b, source, opts).ok, false);
  }
  assert.deepEqual(b.graph(), before);
  const p = preview(b, 'x\n'.repeat(500), {});
  assert.equal(p.cards.length, 500);
  assert.ok(p.apply().ok);
  assert.equal(b.query().length, 500);
  b.undo();
  assert.deepEqual(b.graph(), before);
});
