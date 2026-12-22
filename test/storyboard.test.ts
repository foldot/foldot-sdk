import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, fromGraph, shape, wire } from '../src/model';
import { canPrototype, prototypeFromNotes } from '../src/storyboard';
import { presentationDocument } from '../src/presentation';

test('notes yield an editable prototype in reading order without mutating its source', () => {
  const a = shape('note', 0, 1, { text: 'Join', page: 'work' }),
    b = shape('note', 220, 0, { text: 'Pick a seat', page: 'work' }),
    c = shape('note', 0, 300, { text: 'Ticket', page: 'work' });
  const notes = [c, b, a];
  const original = structuredClone(notes);
  const draft = prototypeFromNotes(notes, notes);
  assert.deepEqual(notes, original);
  assert.ok(draft.every((s) => s.page === 'work'));
  const frames = draft.filter((s) => s.kind === 'frame');
  assert.equal(frames[0].flowName, 'Flow 1');
  assert.equal(frames.filter((s) => s.flowName).length, 1);
  assert.equal(prototypeFromNotes(notes, [...notes, ...draft])[0].flowName, 'Flow 2');
  const buttons = draft.filter((s) => s.kind === 'button');
  assert.deepEqual(
    buttons.map((s) => s.text),
    ['Pick a seat', 'Ticket', 'Restart'],
  );
  assert.deepEqual(
    buttons.map((s) => s.to),
    [frames[1].id, frames[2].id, frames[0].id],
  );
  assert.equal(new Set(draft.map((s) => s.z)).size, draft.length);
  const board = new Board({
    version: 1,
    title: 'Workshop',
    pages: [{ id: 'work', name: 'Workshop' }],
    shapes: notes,
  });
  const before = board.graph();
  board.edit(draft);
  const exported = fromGraph(board.graph());
  assert.equal(presentationDocument(exported, 'work').data.shapes.length, draft.length);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(fromGraph(board.graph()), exported);
});

test('directed wires create branch buttons, prefer their labels and stay on the selected subgraph', () => {
  const a = shape('note', 310, 0, { text: 'Which day?' }),
    b = shape('note', 100, 0, { text: 'Saturday' }),
    c = shape('note', 520, 0, { text: 'Sunday' });
  const notes = [a, b, c];
  const draft = prototypeFromNotes(notes, [
    ...notes,
    { ...wire(a, b), text: 'Book Saturday' },
    wire(a, c),
    { ...wire(b, c), hidden: true },
    wire(b, shape('note', 10, 20)),
  ]);
  const frames = draft.filter((s) => s.kind === 'frame');
  const buttons = draft.filter((s) => s.kind === 'button');
  assert.equal(draft.find((s) => s.text === 'Which day?')?.parent, frames[0].id);
  assert.deepEqual(
    buttons.map((s) => s.text),
    ['Book Saturday', 'Sunday', 'Restart', 'Restart'],
  );
  assert.deepEqual(
    buttons.map((s) => s.to),
    [frames[1].id, frames[2].id, frames[0].id, frames[0].id],
  );
  assert.equal(canPrototype([a, { ...b, group: 'set' }]), false);
  assert.equal(canPrototype([a, { ...c, page: 'other' }]), false);
  assert.equal(canPrototype([a, { ...c, locked: true }]), false);
  assert.equal(canPrototype([a, { ...c, parent: 'frame' }]), false);
  assert.equal(canPrototype([a]), false);
});
