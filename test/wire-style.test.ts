import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, fromGraph, reviewDocument, type Shape } from '../src/model';
import { styleConnectors, connectorStyle, wireAppearance } from '../src/wire-style';
import { linkColor, wireEnds } from '../src/connector';
import { presentationDocument } from '../src/presentation';
import { copyFragment, pasteFragment } from '../src/fragment';

function sample() {
  const f = shape('frame', 0, 0, { id: 'canvas', width: 1030, height: 550 });
  const a = shape('rect', 50, 120, { id: 'a', parent: f.id });
  const b = shape('rect', 420, 120, { id: 'b', parent: f.id });
  const c = shape('rect', 750, 60, { id: 'c', parent: f.id });
  const first: Shape = {
    ...wire(a, b),
    id: 'first-line',
    text: 'Book',
    startTip: 'circle',
    endTip: 'bar',
    weight: 4,
    fromPort: 'right',
    toPort: { u: 0, v: 0.35 },
    labelPercent: 30,
    bend: 28,
  };
  const last: Shape = {
    ...wire(b, c, 'elbow'),
    id: 'last-line',
    text: 'Pay',
    dash: 'long-dash',
    stroke: '#aa1244',
    weight: 4,
    arrowheads: 'both',
    waypoints: [
      [55, 12],
      [42, -8],
    ],
    autoRoute: true,
  };
  const board = new Board({ version: 1, title: 'Styling', shapes: [f, a, b, c, first, last] });
  const ids = [first.id, last.id];
  const current = () => ids.map((id) => board.get().shapes.find((s) => s.id === id)!);
  return { board, ids, current, f, a, b, c, first, last };
}
test('common connector values resolve defaults and explicit tips without adopting the first line', () => {
  const { board, current, first, last } = sample();
  assert.deepEqual(connectorStyle(current()), {
    stroke: undefined,
    weight: 4,
    dash: undefined,
    routing: undefined,
    startTip: undefined,
    endTip: undefined,
  });
  const style = connectorStyle([
    { ...first, stroke: undefined, startTip: undefined, endTip: undefined, routing: undefined },
    {
      ...last,
      stroke: linkColor.toUpperCase(),
      dash: 'solid',
      routing: 'curve',
      startTip: 'none',
      endTip: 'open',
    },
  ]);
  assert.deepEqual(style, {
    stroke: linkColor,
    weight: 4,
    dash: 'solid',
    routing: 'curve',
    startTip: 'none',
    endTip: 'open',
  });
  assert.ok(Object.values(connectorStyle([])).every((v) => v === undefined));
  board.destroy();
});
test('batch style deduplicates IDs, commits once and preserves every other property and relation', () => {
  const { board, ids, current, f } = sample();
  const before = board.graph(),
    prior = current();
  let events = 0;
  const stop = board.subscribe(() => events++);
  assert.deepEqual(
    styleConnectors(board, [...ids, ...ids, 'missing', f.id], { weight: 6, stroke: '#1256ab' }),
    ids,
  );
  assert.equal(events, 1);
  assert.deepEqual(
    current(),
    prior.map((s) => ({ ...s, weight: 6, stroke: '#1256ab' })),
  );
  assert.deepEqual(board.graph().relations, before.relations);
  const after = board.graph();
  assert.deepEqual(styleConnectors(board, ids, { weight: 6 }), []);
  assert.equal(events, 1);
  assert.deepEqual(styleConnectors(board, [], { dash: 'solid' }), []);
  stop();
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
  const copied = fromGraph(after);
  for (const shapes of [
    reviewDocument(copied).shapes,
    presentationDocument(copied).data.shapes,
    pasteFragment(copyFragment(copied.shapes, [f.id])),
  ]) {
    const links = shapes.filter((s) => s.kind === 'wire');
    assert.equal(links.length, 2);
    assert.equal(connectorStyle(links).stroke, '#1256ab');
    assert.equal(connectorStyle(links).weight, 6);
  }
  board.destroy();
});
test('swap changes each pair independently and a pasted appearance leaves routing and labels intact', () => {
  const { board, current, ids, first, last } = sample();
  assert.deepEqual(styleConnectors(board, ids, 'swapTips'), [first.id]);
  assert.deepEqual(current().map(wireEnds), [
    { startTip: 'bar', endTip: 'circle' },
    { startTip: 'open', endTip: 'open' },
  ]);
  board.undo();
  const before = board.graph();
  const styles = current().map(wireAppearance);
  styleConnectors(board, [first.id], styles[1]);
  assert.equal(current()[0].routing, 'curve');
  assert.deepEqual(wireEnds(current()[0]), wireEnds(last));
  assert.equal(current()[0].text, 'Book');
  assert.equal(current()[0].bend, 28);
  board.undo();
  assert.deepEqual(board.graph(), before);
  styleConnectors(board, ids, { arrowheads: 'end' });
  for (const w of current()) {
    assert.deepEqual(wireEnds(w), { startTip: 'none', endTip: 'open' });
    assert.equal(w.startTip, undefined);
    assert.equal(w.endTip, undefined);
  }
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.destroy();
});
test('hidden, locked, removed and non-wire targets are skipped and invalid styles are atomic', () => {
  const { board, current, ids, first, last, f, a } = sample();
  board.update(first.id, { locked: true });
  assert.deepEqual(styleConnectors(board, [...ids, a.id], { dash: 'dotted' }), [last.id]);
  assert.equal(current()[0].dash, undefined);
  board.update(f.id, { hidden: true });
  assert.deepEqual(styleConnectors(board, ids, { weight: 2 }), []);
  board.update(f.id, { hidden: undefined });
  board.update(first.id, { locked: false });
  const before = board.graph();
  for (const bad of [
    { from: 'c' },
    { text: 'wrong' },
    { weight: 8, stroke: '#x' },
    { startTip: 'banana' },
    { id: 'a' },
    { waypoints: [] },
    { routing: 'bogus' },
  ]) {
    assert.throws(() => styleConnectors(board, ids, bad as never));
    assert.deepEqual(board.graph(), before);
  }
  board.edit([], [first.id]);
  assert.deepEqual(styleConnectors(board, ids, { endTip: 'circle' }), [last.id]);
  board.destroy();
});
test('different style channels merge and author undo preserves a peer’s label and stroke', () => {
  const { board, ids, current, last } = sample(),
    peer = new Board(board.snapshot());
  styleConnectors(board, ids, { weight: 8, dash: 'dotted' });
  styleConnectors(peer, ids, { stroke: '#226688', startTip: 'triangle' });
  peer.update(last.id, { text: 'Pay in store' });
  board.merge(peer.snapshot());
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.equal(connectorStyle(current()).dash, 'dotted');
  board.undo();
  peer.merge(board.snapshot());
  assert.equal(connectorStyle(current()).weight, 4);
  assert.equal(connectorStyle(current()).stroke, '#226688');
  assert.equal(connectorStyle(current()).startTip, 'triangle');
  assert.equal(current()[1].text, 'Pay in store');
  assert.deepEqual(board.graph(), peer.graph());
  board.destroy();
  peer.destroy();
});
