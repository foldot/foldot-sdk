import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, firstSheet, shape, toGraph, reviewDocument, validate, type RulerGuide } from '../src/model';
import { editGuides, rulerTicks, snapGuide, type GuideEdit } from '../src/guides';
import { duplicatePage, movePage, deletePage } from '../src/pages';
import { alignMove } from '../src/interaction';
import { presentationDocument } from '../src/presentation';
import { vector, projectScene } from '../src/scene';
function create() {
  const page = shape('frame', 45, -10, { id: 'poster', text: 'Day', width: 390, height: 456, z: 1 });
  return new Board({
    version: 1,
    title: 'Studio',
    shapes: [page, shape('rect', 20, 60, { id: 'panel', parent: page.id, z: 2, text: 'Poster' })],
  });
}
const lines = (b: Board, id = 'first') => b.get().pages?.find((p) => p.id === id)?.guides ?? [];
function run(b: Board, edit: GuideEdit, page = 'first') {
  const change = editGuides(b, page, edit);
  assert.ok(change.ok, change.ok ? '' : change.reason);
  return change.added;
}
const add = (b: Board, axis: 'x' | 'y', position: number, page = 'first') =>
  run(b, { type: 'add', axis, position }, page)[0];
test('page guides round-trip through graph and snapshot without changing drawing, presentation or review data', () => {
  const b = create();
  const original = b.graph(),
    svg = vector(projectScene(b.query())).svg,
    deck = presentationDocument(b.get());
  const items = run(b, { type: 'from-selection', x: [0, -34.5, 0], y: [24, 96] });
  assert.equal(items.length, 4);
  const saved = b.graph();
  assert.equal(saved.entities.length, original.entities.length);
  assert.deepEqual(saved.relations, original.relations);
  assert.equal(vector(projectScene(b.query())).svg, svg);
  assert.deepEqual(presentationDocument(b.get()), deck);
  assert.deepEqual(toGraph(reviewDocument(b.get())), toGraph(reviewDocument(new Board(original).get())));
  assert.doesNotMatch(JSON.stringify(reviewDocument(b.get())), /guides/);
  assert.deepEqual(new Board(saved).graph(), saved);
  assert.deepEqual(new Board(b.snapshot()).graph(), saved);
  b.undo();
  assert.deepEqual(b.graph(), original);
  b.redo();
  assert.deepEqual(b.graph(), saved);
});
test('page guides keep locked marks when clearing and preserve page association through rename, duplicate, move and delete', () => {
  const b = create();
  const first = add(b, 'x', 10);
  add(b, 'y', -50);
  run(b, { type: 'lock', id: first.id, locked: true });
  const previous = b.graph();
  for (const edit of [
    { type: 'move', id: first.id, position: 0 },
    { type: 'remove', id: first.id },
  ] as const)
    assert.ok(!editGuides(b, 'first', edit).ok);
  assert.deepEqual(b.graph(), previous);
  run(b, { type: 'clear-unlocked' });
  assert.equal(lines(b).length, 1);
  const page = duplicatePage(b, 'first');
  assert.equal(lines(b, page.id).length, 1);
  const copy = lines(b, page.id)[0];
  assert.notEqual(copy.id, first.id);
  assert.equal(copy.locked, true);
  run(b, { type: 'lock', id: copy.id, locked: false }, page.id);
  run(b, { type: 'move', id: copy.id, position: 201.25 }, page.id);
  movePage(b, page.id, 0);
  assert.equal(lines(b, page.id)[0].position, 201.25);
  assert.equal(lines(b)[0].position, 10);
  b.edit(
    [],
    [],
    undefined,
    b.get().pages!.map((item) => (item.id === page.id ? { ...item, name: 'Changed' } : item)),
  );
  const renamed = b.graph();
  deletePage(b, page.id);
  assert.equal(lines(b, page.id).length, 0);
  b.undo();
  assert.deepEqual(b.graph(), renamed);
});
test('page guides validate board imports, reject duplicates and skip no-op edits', () => {
  const b = create(),
    g = add(b, 'x', 12);
  const before = b.graph();
  assert.ok(!editGuides(b, 'missing', { type: 'add', axis: 'x', position: 1 }).ok);
  for (const position of [NaN, Infinity, 1e8, 12])
    assert.ok(!editGuides(b, 'first', { type: 'add', axis: 'x', position }).ok);
  for (const bad of [
    { axis: 'z' },
    { position: NaN },
    { locked: 1 },
    { caption: 'Hidden' },
    { id: 'bad id' },
  ]) {
    const graph = structuredClone(before);
    const row = graph.entities.find((e) => e.type === 'page')!;
    row.properties.guides = [{ ...g, ...bad }];
    assert.throws(() => new Board(graph));
  }
  assert.throws(() =>
    validate({ version: 1, title: '', pages: [{ ...firstSheet, guides: [g, g] }], shapes: [] }),
  );
  assert.deepEqual(b.graph(), before);
  run(b, { type: 'move', id: g.id, position: 12 });
  b.undo();
  assert.deepEqual(lines(b), []);
});
test('page guides merge independent first-page additions, moves and a rename without undoing peer work', () => {
  const a = create(),
    b = new Board(a.snapshot());
  const x = add(a, 'x', 120),
    y = add(b, 'y', 230);
  a.merge(b.snapshot());
  b.merge(a.snapshot());
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(lines(a).length, 2);
  run(a, { type: 'move', id: x.id, position: 125 });
  run(b, { type: 'move', id: y.id, position: 209 });
  b.edit(
    [],
    [],
    undefined,
    b.get().pages!.map((p) => ({ ...p, name: 'Stage' })),
  );
  a.merge(b.snapshot());
  b.merge(a.snapshot());
  assert.deepEqual(a.graph(), b.graph());
  assert.deepEqual(
    lines(a)
      .map((l) => l.position)
      .sort(),
    [125, 209],
  );
  a.undo();
  b.merge(a.snapshot());
  assert.deepEqual(a.graph(), b.graph());
  assert.deepEqual(
    lines(a)
      .map((l) => l.position)
      .sort(),
    [120, 209],
  );
  a.undo();
  b.merge(a.snapshot());
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(lines(a).length, 1);
  assert.equal(lines(a)[0].position, 209);
  assert.equal(a.get().pages?.[0].name, 'Stage');
});
test('page guides do not resurrect a deleted page when a peer adds a mark', () => {
  const a = create();
  a.edit([], [], undefined, [firstSheet, { id: 'temp', name: 'Delete me' }]);
  const b = new Board(a.snapshot());
  add(b, 'y', 14, 'temp');
  deletePage(a, 'temp');
  a.merge(b.snapshot());
  b.merge(a.snapshot());
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(a.get().pages?.length, 1);
  a.undo();
  b.merge(a.snapshot());
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(lines(a, 'temp')[0].position, 14);
});
test('ruler labels span negative coordinates and high or low zoom with bounded tick counts', () => {
  for (const zoom of [0.01, 0.333, 1, 2, 30]) {
    const ticks = rulerTicks(1360, 500 / zoom, zoom);
    assert.ok(ticks.length < 110 && ticks.length > 20);
    assert.ok(ticks.every((t) => t.pixel >= 0 && t.pixel <= 1360));
    const zero = ticks.find((t) => t.label === '0');
    assert.ok(zero && Math.abs(zero.pixel - 500) < 1e-7);
    assert.ok(ticks.some((t) => t.label?.startsWith('-')));
  }
});
test('page guides snap nearest outside or center edge of a group with a fixed screen tolerance', () => {
  const lines: RulerGuide[] = [
    { id: 'x', axis: 'x', position: 120, locked: true },
    { id: 'y', axis: 'y', position: 80 },
  ];
  const cards = [
    shape('rect', 0, 0, { width: 40, height: 60 }),
    shape('rect', 60, 0, { width: 40, height: 60 }),
  ];
  for (const zoom of [0.5, 1, 2, 10]) {
    for (const x of [20, 70, 120]) {
      const { d, guides } = alignMove(
        cards,
        [],
        { x: x + 4 / zoom, y: 50 - 4 / zoom },
        zoom,
        false,
        true,
        lines,
      );
      assert.equal(d.x, x);
      assert.equal(d.y, 50);
      assert.deepEqual(guides, { x: 120, y: 80 });
    }
    assert.equal(snapGuide('x', [120 + 6 / zoom], lines, zoom), undefined);
  }
  const outside = alignMove(cards, [], { x: 124, y: 58 }, 1, false, true);
  assert.deepEqual(outside.d, { x: 124, y: 58 });
});
