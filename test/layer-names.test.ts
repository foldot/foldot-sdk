import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Board, shape, wire, type Shape } from '../src/model';
import { planLayerNames, type LayerNameOptions } from '../src/layer-names';
import { firstSheet } from '../src/contract';
import { matchPrototypeLayers } from '../src/smart-animate';
import { presentationDocument } from '../src/presentation';
import { projectScene } from '../src/projection';
import { vector } from '../src/scene';
const frames = ['one', 'two'].map((id, i) =>
  shape('frame', i * 700, i * 35, { id, text: id, z: i + 1, width: 620, height: 560 }),
);
const cards = frames.flatMap((f, j) =>
  Array.from({ length: 3 }, (_, i) =>
    shape('ellipse', i * 150 + 22, 95, {
      parent: f.id,
      id: f.id + i,
      z: 10 + j * 3 + i,
      width: 92,
      height: 92,
      text: '',
    }),
  ),
);
const buttons = frames.map((f, i) =>
  shape('button', 10, 320, {
    parent: f.id,
    id: 'btn' + i,
    text: i ? 'Back' : 'Next',
    z: 20 + i,
    to: frames[1 - i].id,
    interaction: { action: 'navigate', transition: { effect: 'smart', duration: 450, easing: 'ease-out' } },
  }),
);
const all = cards.map((c) => c.id);
const fresh = (items: Shape[] = cards) =>
  new Board({ version: 1, title: 'Layers', shapes: [...frames, ...items, ...buttons] });
const proposal = (b: Board, opts: LayerNameOptions, selected = all) => {
  const p = planLayerNames(b, selected, opts);
  assert.ok(p.ok, p.ok ? '' : p.reason);
  return p;
};
test('rename layers restarts per parent in row order, previews real smart pairs and preserves paint, links and history', () => {
  const board = fresh(),
    before = board.graph(),
    original = vector(projectScene(board.get().shapes)).svg;
  const global = proposal(board, { pattern: 'Dot {nn}' });
  assert.equal(global.motion.length, 1);
  assert.equal(global.motion[0].after, 0);
  const p = proposal(board, { pattern: 'Secret token {nn}', restartPerParent: true }, [...all].reverse());
  assert.deepEqual(
    p.rows.map((r) => r.after),
    ['01', '02', '03', '01', '02', '03'].map((n) => 'Secret token ' + n),
  );
  assert.deepEqual([p.changed, p.duplicates, p.motion[0].gained, p.motion[0].lost], [6, 0, 3, 0]);
  assert.deepEqual(board.graph(), before);
  assert.ok(p.apply().ok);
  assert.equal(vector(projectScene(board.get().shapes)).svg, original);
  const saved = board.graph();
  assert.deepEqual(saved.relations, before.relations);
  assert.deepEqual(new Board(saved).graph(), saved);
  assert.equal(matchPrototypeLayers(board.get().shapes, 'one', 'two').length, 3);
  const live = presentationDocument(board.get());
  assert.doesNotMatch(JSON.stringify(live), /Secret token/);
  assert.equal(Object.keys(live.layerKeys!).length, 6);
  assert.equal(new Set(Object.values(live.layerKeys!)).size, 3);
  assert.ok(!p.apply().ok);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), saved);
});
test('rename layers counts a Smart link to a child against the enclosing screen', () => {
  const board = new Board({
    version: 1,
    title: 'Nested',
    shapes: [...frames, ...cards, { ...buttons[0], to: 'two1' }],
  });
  const p = proposal(board, { pattern: 'Dot {nn}', restartPerParent: true });
  assert.equal(p.motion.length, 1);
  assert.equal(p.motion[0].after, 3);
});
test('rename layers warns about touched sibling duplicates and losses, including reassigned pairs with equal counts', () => {
  const board = fresh();
  proposal(board, { pattern: 'Signal {n}', restartPerParent: true }).apply();
  const reverse = proposal(board, { pattern: 'Signal {n}', reverse: true }, ['one0', 'one1', 'one2']);
  assert.deepEqual(
    [reverse.motion[0].before, reverse.motion[0].after, reverse.motion[0].lost, reverse.motion[0].gained],
    [3, 3, 2, 2],
  );
  const conflict = proposal(board, { pattern: 'Signal 2' }, ['one0']);
  assert.equal(conflict.duplicates, 1);
  assert.deepEqual([conflict.motion[0].before, conflict.motion[0].after, conflict.motion[0].lost], [3, 1, 2]);
  assert.equal(proposal(board, { pattern: 'Unique' }, ['one2', 'two2']).duplicates, 0);
  const noChange = proposal(board, { find: 'Missing', replacement: 'Changed' });
  assert.equal(noChange.changed, 0);
  assert.ok(noChange.apply().ok);
  board.undo();
  assert.equal(matchPrototypeLayers(board.get().shapes, 'one', 'two').length, 0);
});
test('rename layers uses exact replacements, expands fields once and preserves original text', () => {
  const original = { ...cards[0], text: '{nn} $& Topic', name: 'Code [1] [1]' };
  const board = fresh([original]);
  const p = proposal(board, { find: '[1]', replacement: '$&{n}' }, [original.id]);
  assert.equal(p.rows[0].after, 'Code $&{n} $&{n}');
  assert.ok(p.apply().ok);
  const q = proposal(board, { pattern: '{parent}/{type} {name} {text} {nnn}', start: 8 }, [original.id]);
  assert.equal(q.rows[0].after, 'one/ellipse Code $&{n} $&{n} {nn} $& Topic 008');
  assert.ok(q.apply().ok);
  assert.equal(board.query().find((s) => s.id === original.id)!.text, original.text);
});
test('rename layers honors selection, reverse, visual column and layer order independently of drawing order', () => {
  const board = fresh();
  assert.deepEqual(
    proposal(board, { pattern: 'K{n}', order: 'selection', start: 0 }, ['one1', 'one0']).rows.map((r) => [
      r.id,
      r.after,
    ]),
    [
      ['one1', 'K0'],
      ['one0', 'K1'],
    ],
  );
  assert.deepEqual(
    proposal(board, { pattern: 'K{n}', order: 'layers' }).rows.map((r) => r.id),
    [...all].reverse(),
  );
  assert.deepEqual(
    proposal(board, { pattern: 'K{n}', order: 'layers', reverse: true }).rows.map((r) => r.id),
    all,
  );
  board.update('one2', { x: 22, y: 260 });
  assert.deepEqual(
    proposal(board, { pattern: 'K{n}', order: 'columns' }, all.slice(0, 3)).rows.map((r) => r.id),
    ['one0', 'one2', 'one1'],
  );
});
test('rename layers rejects invalid drafts, mixed sheets and hidden or locked targets atomically', () => {
  const board = fresh();
  const initial = board.graph();
  for (const config of [
    { pattern: ' ' },
    { pattern: 'A', replacement: 'B' } as unknown as LayerNameOptions,
    { pattern: 'A', reverse: 'false' } as unknown as LayerNameOptions,
    { pattern: 'x'.repeat(161) },
    { pattern: '{text}' },
    { pattern: 'K {n}', start: 1.2 },
    { pattern: 'K', start: -1 },
    { find: '', replacement: '' },
    { find: 'ellipse', replacement: '' },
  ] as LayerNameOptions[])
    assert.ok(!planLayerNames(board, all, config).ok);
  for (const ids of [[], ['missing'], ['one0', 'one0']])
    assert.ok(!planLayerNames(board, ids, { pattern: 'X' }).ok);
  assert.deepEqual(board.graph(), initial);
  board.update('one', { locked: true });
  assert.ok(!planLayerNames(board, all, { pattern: 'X' }).ok);
  board.update('one', { locked: false, hidden: true });
  assert.ok(!planLayerNames(board, all, { pattern: 'X' }).ok);
  const other = shape('rect', 0, 0, { page: 'extra', id: 'z' });
  const doc = new Board({
    version: 1,
    title: 'Pages',
    pages: [firstSheet, { id: 'extra', name: 'Other', position: 1 }],
    shapes: [frames[0], other],
  });
  assert.ok(!planLayerNames(doc, ['one', 'z'], { pattern: 'Layer {n}' }).ok);
  const edge = wire(cards[0], cards[1]);
  assert.ok(!planLayerNames(fresh([...cards, edge]), [edge.id], { pattern: 'Wire' }).ok);
});
test('rename layers uses a fresh peer revision and a single local undo preserves their earlier rename', () => {
  const board = fresh(),
    peer = new Board(board.snapshot());
  const p = proposal(board, { pattern: 'Dot {nn}' });
  peer.update('one0', { name: 'Peer label' });
  board.merge(peer.snapshot());
  assert.equal(p.apply().ok, false);
  const revised = board.graph();
  const again = proposal(board, { pattern: 'Review / {name}' });
  assert.equal(again.rows.find((r) => r.id === 'one0')!.after, 'Review / Peer label');
  assert.ok(again.apply().ok);
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), board.graph());
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), revised);
});
