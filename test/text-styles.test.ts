import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, fromGraph, toGraph, firstSheet } from '../src/model';
import { copyFragment } from '../src/fragment';
import { instantiate } from '../src/library';
const setup = () => {
  const a = shape('text', 0, 0, {
    text: 'Hello',
    size: 32,
    font: 'Georgia',
    lineHeight: 1.55,
    bold: true,
    ink: '#441100',
    letterSpacing: 0.02,
  });
  const b = shape('text', 100, 0, {
    text: 'Second',
    size: 14,
    page: 'other',
    ink: '#445566',
    align: 'right',
  });
  const c = shape('button', 0, 80, { text: 'Next' });
  const board = new Board({
    version: 1,
    title: 'Design',
    shapes: [a, b, c],
    pages: [firstSheet, { id: 'other', name: 'Other' }],
  });
  const id = board.saveTextStyle('Display', a, [a.id, b.id]);
  const get = (which: string) => board.query().find((v) => v.id === which)!;
  return { board, a, b, c, id, get };
};
test('typed styles update across pages and freeze resolved attributes on detach or delete', () => {
  const { board, a, b, id, get } = setup();
  assert.equal(board.query({ textStyle: id }).length, 2);
  assert.equal(get(b.id).size, 32);
  assert.equal(get(b.id).font, 'Georgia');
  assert.equal(get(b.id).ink, b.ink);
  assert.equal(get(b.id).text, b.text);
  assert.equal(get(b.id).align, 'right');
  board.format(b.id, 0, 2, 'italic', true);
  board.update(a.id, { size: 51, lineHeight: 1.3, letterSpacing: 0.05, font: 'monospace' });
  assert.equal(get(b.id).size, 51);
  assert.equal(get(b.id).marks?.[0].format, 'italic');
  const graph = board.graph();
  assert.equal(graph.entities.filter((e) => e.type === 'textStyle').length, 1);
  assert.equal(graph.relations.filter((r) => r.kind === 'textStyle').length, 2);
  assert.deepEqual(toGraph(fromGraph(graph)), graph);
  assert.deepEqual(new Board(board.snapshot()).graph(), graph);
  board.update(b.id, { textStyle: undefined });
  board.update(a.id, { size: 60 });
  assert.equal(get(b.id).size, 51);
  assert.equal(get(b.id).font, 'monospace');
  board.removeTextStyle(id);
  assert.equal(board.get().textStyles, undefined);
  assert.equal(get(a.id).size, 60);
  board.undo();
  assert.equal(get(a.id).textStyle, id);
  assert.equal(get(b.id).textStyle, undefined);
});
test('offline edits to size and tracking on separate linked layers survive merge and independent undo', () => {
  const { board: left, a, b } = setup();
  const right = new Board(left.snapshot());
  const sync = () => {
    const a = left.snapshot(),
      b = right.snapshot();
    left.merge(b);
    right.merge(a);
    assert.deepEqual(left.graph(), right.graph());
  };
  left.update(a.id, { size: 54 });
  right.update(b.id, { letterSpacing: 0.06 });
  sync();
  assert.equal(left.get().textStyles![0].size, 54);
  assert.equal(left.get().textStyles![0].letterSpacing, 0.06);
  left.undo();
  sync();
  assert.equal(right.get().textStyles![0].size, 32);
  assert.equal(right.get().textStyles![0].letterSpacing, 0.06);
});
test('instances, fragments and inline overrides do not accidentally change a typography library', () => {
  const { board, a, b, id, get } = setup();
  const instance = instantiate(get(a.id), 300, 300);
  assert.equal(instance.textStyle, undefined);
  board.edit([instance]);
  board.update(instance.id, { size: 18 });
  board.update(a.id, { size: 49 });
  assert.equal(get(b.id).size, 49);
  assert.equal(get(instance.id).size, 18);
  const fragment = copyFragment(board.query(), [a.id]);
  assert.equal(fragment.shapes[0].size, 49);
  assert.equal(fragment.shapes[0].textStyle, undefined);
  assert.equal(
    toGraph(fragment).relations.some((r) => r.kind === 'textStyle'),
    false,
  );
  assert.throws(() => board.update(instance.id, { textStyle: id }));
  assert.throws(() => board.update(b.id, { textStyle: 'unknown' }));
  assert.throws(() => board.saveTextStyle('   ', get(b.id)));
});
test('deleting a style while another editor applies it keeps the new label and yields an exportable document', () => {
  const { board: a, c, id } = setup(),
    b = new Board(a.snapshot());
  a.removeTextStyle(id);
  b.update(c.id, { textStyle: id });
  const left = a.snapshot();
  a.merge(b.snapshot());
  b.merge(left);
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(a.query({ kind: 'button' })[0].textStyle, undefined);
  assert.equal(a.query({ kind: 'button' })[0].text, 'Next');
});
test('a batch style assignment is atomic, reversible and independent of renames', () => {
  const { board, a, b, c, id, get } = setup();
  board.applyTextStyle(undefined, [a.id, b.id]);
  assert.equal(board.query({ textStyle: id }).length, 0);
  board.applyTextStyle(id, [b.id, c.id]);
  assert.equal(get(c.id).size, 32);
  assert.equal(get(c.id).text, c.text);
  board.renameTextStyle(id, 'Section title');
  assert.equal(board.get().textStyles![0].name, 'Section title');
  const graph = board.graph();
  assert.throws(() => board.applyTextStyle(undefined, [a.id, 'missing']));
  assert.throws(() => board.renameTextStyle(id, ''));
  assert.deepEqual(board.graph(), graph);
  board.undo();
  assert.equal(board.get().textStyles![0].name, 'Display');
  board.undo();
  assert.equal(board.query({ textStyle: id }).length, 0);
  board.undo();
  assert.equal(board.query({ textStyle: id }).length, 2);
});
