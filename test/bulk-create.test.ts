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

const start = shape('rect', 40, 120, {
  id: 'draft',
  text: 'Draft',
  fill: '#23466b',
  ink: '#ffffff',
  bold: true,
  radius: 12,
  width: 156,
  height: 112,
  z: 1,
});
test('extend flow adds a sequence from an existing card on each side in one reversible edit', () => {
  for (const [direction, x, y] of [
    ['right', 292, 120],
    ['down', 40, 328],
    ['left', -212, 120],
    ['up', 40, -88],
  ] as const) {
    const b = fresh([start]);
    const before = b.graph();
    const p = preview(b, 'Review\nPublish', { fromId: start.id, direction });
    const [review, publish] = p.cards;
    assert.deepEqual([review.x, review.y], [x, y]);
    assert.deepEqual([publish.x, publish.y], [x * 2 - start.x, y * 2 - start.y]);
    assert.equal(review.kind, 'rect');
    for (const k of ['height', 'width', 'fill', 'ink', 'radius', 'bold'] as const)
      assert.equal(review[k], start[k]);
    assert.deepEqual(
      p.wires.map((w) => [w.from, w.to, w.routing]),
      [
        [start.id, review.id, 'curve'],
        [review.id, publish.id, 'curve'],
      ],
    );
    const svg = p.previewSVG();
    assert.match(svg, /Draft/);
    assert.deepEqual(b.graph(), before);
    p.source!.text = 'Copy';
    p.cards[0].width = 999;
    p.wires[0].text = 'Changed';
    assert.deepEqual(p.apply(), { ok: true, ids: [review.id, publish.id] });
    assert.equal(vector(projectScene(b.query())).svg, svg);
    assert.deepEqual(
      b.query().find((s) => s.id === start.id),
      start,
    );
    const saved = b.graph();
    assert.deepEqual(new Board(saved).graph(), saved);
    b.undo();
    assert.deepEqual(b.graph(), before);
    assert.equal(b.canUndo(), false);
    b.redo();
    assert.deepEqual(b.graph(), saved);
  }
});
test('extend flow labels each new branch and joins at one new destination without replacing prior wires', () => {
  const prior = shape('note', -400, 120, { id: 'prior', text: 'Brief', z: 0 });
  const old = wire(prior, start);
  const board = fresh([prior, start, old]);
  const savedWire = board.query().find((s) => s.id === old.id);
  assert.ok(savedWire);
  const original = board.graph();
  const p = preview(board, 'Yes | Print\nNo | Revise\nArchive', {
    ...decision,
    fromId: start.id,
    direction: 'up',
    kind: 'ellipse',
    routing: 'elbow',
  });
  const [a, b, c] = p.cards;
  assert.equal(p.source!.kind, 'rect');
  assert.equal(p.source!.text, 'Draft');
  assert.deepEqual(
    p.cards.map((s) => s.text),
    ['Print', 'Revise', 'Archive'],
  );
  assert.ok(p.cards.every((s) => s.kind === 'ellipse'));
  assert.ok(a.x < b.x && a.y === b.y && c.y < a.y && c.x === start.x);
  assert.deepEqual(
    p.wires.map((w) => [w.from, w.to, w.text]),
    [
      [start.id, a.id, 'Yes'],
      [start.id, b.id, 'No'],
      [a.id, c.id, ''],
      [b.id, c.id, ''],
    ],
  );
  assert.ok(p.apply().ok);
  assert.deepEqual(
    board.query().find((s) => s.id === old.id),
    savedWire,
  );
  assert.deepEqual(planFlowPrototype(board, prior.id).sources, [prior.id, start.id, a.id, b.id, c.id]);
  assert.equal(planFlowPrototype(board, start.id).apply().length, 4);
  assert.equal(board.graph().relations.filter((r) => r.kind === 'sourceWire').length, 4);
  board.undo();
  board.undo();
  assert.deepEqual(board.graph(), original);
});
test('extend flow uses projected frame coordinates, reserves rotated obstacles and wraps by input order', () => {
  const frame = shape('frame', 400, 210, { id: 'frame', width: 640, height: 500, page: 'other', z: 1 });
  const item = { ...start, page: 'other', parent: frame.id, x: 110, y: 40, z: 2, angle: Math.PI / 2 };
  const obstacle = shape('note', 240, 210, {
    width: 100,
    height: 172,
    id: 'occupied',
    page: 'other',
    angle: Math.PI / 2,
    locked: true,
    z: 3,
  });
  const b = new Board({
    version: 1,
    title: 'Nested',
    pages: [firstSheet, { id: 'other', name: 'Other' }],
    shapes: [frame, item, obstacle],
  });
  const before = b.graph();
  const p = preview(b, 'A\tB\tC', {
    fromId: start.id,
    split: 'cells',
    columns: 2,
    direction: 'left',
    fill: '#000000',
  });
  assert.equal(p.source!.x, 510);
  assert.equal(p.source!.y, 250);
  assert.ok(p.moved);
  const [a, next, c] = p.cards;
  assert.ok(a.x + a.width <= 180);
  assert.ok(next.x < a.x && next.x === c.x && c.y > next.y);
  assert.ok(
    p.cards.every((s) => !s.parent && s.page === 'other' && s.fill === '#000000' && s.ink === '#ffffff'),
  );
  assert.ok(p.wires.every((s) => s.page === 'other'));
  assert.ok(p.apply().ok);
  assert.deepEqual(
    b.query().find((s) => s.id === start.id),
    item,
  );
  b.undo();
  assert.deepEqual(b.graph(), before);
});
test('extend flow checks every proposed connection and keeps earlier peer work on undo', () => {
  const board = fresh([start]);
  const peer = new Board(board.snapshot());
  const initial = board.graph();
  const options = { fromId: start.id, layout: 'branch' as const, labelBranches: true };
  const input = 'Yes | Ship\nNo | Hold';
  const seen: string[] = [];
  const denied = preview(board, input, {
    ...options,
    rule: ({ source, label, wires }) => {
      assert.equal(source.id, start.id);
      assert.equal(wires.length, 1);
      seen.push(label!);
      return label === 'No' ? 'On hold' : undefined;
    },
  });
  assert.deepEqual(seen, []);
  assert.deepEqual(denied.apply(), { ok: false, reason: 'On hold' });
  assert.deepEqual(seen, ['Yes', 'No']);
  assert.deepEqual(board.graph(), initial);
  const stale = preview(board, input, options);
  peer.update(start.id, { text: 'Peer', x: 90 });
  board.merge(peer.snapshot());
  assert.ok(!stale.apply().ok);
  const current = board.graph();
  const ok = preview(board, input, options);
  assert.match(ok.previewSVG(), /Peer/);
  assert.ok(ok.apply().ok);
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), current);
});
test('extend flow refuses unsuitable sources, invalid layouts and invalid branch text without dropping input', () => {
  const b = fresh([start]);
  const opts = { fromId: start.id };
  for (const options of [
    { fromId: 'missing' },
    { ...opts, page: 'elsewhere' },
    { ...opts, layout: 'grid' },
    { ...opts, layout: 'merge' },
    { ...opts, layout: 'split-join' },
    { ...opts, direction: 'reverse' },
    { direction: 'up' },
  ] as BulkCreateOptions[])
    assert.ok(!planBulkCreate(b, 'Yes\nNo', options).ok);
  for (const source of [
    { ...start, hidden: true },
    { ...start, locked: true },
    { ...start, group: 'pair' },
    shape('text', 40, 80, { id: 'draft' }),
  ]) {
    assert.ok(!planBulkCreate(fresh([source]), 'A', opts).ok);
  }
  assert.ok(!planBulkCreate(b, 'Yes | \nNo | Revise', { ...opts, layout: 'branch', labelBranches: true }).ok);
  assert.ok(!planBulkCreate(fresh([{ ...start, x: 99999998 }]), 'Review', opts).ok);
  assert.equal(b.canUndo(), false);
  const solo = preview(b, 'Review', opts);
  assert.equal(solo.cards.length, 1);
  assert.equal(solo.wires.length, 1);
  assert.ok(solo.apply().ok);
});
test('extend flow gives horizontal captions clearance on forks in all four directions', () => {
  const board = fresh([start]);
  for (const direction of ['left', 'right', 'up', 'down'] as const) {
    const p = preview(
      board,
      '请交给产品负责人及项目经理重新确认 | Check\nConfirmed by the director | Send\nDone',
      {
        ...decision,
        fromId: start.id,
        direction,
      },
    );
    const [a, b] = p.cards;
    if (direction === 'left') assert.ok(start.x - a.x - a.width > 240);
    if (direction === 'right') assert.ok(a.x - start.x - start.width > 240);
    if (direction === 'up' || direction === 'down') assert.ok((b.x - a.x) / 2 > 240);
    assert.equal(p.wires[1].text, 'Confirmed by the director');
  }
  assert.ok(
    !planBulkCreate(board, 'x'.repeat(26) + ' | More\nNo | Done', {
      fromId: start.id,
      layout: 'branch',
      labelBranches: true,
    }).ok,
  );
  assert.equal(board.canUndo(), false);
});
