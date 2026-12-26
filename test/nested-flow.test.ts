import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, reviewDocument, type Shape } from '../src/model';
import { presentationDocument } from '../src/presentation';
import { projectScene, copyShapes } from '../src/scene';
import {
  prototypeSource,
  prototypeFromNotes,
  canPrototype,
  planFlowPrototype,
  reviewPrototype,
  sourcePath,
} from '../src/storyboard';

function setup(
  options: { outer?: Partial<Shape>; lane?: Partial<Shape>; other?: Partial<Shape>; extra?: Shape[] } = {},
) {
  const outer = shape('frame', 900, 1200, {
    id: 'outer',
    z: 1,
    width: 820,
    height: 500,
    text: 'Internal plan',
    ...options.outer,
  });
  const lane = shape('frame', 84, 140, {
    id: 'lane',
    parent: 'outer',
    z: 2,
    width: 600,
    height: 230,
    padding: 28,
    gap: 68,
    layout: 'horizontal',
    text: 'Proofing',
    ...options.lane,
  });
  const other = shape('frame', 1840, 1000, {
    id: 'other',
    z: 3,
    width: 480,
    height: 550,
    text: 'Printing',
    ...options.other,
  });
  const draft = shape('note', 1700, 800, {
    id: 'draft',
    parent: 'lane',
    z: 4,
    width: 186,
    height: 124,
    text: 'Draft',
  });
  const review = shape('diamond', 0, 0, {
    id: 'review',
    parent: 'lane',
    z: 5,
    width: 200,
    height: 136,
    text: 'Approve?',
  });
  const finish = shape('ellipse', 48, 100, {
    id: 'finish',
    parent: 'other',
    z: 6,
    width: 180,
    height: 124,
    text: 'Send',
  });
  const privateText = shape('text', 20, 30, { parent: 'other', z: 7, text: 'Internal memo' });
  return new Board({
    version: 1,
    title: 'Studio',
    shapes: [
      outer,
      lane,
      other,
      draft,
      review,
      finish,
      privateText,
      { ...wire(draft, review), id: 'first', z: 8, text: 'Check' },
      { ...wire(review, finish), id: 'last', z: 9, text: 'Print' },
      ...(options.extra ?? []),
    ],
  });
}
const get = (b: Board, id: string) => b.query().find((s) => s.id === id)!;
test('nested flow uses display geometry for every source without rewriting authored offsets', () => {
  const board = setup(),
    before = board.graph(),
    peer = new Board(board.snapshot());
  const raw = get(board, 'draft'),
    ids = new Map(board.query().map((s) => [s.id, s]));
  assert.ok(!prototypeSource(raw) && prototypeSource(raw, ids));
  assert.ok(canPrototype([raw, get(board, 'review')], ids));
  assert.equal(sourcePath(raw, ids), 'Internal plan / Proofing');
  const plan = planFlowPrototype(board, 'draft');
  assert.deepEqual(plan.sources, ['draft', 'review', 'finish']);
  assert.deepEqual(plan.containers, ['outer', 'other']);
  assert.equal(plan.excluded, 0);
  assert.equal(plan.preview[0].x, 1012);
  assert.equal(plan.preview[0].y, 1800);
  assert.ok(plan.preview.filter((s) => s.kind === 'frame').every((f) => !f.parent));
  assert.deepEqual(board.graph(), before);
  const generated = plan.apply(),
    after = board.graph();
  assert.equal(get(board, 'draft').x, 1700);
  assert.equal(get(board, 'draft').y, 800);
  assert.equal(get(board, generated[0]).sourceNote, 'draft');
  assert.equal(reviewPrototype(board, generated[0]).count, 0);
  assert.deepEqual(new Board(after).graph(), after);
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), after);
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), before);
  assert.deepEqual(peer.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
});
test('nested flow orders unconnected selections by resolved coordinates and avoids overflow in a free parent', () => {
  const board = setup({ extra: [shape('rect', 50, 720, { parent: 'outer', height: 160, width: 180 })] });
  const nodes = [get(board, 'review'), get(board, 'draft')];
  const screens = prototypeFromNotes(
    nodes,
    board.query().filter((s) => s.kind !== 'wire'),
  );
  const frames = screens.filter((s) => s.kind === 'frame');
  assert.deepEqual(
    frames.map((f) => f.sourceNote),
    ['draft', 'review'],
  );
  assert.equal(frames[0].y, 2180);
  board.edit(screens);
  const action = board.query({ parent: frames[0].id }).find((s) => s.kind === 'button');
  assert.equal(action?.to, frames[1].id);
  assert.equal(action?.text, 'Approve?');
});
test('nested flow checks all ancestors, stops at unavailable branches, and rejects stale changes', () => {
  for (const patch of [{ hidden: true }, { locked: true }, { group: 'set' }]) {
    const board = setup({ outer: patch });
    assert.throws(() => planFlowPrototype(board, 'draft'), /Choose/);
    assert.throws(() => prototypeFromNotes([get(board, 'draft'), get(board, 'review')], board.query()));
    assert.equal(board.canUndo(), false);
    const off = setup({ other: patch });
    const flow = planFlowPrototype(off, 'draft');
    assert.equal(flow.excluded, 1);
    assert.deepEqual(flow.sources, ['draft', 'review']);
  }
  const b = setup(),
    pending = planFlowPrototype(b, 'draft');
  b.update('outer', { locked: true });
  assert.throws(() => pending.apply(), /changed/);
  b.undo();
  const screens = planFlowPrototype(b, 'draft').apply();
  b.update('lane', { hidden: true });
  assert.throws(() => reviewPrototype(b, screens[0]), /visible/);
  assert.equal(b.query({ kind: 'frame' }).length, 6);
});
test('nested flow honors wrapping grids and content sizing and does not recursively consume a generated screen', () => {
  const b = setup({
    outer: { layout: 'vertical', padding: 30, sizingY: 'hug' },
    lane: { layout: 'grid', width: 320, sizingY: 'hug', rowGap: 40 },
  });
  const world = new Map(projectScene(b.query()).map((s) => [s.id, s]));
  const plan = planFlowPrototype(b, 'draft');
  assert.ok(plan.preview[0].y >= world.get('outer')!.y + world.get('outer')!.height + 100);
  const screens = plan.apply();
  const local = shape('rect', 40, 20, { parent: screens[0], text: 'Local' });
  b.edit([local]);
  const ids = new Map(b.query().map((s) => [s.id, s]));
  assert.ok(!prototypeSource(local, ids));
  assert.throws(() => planFlowPrototype(b, local.id), /Choose/);
  assert.throws(() => reviewPrototype(b, screens[0], [local.id]), /visible/);
});
test('nested flow suggests newly connected steps, keeps the review local and includes all chosen steps in one undo', () => {
  const b = setup();
  b.edit([], ['last']);
  const screens = planFlowPrototype(b, 'draft').apply();
  const extra = shape('rect', 42, 268, { id: 'dispatch', parent: 'other', text: 'Dispatch' });
  b.edit([extra, wire(get(b, 'review'), get(b, 'finish')), wire(get(b, 'finish'), extra)]);
  const before = b.graph();
  const update = reviewPrototype(b, screens[1]);
  assert.deepEqual(update.connected, ['finish', 'dispatch']);
  const full = reviewPrototype(b, screens[0], update.connected);
  assert.deepEqual(full.connected, []);
  assert.equal(full.frames.length, 4);
  assert.deepEqual(before, b.graph());
  full.apply();
  assert.equal(reviewPrototype(b, screens[1]).count, 0);
  assert.equal(b.query({ kind: 'frame' }).filter((f) => f.sourceNote).length, 4);
  b.undo();
  assert.deepEqual(b.graph(), before);
  b.update('other', { locked: true });
  assert.deepEqual(reviewPrototype(b, screens[1]).connected, []);
  assert.throws(() => full.apply(), /changed/);
});
test('nested flow handoffs isolate source drawings only in flow scope and preserve links inside full copies', () => {
  const b = setup(),
    screens = planFlowPrototype(b, 'draft').apply();
  const playback = presentationDocument(b.get(), undefined, screens[0], 'flow');
  assert.equal(playback.data.shapes.filter((s) => s.kind === 'frame').length, 3);
  assert.doesNotMatch(JSON.stringify(playback), /Internal memo|sourceNote|storyRoot|Proofing|Internal plan/);
  assert.match(JSON.stringify(presentationDocument(b.get())), /Internal memo/);
  assert.doesNotMatch(JSON.stringify(reviewDocument(b.get())), /sourceNote|storyRoot/);
  const copy = copyShapes(b.query(), 500, 0);
  const draft = copy.find((s) => s.kind === 'note')!;
  assert.ok(draft.parent && draft.parent !== 'lane');
  assert.ok(copy.some((s) => s.sourceNote === draft.id));
  const source = b.query().filter((s) => s.kind === 'note' || s.kind === 'diamond');
  assert.throws(() => prototypeFromNotes(source, source), /visible/);
});
