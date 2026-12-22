import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, fromGraph, toGraph, firstSheet } from '../src/model';
import { instantiate, componentLibrary } from '../src/library';
import { duplicatePage } from '../src/pages';
import { copyFragment } from '../src/fragment';
import {
  availableVariants,
  createVariantSet,
  setVariantValues,
  switchVariant,
  renameVariantSet,
  removeVariant,
  dissolveVariantSet,
} from '../src/variants';

function sample() {
  const masters = ['#113355', '#226699', '#117755', '#44aabb'].map((fill, i) =>
    shape('button', i * 230, 0, { id: 'm' + i, z: i, text: 'Button ' + i, fill }),
  );
  const board = new Board({
    version: 1,
    title: 'UI',
    pages: [firstSheet, { id: 'work', name: 'Work' }],
    shapes: masters,
  });
  const set = createVariantSet(
    board,
    'Action',
    ['State', 'Tone'],
    masters.map(({ id }, i) => ({ id, values: [i % 2 ? 'Active' : 'Idle', i < 2 ? 'Blue' : 'Green'] })),
  );
  const [first, second] = availableVariants(board, set);
  const a = instantiate(first, 0, 0, 'work'),
    b = instantiate(second, 300, 0, 'work');
  board.edit([a, b]);
  const get = (id: string) => board.query().find((s) => s.id === id)!;
  return { masters, board, set, a, b, get };
}
test('sets and property combinations round-trip and swap without losing instance text, links, or geometry', () => {
  const { board, set, a, b, get } = sample();
  board.update(a.id, { text: 'Pay', width: 222, to: b.id });
  board.format(a.id, 0, 2, 'italic', true);
  switchVariant(board, [a.id], { Tone: 'Green', State: 'Active' });
  assert.equal(get(a.id).instanceOf, 'm3');
  assert.equal(get(a.id).width, 222);
  assert.equal(get(a.id).to, b.id);
  assert.equal(get(a.id).text, 'Pay');
  assert.equal(get(a.id).marks?.[0].format, 'italic');
  assert.equal(get(a.id).fill, '#44aabb');
  board.undo();
  assert.equal(get(a.id).instanceOf, 'm0');
  board.redo();
  board.update('m3', { fill: '#124812' });
  assert.equal(get(a.id).fill, '#124812');
  const g = board.graph();
  assert.equal(g.entities.filter((e) => e.type === 'variantSet').length, 1);
  assert.equal(
    g.relations.filter((r) => r.kind === 'variantSet' && r.target === 'variantSet:' + set).length,
    4,
  );
  assert.equal(g.entities.find((e) => e.id === 'shape:m0')!.properties.variantSet, undefined);
  assert.deepEqual(toGraph(fromGraph(g)), g);
  assert.deepEqual(new Board(board.snapshot()).graph(), g);
  assert.deepEqual(new Board(g).graph(), g);
});
test('batch switching preserves other axes and rejects missing, hidden or locked choices atomically', () => {
  const { board, set, a, b, get } = sample();
  switchVariant(board, [a.id, b.id], { Tone: 'Green' });
  assert.deepEqual([get(a.id).instanceOf, get(b.id).instanceOf], ['m2', 'm3']);
  board.undo();
  assert.deepEqual([get(a.id).instanceOf, get(b.id).instanceOf], ['m0', 'm1']);
  const run = () => switchVariant(board, [a.id, b.id], { Tone: 'Green' });
  board.update('m3', { hidden: true });
  assert.throws(run);
  assert.equal(get(a.id).instanceOf, 'm0');
  assert.equal(availableVariants(board, set).length, 3);
  board.update('m3', { hidden: false });
  board.update(b.id, { locked: true });
  assert.throws(run);
  assert.equal(get(a.id).instanceOf, 'm0');
  assert.throws(() => switchVariant(board, [a.id], { Unknown: 'Green' }));
  assert.throws(() => setVariantValues(board, set, [{ id: 'm3', values: ['Idle', 'Green'] }]));
  assert.throws(() => setVariantValues(board, set, [{ id: 'm3', values: ['Idle'] }]));
});
test('rename, extend, remove and dissolve keep existing instance links reversible', () => {
  const { board, set, a, get } = sample();
  renameVariantSet(board, set, 'CTA', ['Mode', 'Theme']);
  assert.throws(() => renameVariantSet(board, set, 'CTA', ['Mode', 'mode']));
  board.edit([shape('button', 700, 700, { id: 'new' })]);
  setVariantValues(board, set, [{ id: 'new', values: ['Disabled', 'Blue'] }]);
  switchVariant(board, [a.id], { Mode: 'Disabled' });
  assert.equal(get(a.id).instanceOf, 'new');
  removeVariant(board, 'new');
  assert.equal(get(a.id).instanceOf, 'new');
  assert.equal(availableVariants(board, set).length, 4);
  dissolveVariantSet(board, set);
  assert.equal(board.get().variantSets, undefined);
  assert.equal(componentLibrary(board).length, 5);
  board.undo();
  assert.equal(availableVariants(board, set).length, 4);
  board.edit([], ['m0', 'm1', 'm2', 'm3']);
  assert.equal(board.get().variantSets, undefined);
  board.undo();
  assert.equal(availableVariants(board, set).length, 4);
});
test('variants do not leak through fragments, page copies or incompatible imports', () => {
  const { board, set, a } = sample();
  const part = copyFragment(board.query(), ['m0', a.id]);
  assert.equal(
    toGraph(part).entities.some((e) => e.type === 'variantSet'),
    false,
  );
  const page = duplicatePage(board, 'first');
  assert.ok(board.query({ page: page.id }).every((s) => !s.variantSet && !s.variantValues));
  assert.equal(availableVariants(board, set).length, 4);
  const g = board.graph();
  g.relations = g.relations.filter((e) => e.kind !== 'variantSet');
  assert.throws(() => fromGraph(g));
  assert.throws(() => board.update('m0', { variantValues: ['', ''] }));
  assert.throws(() => board.update('m0', { variantSet: 'missing' }));
});
test('concurrent value collisions stay visible but ambiguous swaps fail, dissolution wins over stale changes', () => {
  const { board: a, set, b } = sample(),
    peer = new Board(a.snapshot());
  const sync = () => {
    const left = a.snapshot(),
      right = peer.snapshot();
    a.merge(right);
    peer.merge(left);
    assert.deepEqual(a.graph(), peer.graph());
  };
  setVariantValues(a, set, [{ id: 'm0', values: ['Focus', 'Blue'] }]);
  setVariantValues(peer, set, [{ id: 'm2', values: ['Focus', 'Blue'] }]);
  sync();
  assert.throws(() => switchVariant(a, [b.id], { State: 'Focus' }), /Multiple/);
  dissolveVariantSet(a, set);
  setVariantValues(peer, set, [{ id: 'm2', values: ['Busy', 'Green'] }]);
  sync();
  assert.equal(peer.query({ variantSet: set }).length, 0);
});
test('variant duplication creates distinct combinations and does not inherit named style bindings', async () => {
  const { board, set, get } = sample();
  const { duplicateVariant } = await import('../src/variants');
  board.saveColor('Mint', '#00ff99', ['m1']);
  const id = duplicateVariant(board, 'm1');
  const other = duplicateVariant(board, 'm1');
  assert.equal(get(id).fill, '#00ff99');
  assert.equal(get(id).style, undefined);
  assert.ok(get(other).x > get(id).x);
  assert.notDeepEqual(get(id).variantValues, get(other).variantValues);
  board.undo();
  assert.equal(availableVariants(board, set).length, 5);
});
test('page exports only include complete sets, and insertion remaps them atomically without crossing boards', async () => {
  const { board, set } = sample();
  const { pageFragment, placePage } = await import('../src/transfer');
  const isolated = pageFragment(board.get(), 'first', ['m0', 'm1']);
  assert.equal(isolated.variantSets, undefined);
  assert.ok(!JSON.stringify(toGraph(isolated)).includes(set));
  const full = pageFragment(board.get(), 'first');
  assert.equal(full.variantSets?.length, 1);
  const incoming = placePage(full, [], { x: 0, y: 0 });
  assert.notEqual(incoming.variantSets![0].id, set);
  const original = board.graph();
  board.edit(incoming.shapes, [], undefined, undefined, undefined, undefined, [
    ...board.get().variantSets!,
    ...incoming.variantSets!,
  ]);
  assert.equal(availableVariants(board, incoming.variantSets![0].id).length, 4);
  assert.equal(availableVariants(board, set).length, 4);
  board.undo();
  assert.deepEqual(board.graph(), original);
  board.update('m2', { hidden: true });
  assert.equal(pageFragment(board.get(), 'first').variantSets, undefined);
});
test('two offline editors can change different axes of one instance and undo independently', () => {
  const { board: left, a } = sample();
  const right = new Board(left.snapshot());
  const sync = (expected: string) => {
    const before = left.snapshot();
    left.merge(right.snapshot());
    right.merge(before);
    assert.deepEqual(left.graph(), right.graph());
    for (const board of [left, right, new Board(left.snapshot()), new Board(left.graph())]) {
      assert.equal(board.get().shapes.find((s) => s.id === a.id)?.instanceOf, expected);
      if (board !== left && board !== right) board.destroy();
    }
  };
  switchVariant(left, [a.id], { State: 'Active' });
  switchVariant(right, [a.id], { Tone: 'Green' });
  sync('m3');
  left.undo();
  sync('m2');
  left.redo();
  sync('m3');
  right.undo();
  sync('m1');
  right.redo();
  sync('m3');
  left.update(a.id, { text: 'My label' });
  sync('m3');
  switchVariant(left, [a.id], { Tone: 'Blue' });
  sync('m1');
  left.undo();
  sync('m3');
});
test('a sparse set falls back to the original on conflict and resolves without reviving stale choices', async () => {
  const { board: left, a } = sample();
  left.edit([], ['m3']);
  const right = new Board(left.snapshot());
  switchVariant(left, [a.id], { State: 'Active' });
  switchVariant(right, [a.id], { Tone: 'Green' });
  const state = left.snapshot();
  left.merge(right.snapshot());
  right.merge(state);
  const { hasVariantConflict } = await import('../src/contract');
  const item = () => left.get().shapes.find((s) => s.id === a.id)!;
  assert.equal(item().instanceOf, 'm0');
  assert.equal(hasVariantConflict(item()), true);
  left.switchVariant([a.id], { State: 'Active' });
  assert.equal(item().instanceOf, 'm1');
  assert.equal(hasVariantConflict(item()), false);
  left.undo();
  assert.ok(hasVariantConflict(item()));
  left.switchVariant([a.id], {});
  assert.equal(item().instanceOf, 'm0');
  assert.equal(hasVariantConflict(item()), false);
  right.merge(left.snapshot());
  assert.deepEqual(right.graph(), left.graph());
});
test('editing a member freezes the selected source while rich text stays local across variant switches', () => {
  const { board, set, a, get } = sample();
  switchVariant(board, [a.id], { State: 'Active' });
  board.format(a.id, 0, 2, 'italic', true);
  switchVariant(board, [a.id], { Tone: 'Green' });
  assert.equal(get(a.id).instanceOf, 'm3');
  assert.equal(get(a.id).marks?.[0].format, 'italic');
  setVariantValues(board, set, [{ id: 'm3', values: ['Pressed', 'Green'] }]);
  assert.equal(get(a.id).instanceOf, 'm3');
  board.edit([], ['m0']);
  assert.equal(get(a.id).instanceOf, 'm3');
  board.edit([], ['m3']);
  assert.equal(get(a.id).instanceOf, undefined);
  assert.equal(get(a.id).fill, '#44aabb');
  board.undo();
  assert.equal(get(a.id).instanceOf, 'm3');
  assert.deepEqual(new Board(board.snapshot()).graph(), board.graph());
});
test('explicit swaps, removal from a set, and detachment replace field picks without reviving old state', async () => {
  const { board, a, get } = sample();
  const { swapInstance } = await import('../src/library');
  switchVariant(board, [a.id], { State: 'Active', Tone: 'Green' });
  const before = board.graph();
  swapInstance(board, a.id, 'm2');
  assert.equal(get(a.id).instanceOf, 'm2');
  board.undo();
  assert.deepEqual(board.graph(), before);
  removeVariant(board, 'm3');
  assert.equal(get(a.id).instanceOf, 'm3');
  assert.equal(get(a.id).fill, '#44aabb');
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.update(a.id, { instanceOf: undefined, overrides: undefined });
  assert.equal(get(a.id).fill, '#44aabb');
  assert.equal(get(a.id).instanceOf, undefined);
  board.undo();
  assert.deepEqual(board.graph(), before);
  assert.doesNotMatch(JSON.stringify(board.graph()), /variantPicks/);
});
