import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, fromGraph, toGraph, reviewDocument } from '../src/model';
import { layerOverlap } from '../src/design-overlap';
import { combineShapes } from '../src/boolean';
import { reviewDesignLayers } from '../src/design-changes';
import { presentationDocument } from '../src/presentation';
const rect = (x: number, y: number, width = 8, height = 8) =>
  shape('rect', x, y, { radius: 0, width, height });
test('layer overlap ignores touching edges and empty corners of rotated, curved and concave layers', () => {
  const box = rect(0, 0, 100, 100);
  for (const a of [
    { ...box, kind: 'ellipse' as const },
    { ...box, kind: 'triangle' as const },
    { ...box, kind: 'star' as const },
    { ...box, angle: Math.PI / 4 },
    { ...box, radius: 36 },
  ]) {
    assert.equal(layerOverlap(a, rect(1, 1)), undefined);
    assert.ok(layerOverlap(a, rect(48, 48)));
  }
  assert.equal(layerOverlap(box, rect(100, 50)), undefined);
  assert.ok(layerOverlap(box, rect(99, 50)));
  assert.equal(layerOverlap(box, { ...box, opacity: 0 }), undefined);
  assert.equal(layerOverlap(box, { ...box, hidden: true }), undefined);
  const a = { ...rect(50, 40, 120, 8), angle: Math.PI / 4 };
  assert.equal(layerOverlap(a, { ...a, y: 55 }), undefined);
  assert.ok(layerOverlap(a, { ...a, angle: -Math.PI / 4 }));
});
test('layer overlap respects holes, curved edges and the interior of a hollow rectangle', () => {
  const outer = rect(0, 0, 100, 100);
  const cut = combineShapes([outer, rect(15, 15, 70, 70)], 'difference')!;
  assert.equal(layerOverlap(cut, rect(47, 54)), undefined);
  assert.ok(layerOverlap(cut, rect(10, 25)));
  const outline = { ...outer, outline: true, weight: 4 };
  assert.equal(layerOverlap(outline, rect(20, 35)), undefined);
  assert.ok(layerOverlap(outline, rect(2, 35)));
  const ring = { ...outline, kind: 'ellipse' as const };
  assert.equal(layerOverlap(ring, rect(25, 35)), undefined);
  assert.ok(layerOverlap(ring, rect(1, 49)));
  const path = shape('path', 0, 0, {
    closed: true,
    interior: '#abcdef',
    width: 100,
    height: 90,
    points: [
      [0, 30, 0, 0, 0, -40],
      [100, 30, 0, -40, 0, 0],
      [100, 90],
      [0, 90],
    ],
  });
  assert.equal(layerOverlap(path, rect(1, 1, 2, 2)), undefined);
  assert.equal(layerOverlap(path, rect(48, 2))?.approximate, true);
  const hit = layerOverlap(cut, outer)!;
  assert.equal(hit.regions[0].length, 2);
});
function example() {
  const master = shape('frame', 0, 0, { id: 'original', page: 'design', width: 360, height: 516 });
  const screen = shape('frame', 448, 520, {
    id: 'screen',
    width: 360,
    height: 516,
    instanceOf: master.id,
    overrides: ['text'],
    layoutLink: {},
  });
  const headline = shape('text', 44, 330, {
    id: 'title',
    parent: screen.id,
    width: 270,
    height: 87,
    name: 'Headline',
    text: 'Choose a date',
  });
  const action = shape('button', 24, 437, {
    id: 'action',
    parent: screen.id,
    width: 312,
    height: 54,
    text: 'Next',
  });
  const incoming = shape('text', 24, 376, {
    id: 'meeting',
    parent: master.id,
    page: 'design',
    name: 'Meeting time',
    text: '08:30',
    width: 288,
    height: 36,
  });
  const board = new Board({
    version: 1,
    title: 'Layout',
    pages: [
      { id: 'first', name: 'Workshop' },
      { id: 'design', name: 'Design' },
    ],
    shapes: [master, screen, headline, action, incoming],
  });
  const plan = () => reviewDesignLayers(board, [screen.id]);
  return { board, plan, screen, master, headline, action, incoming };
}
test('a contact preview is isolated and applying a suggestion only overrides the moved coordinate', () => {
  const { board, plan, screen, headline, incoming } = example();
  const before = board.graph(),
    review = plan(),
    row = review.changes[0];
  assert.match(row.warning!, /Overlaps Headline/);
  assert.equal(review.selected.length, 0);
  const preview = review.preview(screen.id);
  assert.equal(preview.highlights[0].regions.length, 1);
  assert.deepEqual([preview.highlights[0].x, preview.highlights[0].y], [448, 520]);
  preview.highlights[0].regions.length = 0;
  assert.equal(review.preview(screen.id).highlights[0].regions.length, 1);
  const pos = review.suggest(row.id)!;
  assert.deepEqual(pos, { x: 24, y: 286 });
  pos.y = 0;
  assert.equal(review.suggest(row.id)?.y, 286);
  const ids = [row.id],
    proposed = review.preview(screen.id, ids, ids);
  assert.ok(proposed.highlights[0].placed);
  assert.deepEqual(proposed.highlights[0].regions, []);
  const added = proposed.after.find((s) => s.instanceOf === incoming.id)!;
  assert.deepEqual(added.layoutLink, { y: 286 });
  assert.equal(layerOverlap(added, headline), undefined);
  assert.deepEqual(board.graph(), before);
  assert.equal(review.apply(ids, [], ids), 1);
  assert.deepEqual(
    board.get().shapes.find((s) => s.id === headline.id),
    headline,
  );
  const after = board.graph();
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
  const reopened = new Board(fromGraph(after));
  reopened.update(incoming.id, { x: 30, y: 380 });
  const moved = reopened.get().shapes.find((s) => s.id === added.id)!;
  assert.deepEqual([moved.x, moved.y], [30, 286]);
  assert.doesNotMatch(
    JSON.stringify(toGraph(reviewDocument(reopened.get()))),
    /layoutLink|highlights|instanceOf/,
  );
  assert.equal(presentationDocument(reopened.get()).data.shapes.find((s) => s.text === '08:30')?.y, 286);
  reopened.destroy();
  board.destroy();
});
test('an oversized layer has no suggestion and a stale placement cannot commit', () => {
  const { board, plan, incoming } = example();
  const stale = plan();
  board.update(incoming.id, { width: 380 });
  const impossible = plan(),
    id = impossible.changes[0].id;
  assert.match(impossible.changes[0].warning!, /outside/);
  assert.equal(impossible.suggest(id), undefined);
  const before = board.graph();
  assert.throws(() => impossible.apply([id], [], [id]), /No clear space/);
  assert.throws(() => stale.apply([], [], []), /board changed/);
  assert.deepEqual(board.graph(), before);
  board.destroy();
});
test('multiple placement suggestions remain stable and cannot collide with each other', () => {
  const { board, plan, incoming, screen } = example();
  board.edit([{ ...incoming, id: 'second', name: 'Second', text: '09:45' }]);
  const review = plan();
  const ids = review.changes.map((c) => c.id);
  const last = review.suggest(ids[1]);
  assert.ok(last);
  assert.ok(review.suggest(ids[0]));
  assert.deepEqual(review.suggest(ids[1]), last);
  const next = review.preview(screen.id, ids, ids).after.filter((s) => s.kind === 'text');
  assert.equal(next.length, 3);
  for (let i = 0; i < next.length; i++)
    for (let j = i + 1; j < next.length; j++) assert.equal(layerOverlap(next[i], next[j]), undefined);
  assert.equal(review.apply(ids, [], ids), 2);
  board.destroy();
});
test('layout review allows artwork inside a cutout and catches actual contact after moving it', () => {
  const { board, plan, screen, master, incoming } = example();
  const ring = combineShapes([rect(0, 0, 150, 150), rect(15, 15, 120, 120)], 'difference')!;
  const patch = { ...rect(20, 20), parent: master.id, page: master.page, name: 'Corner' };
  board.edit([{ ...ring, parent: screen.id }, patch], [incoming.id]);
  const safe = plan();
  assert.equal(safe.selected.length, 1);
  assert.equal(safe.changes[0].warning, undefined);
  board.update(patch.id, { x: 12 });
  const blocked = plan();
  assert.equal(blocked.selected.length, 0);
  assert.match(blocked.changes[0].warning!, /Overlaps/);
  board.destroy();
});
test('nested placements use the parent origin and stay inside the parent on acceptance', () => {
  const { board, plan, screen, master, incoming } = example();
  const nest = shape('frame', 32, 20, { page: master.page, parent: master.id, width: 160, height: 130 });
  const child = shape('frame', 52, 30, {
    parent: screen.id,
    width: 160,
    height: 130,
    instanceOf: nest.id,
    overrides: ['text'],
  });
  const label = shape('text', 138, 10, {
    parent: nest.id,
    page: master.page,
    text: 'Hello',
    width: 42,
    height: 24,
  });
  board.edit([nest, child, label], [incoming.id]);
  const review = plan();
  const row = review.changes[0];
  const highlight = review.preview(screen.id).highlights[0];
  assert.deepEqual([highlight.x, highlight.y], [500, 550]);
  const pos = review.suggest(row.id)!;
  assert.ok(pos.x >= 0 && pos.x <= 118 && pos.y >= 0 && pos.y <= 106);
  review.apply([row.id], [], [row.id]);
  const copy = board.get().shapes.find((s) => s.instanceOf === label.id)!;
  assert.equal(copy.parent, child.id);
  assert.equal(copy.x, pos.x);
  board.destroy();
});

test('diagonal strokes reserve the painted segment rather than the whole box', () => {
  const line = shape('line', 0, 0, { width: 120, height: 120, weight: 4 });
  assert.equal(layerOverlap(line, rect(5, 100)), undefined);
  assert.ok(layerOverlap(line, rect(60, 60)));
  assert.ok(layerOverlap({ ...line, flip: true }, rect(5, 112)));
  assert.equal(layerOverlap({ ...line, flip: true }, rect(5, 5)), undefined);
});
