import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, fromGraph, toGraph } from '../src/model';
import { projectScene, commentLocation, pinLocation } from '../src/projection';
import { comment } from '../src/comments';
import { duplicatePage } from '../src/pages';
import { copyFragment } from '../src/fragment';
function fixture() {
  const frame = shape('frame', 100, 150, { width: 500, height: 600 });
  const target = shape('rect', 40, 20, { parent: frame.id, width: 200, height: 100 });
  const point = commentLocation({ x: 190, y: 245 }, projectScene([frame, target])[1]);
  const question = { ...comment(point.x, point.y, 'Review this'), ...point };
  const reply = comment(0, 0, 'Reply', 'first', question);
  const board = new Board({ version: 1, title: 'Design', shapes: [frame, target, question, reply] });
  return { board, frame, target, question, reply };
}
function point(board: Board, id: string) {
  const { x, y } = projectScene(board.query()).find((s) => s.id === id)!;
  return [Math.round(x), Math.round(y)];
}
test('a root pin follows parent motion, resize, rotation, and auto layout without rewriting its fallback', () => {
  const { board, frame, target, question } = fixture();
  assert.deepEqual(question.pin, { u: 0.25, v: 0.75 });
  assert.equal(board.query({ anchor: target.id }).length, 1);
  const graph = board.graph();
  assert.deepEqual(
    graph.relations.find((r) => r.kind === 'anchor'),
    { from: 'shape:' + question.id, kind: 'anchor', target: 'shape:' + target.id },
  );
  assert.deepEqual(toGraph(fromGraph(graph)), graph);
  board.update(frame.id, { x: 200 });
  board.update(target.id, { width: 400, height: 200, angle: Math.PI / 2 });
  assert.deepEqual(point(board, question.id), [390, 170]);
  const layout = { layout: 'vertical' as const, padding: 10 };
  board.update(frame.id, layout);
  const world = projectScene(board.query()).find((s) => s.id === target.id)!;
  const loc = pinLocation(question, new Map([[target.id, world]]));
  assert.deepEqual(point(board, question.id), [Math.round(loc.x), Math.round(loc.y)]);
  assert.equal(board.query({ anchor: target.id })[0].x, 190);
  assert.deepEqual(point(new Board(board.snapshot()), question.id), point(board, question.id));
});
test('duplicate page remaps pins and replies, target deletion detaches at the last point and undo restores it', () => {
  const { board, frame, target, question } = fixture();
  const copy = duplicatePage(board, 'first');
  const [other] = board.query({ page: copy.id, kind: 'rect' });
  const [thread] = board.query({ anchor: other.id });
  assert.notEqual(thread.id, question.id);
  assert.equal(board.query({ replyTo: thread.id }).length, 1);
  assert.equal(
    copyFragment(board.query(), [frame.id]).shapes.some((s) => s.kind === 'comment'),
    false,
  );
  board.update(frame.id, { x: 500 });
  board.edit([], [target.id]);
  assert.deepEqual(point(board, question.id), [590, 245]);
  assert.equal(board.query().find((s) => s.id === question.id)?.anchor, undefined);
  assert.equal(board.query({ replyTo: question.id }).length, 1);
  board.undo();
  assert.equal(board.query({ anchor: target.id })[0].id, question.id);
});
test('pins reject invalid offsets, cross-page targets and anchors on replies', () => {
  const { board, target, question, reply } = fixture();
  const { anchor, pin } = question;
  const graph = board.graph();
  for (const patch of [
    { pin: { u: 0, v: 2 } },
    { pin: undefined },
    { anchor: reply.id },
    { anchor: undefined },
    { anchor: 'gone' },
  ])
    assert.throws(() => board.update(question.id, patch));
  assert.throws(() => board.update(reply.id, { anchor, pin }));
  assert.throws(() => board.update(target.id, { anchor, pin }));
  assert.deepEqual(board.graph(), graph);
  const page = duplicatePage(board, 'first');
  assert.throws(() =>
    board.update(question.id, { anchor: board.query({ page: page.id, kind: 'rect' })[0].id }),
  );
  assert.equal(board.query({ anchor: target.id })[0].id, question.id);
});
test('offline posting to a deleted object keeps the discussion and undo reattaches it', () => {
  const { frame, target, question } = fixture();
  const a = new Board({ version: 1, title: 'case', shapes: [frame, target] });
  const b = new Board(a.snapshot());
  a.edit([], [target.id]);
  b.edit([question]);
  const left = a.snapshot();
  a.merge(b.snapshot());
  b.merge(left);
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(b.query({ kind: 'comment' })[0].anchor, undefined);
  assert.deepEqual(point(a, question.id), [190, 245]);
  a.undo();
  b.merge(a.snapshot());
  assert.equal(b.query({ anchor: target.id })[0].id, question.id);
  assert.deepEqual(a.graph(), b.graph());
});
