import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, toGraph, fromGraph, reviewDocument } from '../src/model';
import { planFlowChoices } from '../src/flow-choices';
import { planFlowPrototype, reviewPrototype } from '../src/storyboard';
import { presentationDocument } from '../src/presentation';
import { duplicatePage } from '../src/pages';
import { copyFragment, pasteFragment } from '../src/fragment';

function setup() {
  const a = shape('diamond', 0, 0, { id: 'choice', text: 'How soon?', z: 1 });
  const b = shape('rect', 340, 0, { id: 'print', text: 'Press', z: 2 });
  const standard = { ...wire(a, b), id: 'standard', text: 'This week', z: 3 };
  const rush = { ...wire(a, b), id: 'rush', text: 'Today', z: 4 };
  return new Board({ version: 1, title: 'Press', shapes: [a, b, standard, rush] });
}
const actions = (b: Board, root: string) => b.query({ parent: root }).filter((s) => s.kind === 'button');
const button = (b: Board, root: string, id: string) => actions(b, root).find((s) => s.sourceWire === id)!;

test('parallel choices keep their own button IDs and ports after separate edits and graph reload without rename hints', () => {
  const b = setup();
  const [first] = planFlowPrototype(b, 'choice').apply();
  const originals = actions(b, first);
  assert.deepEqual(
    originals.map((s) => s.sourceWire),
    ['standard', 'rush'],
  );
  const graph = b.graph();
  assert.equal(graph.relations.filter((r) => r.kind === 'sourceWire').length, 2);
  assert.ok(graph.entities.every((e) => !('sourceWire' in e.properties)));
  const p = planFlowChoices(b, 'choice', {
    choices: [
      { target: 'print', label: 'Today' },
      { wireId: 'rush', target: 'print', label: 'Pickup' },
      { wireId: 'standard', target: 'print', label: 'Economy' },
    ],
  });
  assert.ok(p.ok && p.apply().ok);
  const fresh = new Board(fromGraph(b.graph()));
  const before = fresh.graph();
  const review = reviewPrototype(fresh, first);
  assert.ok(review.count > 0);
  review.apply();
  const after = actions(fresh, first);
  assert.deepEqual(
    after.map((s) => s.text),
    ['Today', 'Pickup', 'Economy'],
  );
  assert.equal(after[1].id, originals[1].id);
  assert.equal(after[2].id, originals[0].id);
  assert.ok(!originals.some((o) => o.id === after[0].id));
  assert.ok(after[0].sourceWire);
  assert.equal(reviewPrototype(fresh, first).count, 0);
  const restored = new Board(fresh.snapshot());
  assert.deepEqual(restored.graph(), fresh.graph());
  fresh.undo();
  assert.deepEqual(fresh.graph(), before);
  fresh.redo();
  assert.deepEqual(fresh.graph(), restored.graph());
  for (const doc of [b, fresh, restored]) doc.destroy();
});
test('choice links beat even a total swap of the original captions on parallel routes', () => {
  const b = setup();
  const [first] = planFlowPrototype(b, 'choice').apply();
  const original = actions(b, first);
  b.update('standard', { text: 'Today' });
  b.update('rush', { text: 'This week' });
  const other = new Board(b.snapshot());
  reviewPrototype(other, first).apply();
  assert.deepEqual(
    actions(other, first).map((s) => [s.id, s.text]),
    [
      [original[0].id, 'Today'],
      [original[1].id, 'This week'],
    ],
  );
  assert.equal(reviewPrototype(other, first).count, 0);
  other.destroy();
  b.destroy();
});
test('old source choices link only on opt-in and do not change authored or protected buttons', () => {
  const b = setup();
  const [first] = planFlowPrototype(b, 'choice').apply();
  const input = b.graph();
  input.relations = input.relations.filter((r) => r.kind !== 'sourceWire');
  const old = new Board(input);
  const before = old.graph();
  const p = reviewPrototype(old, first);
  assert.equal(p.linkable, 2);
  assert.equal(p.count, 0);
  p.apply();
  assert.deepEqual(old.graph(), before);
  p.apply({ linkChoices: true });
  assert.equal(reviewPrototype(old, first).linkable, 0);
  assert.deepEqual(
    actions(old, first).map((s) => s.sourceWire),
    ['standard', 'rush'],
  );
  old.undo();
  assert.deepEqual(old.graph(), before);
  old.update(actions(old, first)[0].id, { text: 'Hand written' });
  const safe = reviewPrototype(old, first);
  assert.equal(safe.linkable, 1);
  safe.apply({ linkChoices: true });
  assert.equal(actions(old, first)[0].sourceWire, undefined);
  assert.equal(actions(old, first)[0].text, 'Hand written');
  assert.equal(actions(old, first)[1].sourceWire, 'rush');
  old.destroy();
  b.destroy();
});
test('choice link removal, undo and concurrent endpoint deletion leave no dangling relations', () => {
  const b = setup();
  const [root] = planFlowPrototype(b, 'choice').apply();
  const original = b.graph();
  const id = button(b, root, 'rush').id;
  b.edit([], ['rush']);
  assert.equal(b.query().find((s) => s.id === id)!.sourceWire, undefined);
  b.undo();
  assert.deepEqual(b.graph(), original);
  b.update(id, { to: root });
  assert.equal(b.query().find((s) => s.id === id)!.sourceWire, undefined);
  b.undo();
  assert.deepEqual(b.graph(), original);
  const peer = new Board(b.snapshot());
  planFlowPrototype(b, 'choice').apply();
  peer.edit([], ['print']);
  b.merge(peer.snapshot());
  peer.merge(b.snapshot());
  assert.deepEqual(b.graph(), peer.graph());
  assert.ok(b.query().every((s) => !s.sourceWire));
  assert.equal(b.query({ kind: 'wire' }).length, 0);
  b.destroy();
  peer.destroy();
});
test('copying a page or fragment remaps source wires and partial copies detach them', () => {
  const b = setup();
  const [root] = planFlowPrototype(b, 'choice').apply();
  const items = b.query();
  const ids = items.map((s) => s.id);
  const copied = pasteFragment(copyFragment(items, ids));
  const dupe = duplicatePage(b, 'first');
  for (const group of [copied, b.query({ page: dupe.id })]) {
    const links = group.filter((s) => s.sourceWire);
    assert.equal(links.length, 2);
    for (const item of links) {
      assert.ok(!ids.includes(item.sourceWire!));
      assert.equal(group.find((s) => s.id === item.sourceWire)?.text, item.text);
    }
  }
  const partial = copyFragment(items, [root, 'choice']);
  assert.ok(partial.shapes.every((s) => !s.sourceWire));
  assert.doesNotThrow(() => toGraph(partial));
  b.destroy();
});
test('review and playback omit choice links, implicit paths and restart do not get fake sources', () => {
  const b = setup();
  const [first, last] = planFlowPrototype(b, 'choice').apply();
  assert.ok(!actions(b, last)[0].sourceWire);
  for (const data of [
    reviewDocument(b.get()),
    presentationDocument(b.get(), undefined, first, 'flow').data,
  ]) {
    assert.doesNotMatch(JSON.stringify(toGraph(data)), /sourceWire|sourceNote|storySlot/);
  }
  b.edit([], ['rush', 'standard']);
  b.update('choice', { to: 'print' });
  const [start] = planFlowPrototype(b, 'choice').apply();
  assert.equal(actions(b, start)[0].sourceWire, undefined);
  b.destroy();
});
test('when an unnamed link gives way to a named wire, the name determines the source, not its display rank', () => {
  const b = setup();
  b.update('choice', { to: 'print' });
  b.update('standard', { text: '' });
  const [first] = planFlowPrototype(b, 'choice').apply();
  assert.deepEqual(
    actions(b, first).map((s) => s.sourceWire),
    ['rush'],
  );
  b.destroy();
});
test('invalid source wire targets, owners, duplicate relationships and duplicate property storage are rejected', () => {
  const b = setup();
  const [first] = planFlowPrototype(b, 'choice').apply();
  const original = b.graph();
  const key = button(b, first, 'rush').id;
  for (const target of ['choice', 'unknown', first, key]) {
    assert.throws(() => b.update(key, { sourceWire: target }));
    assert.deepEqual(b.graph(), original);
  }
  assert.throws(() => b.update(first, { sourceWire: 'rush' }));
  const dup = structuredClone(original);
  dup.relations.push(dup.relations.find((r) => r.kind === 'sourceWire')!);
  assert.throws(() => fromGraph(dup));
  const extra = structuredClone(original);
  extra.entities.find((s) => s.id === 'shape:' + key)!.properties.sourceWire = 'rush';
  assert.throws(() => fromGraph(extra));
  assert.throws(() => b.update(key, { to: 'standard' }));
  b.destroy();
});
