import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, fromGraph, maxBoardShapes, type Shape } from '../src/model';
import { planFlowPrototype, reviewPrototype, prototypeFromNotes, canPrototype } from '../src/storyboard';
import { presentationDocument, prototypeFlow } from '../src/presentation';
import { screenTitles } from '../src/screen-finder';

function sequence(count: number) {
  const nodes = Array.from({ length: count }, (_, i) =>
    shape(i % 2 ? 'rect' : 'note', 250 * (i % 4), Math.floor(i / 4) * 270, {
      id: 's' + i,
      z: i,
      text: 'Part ' + (i + 1),
    }),
  );
  const links = nodes.slice(1).map((s, i) => ({ ...wire(nodes[i], s), id: 'link' + i, z: count + i }));
  return { nodes, items: [...nodes, ...links] };
}
test('long flow numbers extend beyond two digits, preserve graph identity and play through the last screen', () => {
  const { nodes, items } = sequence(105);
  const board = new Board({ version: 1, title: 'Studio', shapes: items }),
    peer = new Board(board.snapshot()),
    before = board.graph();
  assert.ok(canPrototype(nodes));
  const draft = planFlowPrototype(board, 's0');
  assert.equal(draft.sources.length, 105);
  assert.equal(board.canUndo(), false);
  const ids = draft.apply();
  const after = board.graph();
  const seen = new Set<string>();
  for (const [i, id] of ids.entries()) {
    const children = board.query({ parent: id });
    const number = children.find((s) => s.storySlot?.role === 'index')!;
    const caption = String(i + 1).padStart(2, '0');
    assert.equal(number.text, caption);
    assert.equal(number.storySlot?.value, caption);
    assert.equal(children.find((s) => s.kind === 'button')?.to, ids[(i + 1) % 105]);
    seen.add(caption);
  }
  assert.equal(seen.size, 105);
  assert.equal(prototypeFlow(board.query(), ids[0])?.screens.length, 105);
  assert.equal(reviewPrototype(board, ids[99]).count, 0);
  const player = presentationDocument(board.get(), undefined, ids[0], 'flow');
  assert.equal(player.data.shapes.filter((s) => s.kind === 'frame').length, 105);
  assert.doesNotMatch(JSON.stringify(player), /storySlot|storyRoot|sourceNote/);
  assert.deepEqual(new Board(fromGraph(after)).graph(), after);
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), after);
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
  board.destroy();
  peer.destroy();
});
test('long flow append wraps at four screens per row with no duplicates, protects custom content and supports undo', () => {
  const { items, nodes } = sequence(24);
  const board = new Board({ version: 1, title: 'Studio', shapes: items });
  const first = prototypeFromNotes(nodes.slice(0, 10), board.query());
  board.edit(first);
  const root = first[0];
  const custom = board.query({ parent: root.id }).find((s) => s.storySlot?.role === 'title')!;
  board.update(custom.id, { text: 'Edited by hand' });
  board.update('s0', { text: 'Revised' });
  const before = board.graph();
  const partial = reviewPrototype(board, root.id);
  assert.equal(partial.connected.length, 14);
  const review = reviewPrototype(board, root.id, partial.connected);
  assert.equal(review.frames.length, 24);
  assert.equal(review.connected.length, 0);
  assert.equal(review.additions.filter((s) => s.kind === 'frame').length, 14);
  assert.deepEqual(board.graph(), before);
  review.apply();
  const frames = board.query({ kind: 'frame' });
  assert.equal(frames.length, 24);
  const positions = new Set(frames.map((f) => f.x + ',' + f.y));
  assert.equal(positions.size, 24);
  assert.equal(new Set(frames.map((f) => f.x)).size, 4);
  assert.equal(new Set(frames.map((f) => f.y)).size, 6);
  assert.equal(board.query({ parent: root.id }).find((s) => s.id === custom.id)?.text, 'Edited by hand');
  assert.equal(reviewPrototype(board, root.id).count, 0);
  assert.equal(prototypeFlow(board.query(), root.id)?.screens.length, 24);
  board.undo();
  assert.deepEqual(board.graph(), before);
});
test('long flow review rejects stale additions, keeps the peer text and can extend a linked design', () => {
  const { items, nodes } = sequence(19);
  const template = shape('frame', 0, 2400, { id: 'master', width: 400, height: 540, text: 'Layout' });
  const title = shape('text', 20, 32, { parent: 'master', id: 'heading' });
  const action = shape('button', 20, 414, { parent: 'master', id: 'action' });
  const board = new Board({ version: 1, title: 'Studio', shapes: [...items, template, title, action] });
  const design = { frame: 'master', title: 'heading', action: 'action', linked: true, followLayout: true };
  const screens = prototypeFromNotes(nodes.slice(0, 4), board.query(), design);
  board.edit(screens);
  const review = reviewPrototype(
    board,
    screens[0].id,
    nodes.slice(4).map((s) => s.id),
    design,
  );
  const peer = new Board(board.snapshot());
  peer.update('s15', { text: 'Peer revision' });
  board.merge(peer.snapshot());
  assert.throws(() => review.apply(), /changed/);
  const latest = reviewPrototype(
    board,
    screens[0].id,
    nodes.slice(4).map((s) => s.id),
    design,
  );
  latest.apply();
  assert.equal(board.query({ kind: 'frame', instanceOf: 'master' }).length, 19);
  assert.equal(
    board.query({ parent: latest.frames[15] }).find((s) => s.storySlot?.role === 'title')?.text,
    'Peer revision',
  );
  board.undo();
  assert.equal(board.query().find((s) => s.id === 's15')?.text, 'Peer revision');
});
test('long flow planning preflights remaining object capacity without building a huge template batch', () => {
  const { nodes, items } = sequence(10);
  const template = shape('frame', 0, 2400, { id: 'master', width: 400, height: 540, text: 'Layout' });
  const title = shape('text', 20, 32, { parent: 'master', id: 'heading' });
  const action = shape('button', 20, 414, { parent: 'master', id: 'action' });
  const extra = Array.from({ length: Math.floor(maxBoardShapes / 10) }, (_, i) =>
    shape('rect', 5, 5, { id: 'extra' + i, parent: template.id }),
  );
  const board = new Board({
    version: 1,
    title: 'Studio',
    shapes: [...items, template, title, action, ...extra],
  });
  assert.throws(
    () => planFlowPrototype(board, nodes[0].id, { frame: 'master', title: 'heading', action: 'action' }),
    /Not enough room/,
  );
  assert.equal(board.canUndo(), false);
  assert.equal(board.query({ kind: 'frame' }).length, 1);
  board.destroy();
});
test('screen titles prefer generated headings, skip hidden, dynamic, numeric and unrelated layers', () => {
  const frame = shape('frame', 0, 0, { id: 'one', text: 'Overview' });
  const other = shape('frame', 0, 0, { id: 'two', text: 'Details' });
  const label = (text: string, patch: Partial<Shape> = {}) =>
    shape('text', 0, 0, { parent: 'one', text, ...patch });
  const items = [
    frame,
    other,
    label('001', { size: 200 }),
    label('Ignore', { size: 150, hidden: true }),
    label('Dynamic', { displayVariable: 'price', size: 100 }),
    label('Label', { size: 20 }),
    label('Small', { size: 10 }),
    label('Unrelated', { parent: 'other', size: 99 }),
  ];
  assert.deepEqual(screenTitles([frame, other], items), ['Label', 'Details']);
  items.push(label('Title', { size: 12, storySlot: { role: 'title', value: 'Title' } }));
  assert.deepEqual(screenTitles([frame], items), ['Title']);
});
