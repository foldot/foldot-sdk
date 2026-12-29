import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  Board,
  shape,
  wire,
  diagramKinds,
  fromGraph,
  reviewDocument,
  toGraph,
  type Shape,
} from '../src/model';
import {
  planFlowPrototype,
  prototypeFromNotes,
  canPrototype,
  reviewPrototype,
  prototypeSources,
} from '../src/storyboard';
import { changeShapes } from '../src/change-shape';
import { presentationDocument, prototypeFlow } from '../src/presentation';
import { diagramPaths, bendBounds } from '../src/connector';
import { copyShapes } from '../src/scene';

function setup(extra: Shape[] = []) {
  const a = shape('note', 0, 300, { id: 'draft', text: 'Send draft', z: 1 });
  const b = shape('diamond', 400, 300, {
    id: 'decision',
    text: 'Approve?',
    z: 2,
    fill: '#147469',
    ink: '#FFFFFF',
  });
  const c = shape('ellipse', 800, 0, { id: 'print', text: 'Print', z: 3 });
  const d = shape('rect', 800, 550, { id: 'revise', text: 'Revise', z: 4 });
  const e = shape('rect', 0, 0, { id: 'prior', text: 'Not in scope', z: 5 });
  const shapes = [
    a,
    b,
    c,
    d,
    e,
    ...[
      [a, b, 'Review'],
      [b, c, 'Yes'],
      [b, d, 'Edit'],
      [d, a, 'Send again'],
      [e, a, 'Before'],
    ].map(([from, to, text], i) => ({
      ...wire(from as Shape, to as Shape),
      id: 'edge' + i,
      text: text as string,
      z: 10 + i,
      ...(i === 3 ? { fromPort: 'bottom' as const, toPort: 'bottom' as const, bend: 480 } : {}),
    })),
    ...extra,
  ];
  return new Board({ version: 1, title: 'Studio', shapes });
}
const find = (b: Board, id: string) => b.get().shapes.find((s) => s.id === id)!;
test('prototype from flow follows directed branches and cycles without changing the source or copying upstream steps', () => {
  const board = setup(),
    before = board.graph(),
    peer = new Board(board.snapshot());
  const plan = planFlowPrototype(board, 'draft');
  assert.deepEqual(plan.sources, ['draft', 'decision', 'print', 'revise']);
  assert.equal(plan.excluded, 0);
  assert.deepEqual(board.graph(), before);
  assert.equal(board.canUndo(), false);
  const frames = plan.preview.filter((s) => s.kind === 'frame');
  const paths = diagramPaths(board.query({ kind: 'wire' }), new Map(board.query().map((s) => [s.id, s])));
  for (const box of bendBounds(paths)) assert.ok(frames.every((f) => f.y >= box.y + box.height + 99));
  const buttons = (id: string) =>
    plan.preview.filter((s) => s.parent === id && s.kind === 'button').map((s) => [s.text, s.to]);
  assert.deepEqual(buttons(frames[1].id), [
    ['Yes', frames[2].id],
    ['Edit', frames[3].id],
  ]);
  assert.deepEqual(buttons(frames[2].id), [['Restart', frames[0].id]]);
  assert.deepEqual(buttons(frames[3].id), [['Send again', frames[0].id]]);
  plan.preview[0].text = 'External edit';
  const ids = plan.apply();
  assert.equal(find(board, ids[0]).text, 'Screen 01');
  assert.deepEqual(
    ids,
    frames.map((f) => f.id),
  );
  assert.equal(prototypeFlow(board.query(), ids[0])?.screens.length, 4);
  assert.equal(reviewPrototype(board, ids[1]).count, 0);
  const after = board.graph();
  assert.deepEqual(new Board(after).graph(), after);
  assert.equal(after.relations.filter((r) => r.kind === 'sourceNote').length, 4);
  assert.equal(after.relations.filter((r) => r.kind === 'storyRoot').length, 3);
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), after);
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(before, board.graph());
  assert.deepEqual(peer.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
  assert.throws(() => plan.apply(), /changed/);
});
test('prototype from flow retains distinct parallel choices, supports explicit links and starts in a cycle', () => {
  const board = setup();
  board.update('revise', { to: 'draft' });
  board.edit([{ ...wire(find(board, 'decision'), find(board, 'print')), text: 'Ready', z: 60 }]);
  const plan = planFlowPrototype(board, 'revise');
  assert.deepEqual(plan.sources, ['revise', 'draft', 'decision', 'print']);
  const ids = plan.apply();
  assert.deepEqual(
    board
      .query({ parent: ids[2] })
      .filter((s) => s.kind === 'button')
      .map((s) => s.text),
    ['Yes', 'Edit', 'Ready'],
  );
  assert.equal(reviewPrototype(board, ids[0]).count, 0);
  board.undo();
  board.edit([], ['edge3']);
  assert.equal(planFlowPrototype(board, 'revise').sources.length, 4);
});
test('prototype from flow ignores hidden wires, reports inaccessible destinations and never walks through them', () => {
  for (const patch of [{ hidden: true }, { locked: true }, { group: 'locked-group' }]) {
    const board = setup();
    board.update('revise', patch);
    const plan = planFlowPrototype(board, 'draft');
    assert.deepEqual(plan.sources, ['draft', 'decision', 'print']);
    assert.equal(plan.excluded, 1);
    board.update('edge2', { hidden: true });
    assert.equal(planFlowPrototype(board, 'draft').excluded, 0);
    board.update('edge1', { hidden: true });
    assert.throws(() => planFlowPrototype(board, 'decision'), /Connect/);
    board.update('draft', patch);
    assert.throws(() => planFlowPrototype(board, 'draft'), /Choose/);
  }
});
test('prototype from flow rejects a stale draft, follows more than twelve reachable steps and keeps a smaller explicit selection', () => {
  const nodes = Array.from({ length: 13 }, (_, i) =>
    shape('rect', 250 * i, 0, { id: 's' + i, text: 'Part ' + i, z: i }),
  );
  const board = new Board({
    version: 1,
    title: 'Sequence',
    shapes: [...nodes, ...nodes.slice(1).map((s, i) => wire(nodes[i], s))],
  });
  assert.equal(planFlowPrototype(board, 's0').sources.length, 13);
  assert.equal(board.canUndo(), false);
  const plan = planFlowPrototype(board, 's1');
  assert.equal(plan.sources.length, 12);
  const peer = new Board(board.snapshot());
  peer.update('s2', { text: 'Revised' });
  board.merge(peer.snapshot());
  assert.throws(() => plan.apply(), /changed/);
  assert.equal(board.query({ kind: 'frame' }).length, 0);
  assert.equal(
    prototypeFromNotes(nodes.slice(0, 4), board.query()).filter((s) => s.kind === 'frame').length,
    4,
  );
});
test('prototype from flow updates linked shape content, protects edited layers and omits source references in playback', () => {
  const board = setup();
  const ids = planFlowPrototype(board, 'draft').apply();
  const originalTitle = board.query({ parent: ids[1] }).find((s) => s.storySlot?.role === 'title')!;
  board.update(originalTitle.id, { text: 'Manual headline' });
  board.update('decision', { text: 'Revised heading', fill: '#124753' });
  board.update('edge2', { text: 'Revise again' });
  const plan = reviewPrototype(board, ids[0]);
  assert.ok(plan.changes.some((c) => c.kept === 'Edited manually'));
  const before = board.graph();
  plan.apply();
  assert.equal(find(board, originalTitle.id).text, 'Manual headline');
  assert.equal(board.query({ parent: ids[1] }).find((s) => s.storySlot?.role === 'accent')?.fill, '#124753');
  assert.ok(board.query({ parent: ids[1] }).some((s) => s.text === 'Revise again'));
  const slides = presentationDocument(board.get(), undefined, ids[0], 'flow');
  assert.doesNotMatch(JSON.stringify(slides), /sourceNote|storyRoot|storySlot|Not in scope|Revised heading/);
  assert.doesNotMatch(JSON.stringify(toGraph(reviewDocument(board.get()))), /sourceNote|storyRoot|storySlot/);
  board.undo();
  assert.deepEqual(board.graph(), before);
  assert.ok(changeShapes(board, ['decision'], 'star').ok);
  assert.equal(find(board, ids[1]).sourceNote, 'decision');
  const duplicate = copyShapes(board.query(), 20, 40);
  const root = duplicate.find((s) => s.kind === 'frame' && s.flowName)!;
  assert.equal(prototypeSources(duplicate, root.id)?.length, 4);
  assert.ok(duplicate.some((s) => s.kind === 'star' && duplicate.some((f) => f.sourceNote === s.id)));
  board.edit([], ['decision']);
  assert.equal(find(board, ids[1]).sourceNote, undefined);
  board.undo();
  assert.equal(find(board, ids[1]).sourceNote, 'decision');
});
test('prototype from flow supports every diagram kind, manual selection and templates on another page', () => {
  for (const kind of diagramKinds) {
    const a = shape(kind, 0, 100, { id: 'a', text: 'Start', z: 1 }),
      b = shape('note', 400, 105, { id: 'b', text: 'Finish', z: 2 });
    assert.ok(canPrototype([a, b]));
    const frame = shape('frame', 0, 0, { id: 'design', width: 400, height: 540, page: 'designs' });
    const title = shape('text', 20, 32, { parent: 'design', id: 'heading', page: 'designs' });
    const action = shape('button', 20, 414, { parent: 'design', id: 'action', page: 'designs' });
    const board = new Board({
      version: 1,
      title: 'Sample',
      pages: [
        { id: 'first', name: 'Flow' },
        { id: 'designs', name: 'Design' },
      ],
      shapes: [a, b, wire(a, b), frame, title, action],
    });
    const plan = planFlowPrototype(board, 'a', {
      frame: 'design',
      title: 'heading',
      action: 'action',
      linked: true,
    });
    const ids = plan.apply();
    assert.equal(ids.length, 2);
    assert.equal(find(board, ids[0]).instanceOf, 'design');
    assert.equal(find(board, ids[0]).sourceNote, 'a');
    assert.equal(reviewPrototype(board, ids[1]).count, 0);
    assert.deepEqual(new Board(fromGraph(board.graph())).graph(), board.graph());
  }
});

test('parallel captions keep separate actions while blank, hidden, direct and duplicate links collapse', () => {
  const b = setup();
  b.update('decision', { to: 'print' });
  const extra = ['  ', 'Yes', '送   印', '送 印', 'Private'].map((text, i) => ({
    ...wire(find(b, 'decision'), find(b, 'print')),
    text,
    id: 'extra' + i,
    z: 60 + i,
    ...(i === 4 && { hidden: true }),
  }));
  b.edit(extra);
  const plan = planFlowPrototype(b, 'decision');
  assert.equal(plan.sources.length, 4);
  const [first, print, revise] = plan.apply();
  const buttons = b.query({ parent: first }).filter((s) => s.kind === 'button');
  assert.deepEqual(
    buttons.map((s) => [s.text, s.to]),
    [
      ['Yes', print],
      ['Edit', revise],
      ['送 印', print],
    ],
  );
  assert.equal(find(b, first).height, 492);
  assert.deepEqual(
    buttons.map((s) => s.y),
    [298, 358, 418],
  );
  assert.equal(prototypeFlow(b.query(), first)?.screens.length, 4);
  const playback = presentationDocument(b.get(), undefined, first, 'flow').data;
  assert.ok(playback.shapes.some((s) => s.kind === 'button' && s.text === '送 印'));
  assert.doesNotMatch(JSON.stringify(playback), /Private|storySlot|sourceNote/);
  const restored = new Board(b.graph());
  assert.deepEqual(reviewPrototype(restored, first).changes, []);
  b.update('print', { locked: true });
  assert.equal(planFlowPrototype(b, 'decision').excluded, 1);
});

test('reviewing parallel routes preserves surviving IDs on insert, rename and removal, even with an older one-button layout', () => {
  const b = setup();
  const from = find(b, 'draft'),
    to = find(b, 'decision');
  const [first, second] = planFlowPrototype(b, from.id).apply();
  const buttons = () =>
    b
      .query({ parent: first })
      .filter((s) => s.kind === 'button')
      .sort((a, b) => a.y - b.y);
  const original = buttons()[0];
  const edge = { ...wire(from, to), id: 'early', text: 'Proof', z: 8 };
  b.edit([edge]);
  const before = b.graph();
  const plan = reviewPrototype(b, second);
  assert.deepEqual(plan.changes, [{ screen: 'Screen 01', field: 'Button', after: 'Proof' }]);
  plan.apply();
  const [proof, review] = buttons();
  assert.equal(review.id, original.id);
  assert.deepEqual(
    buttons().map((s) => [s.text, s.to]),
    [
      ['Proof', second],
      ['Review', second],
    ],
  );
  b.undo();
  assert.deepEqual(b.graph(), before);
  b.redo();
  b.update('early', { text: 'Preview' });
  const change = reviewPrototype(b, first);
  assert.equal(change.count, 1);
  change.apply();
  assert.equal(find(b, proof.id).text, 'Preview');
  assert.equal(find(b, original.id).text, 'Review');
  b.edit([], ['early']);
  const remove = reviewPrototype(b, first);
  assert.equal(remove.count, 1);
  remove.apply();
  assert.deepEqual(buttons(), [original]);
  assert.deepEqual(reviewPrototype(b, first).changes, []);
});

test('parallel review protects custom buttons and detects changed counts per destination', () => {
  const b = setup();
  b.edit([{ ...wire(find(b, 'decision'), find(b, 'print')), id: 'other', text: 'Later', z: 70 }]);
  const [first, print, revise] = planFlowPrototype(b, 'decision').apply();
  const actions = () =>
    b
      .query({ parent: first })
      .filter((s) => s.kind === 'button')
      .sort((a, b) => a.y - b.y);
  const [yes, edit, later] = actions();
  b.update('other', { to: 'revise' });
  reviewPrototype(b, first).apply();
  assert.deepEqual(
    actions().map((s) => s.to),
    [print, revise, revise],
  );
  assert.equal(actions()[0].id, yes.id);
  assert.equal(actions()[1].id, edit.id);
  const tail = actions()[2];
  assert.equal(tail.id, later.id);
  assert.equal(tail.sourceWire, 'other');
  assert.equal(tail.to, revise);
  assert.deepEqual(reviewPrototype(b, first).changes, []);
  b.update(edit.id, { text: 'My changes' });
  b.update('edge2', { text: 'Update' });
  b.update('other', { text: 'Schedule' });
  const change = reviewPrototype(b, first);
  assert.equal(change.count, 1);
  assert.ok(change.changes.some((c) => c.kept && c.before === 'My changes'));
  change.apply();
  assert.equal(find(b, edit.id).text, 'My changes');
  assert.equal(find(b, tail.id).text, 'Schedule');
  b.edit([], ['edge2']);
  const protect = reviewPrototype(b, first);
  assert.ok(protect.changes.some((c) => c.field === 'Navigation' && c.kept));
  protect.apply();
  assert.equal(find(b, edit.id).text, 'My changes');
  assert.equal(actions().length, 3);
});

test('abbreviated choices cannot shadow a literal caption to the same step', () => {
  const b = setup();
  const from = find(b, 'draft'),
    to = find(b, 'decision');
  const summary = '12345678…abcdefgh';
  const labels = ['12345678 the full description abcdefgh', '1 · ' + summary, '2 · ' + summary];
  b.edit(labels.map((text, i) => ({ ...wire(from, to), id: 'label' + i, text, z: i + 80 })));
  const [first] = planFlowPrototype(b, from.id).apply();
  const names = b
    .query({ parent: first })
    .filter((s) => s.kind === 'button')
    .map((s) => s.text);
  assert.deepEqual(names, ['Review', '3 · ' + summary, labels[1], labels[2]]);
  assert.deepEqual(reviewPrototype(b, first).changes, []);
});

test('long parallel labels remain distinguishable on a cycle, including copy, undo and stale peer changes', () => {
  const b = setup();
  const from = find(b, 'draft'),
    to = find(b, 'decision');
  const prefix = '🟢'.repeat(26);
  b.edit(
    ['Today', 'Tomorrow'].map((text, i) => ({
      ...wire(from, to),
      text: prefix + text,
      id: 'choice' + i,
      z: 50 + i,
    })),
  );
  const peer = new Board(b.snapshot());
  const before = b.graph();
  const [first] = planFlowPrototype(b, from.id).apply();
  const names = b
    .query({ parent: first })
    .filter((s) => s.kind === 'button')
    .map((s) => s.text);
  assert.equal(new Set(names).size, 3);
  assert.ok(names[1].endsWith('Today') && names[2].endsWith('Tomorrow'));
  assert.ok(names.every((s) => s.length <= 50 && !s.includes('�')));
  peer.merge(b.snapshot());
  assert.deepEqual(peer.graph(), b.graph());
  b.undo();
  assert.deepEqual(b.graph(), before);
  b.redo();
  const copy = copyShapes(b.query(), 20, 40);
  const copied = copy.find((s) => s.flowName)!;
  assert.deepEqual(
    reviewPrototype(new Board({ version: 1, title: 'Copy', shapes: copy }), copied.id).changes,
    [],
  );
  b.update('choice0', { text: 'Now' });
  const stale = reviewPrototype(b, first);
  peer.update('choice1', { text: 'Later' });
  b.merge(peer.snapshot());
  assert.throws(() => stale.apply(), /changed/);
  reviewPrototype(b, first).apply();
  assert.deepEqual(
    b
      .query({ parent: first })
      .filter((s) => s.kind === 'button')
      .map((s) => s.text),
    ['Review', 'Now', 'Later'],
  );
  assert.deepEqual(reviewPrototype(b, first).changes, []);
});
