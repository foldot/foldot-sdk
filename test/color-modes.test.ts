import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, toGraph, fromGraph } from '../src/model';
import { instantiate } from '../src/library';
import { pageFragment } from '../src/transfer';

function kit() {
  const left = shape('frame', 0, 0, { id: 'left' }),
    right = shape('frame', 500, 0, { id: 'right' }),
    nested = shape('frame', 0, 0, { id: 'child', parent: 'right' });
  const button = shape('button', 0, 0, { id: 'button', parent: 'left', library: true });
  const title = shape('text', 0, 0, { id: 'title', parent: 'child' });
  const caption = shape('text', 0, 0, { id: 'caption', parent: 'left' });
  const board = new Board({
    version: 1,
    title: 'Layout',
    shapes: [left, right, nested, button, title, caption],
  });
  board.saveColor('Accent', '#005599', ['button', 'title', 'caption'], 'accent');
  board.saveColor('Paper', '#ffffff', ['left', 'right'], 'paper');
  const copy = { ...instantiate(button, 100, 100), id: 'copy', parent: 'right' };
  board.edit([copy]);
  const mode = board.createColorMode('Night', ['right']);
  const find = (id: string) => board.get().shapes.find((s) => s.id === id)!;
  return { board, mode, find };
}
test('nested frames inherit scoped values and resolve a shared style as text ink or shape fill', () => {
  const { board, mode, find } = kit();
  board.setModeColor(mode, 'accent', '#f9d326');
  board.setModeColor(mode, 'paper', '#132541');
  assert.equal(find('left').fill, '#ffffff');
  assert.equal(find('right').fill, '#132541');
  assert.equal(find('title').ink, '#f9d326');
  assert.equal(find('button').fill, '#005599');
  assert.equal(find('copy').fill, '#f9d326');
  board.update('copy', { fill: '#aaffde' });
  board.update('title', { ink: '#f3aabb' });
  assert.equal(find('copy').fill, '#aaffde');
  assert.equal(find('caption').ink, '#005599');
  assert.equal(board.get().colorModes![0].values.accent, '#f3aabb');
  board.update('copy', { overrides: [] });
  assert.equal(find('copy').fill, '#f3aabb');
  const dim = board.createColorMode('Dim', ['child'], mode);
  board.setModeColor(dim, 'accent', '#111111');
  assert.equal(find('title').ink, '#111111');
  assert.equal(find('copy').fill, '#f3aabb');
  board.applyColorMode(undefined, ['child']);
  assert.equal(find('title').ink, '#f3aabb');
  board.undo();
  assert.equal(find('title').ink, '#111111');
  assert.deepEqual(new Board(board.snapshot()).graph(), board.graph());
  assert.deepEqual(toGraph(fromGraph(board.graph())), board.graph());
});
test('editing different mode colors offline merges values, then reverts each writer independently', () => {
  const { board: a, mode } = kit(),
    b = new Board(a.snapshot());
  const sync = () => {
    const one = a.snapshot(),
      two = b.snapshot();
    a.merge(two);
    b.merge(one);
    assert.deepEqual(a.graph(), b.graph());
  };
  a.setModeColor(mode, 'accent', '#889900');
  b.setModeColor(mode, 'paper', '#110022');
  sync();
  assert.deepEqual(a.get().colorModes![0].values, { accent: '#889900', paper: '#110022' });
  a.undo();
  sync();
  assert.deepEqual(a.get().colorModes![0].values, { paper: '#110022' });
  b.undo();
  sync();
  assert.deepEqual(a.get().colorModes![0].values, {});
});
test('detach, removal and portable fragments retain correct appearance without exposing private palettes', () => {
  const { board, mode, find } = kit();
  board.setModeColor(mode, 'accent', '#ee0099');
  const part = pageFragment(board.get(), 'first', ['right']);
  assert.doesNotMatch(JSON.stringify(toGraph(part)), /Night|colorMode|Accent/);
  assert.equal(part.shapes.find((s) => s.id === 'title')?.ink, '#ee0099');
  board.update('title', { style: undefined });
  board.setModeColor(mode, 'accent', '#888888');
  assert.equal(find('title').ink, '#ee0099');
  board.removeColorMode(mode);
  assert.equal(find('copy').fill, '#005599');
  assert.equal(find('right').colorMode, undefined);
  board.undo();
  assert.equal(find('copy').fill, '#888888');
  board.removeColor('accent');
  assert.equal(board.get().colorModes![0].values.accent, undefined);
  board.undo();
  assert.equal(find('copy').fill, '#888888');
});
test('invalid mode actions leave the prior graph intact and a deleted mode cannot leave a dangling frame link', () => {
  const { board: a, mode } = kit();
  const baseline = a.graph();
  assert.throws(() => a.applyColorMode(mode, ['title']));
  assert.throws(() => a.applyColorMode('unknown', ['left']));
  assert.throws(() => a.setModeColor(mode, 'accent', 'invalid'));
  assert.throws(() => a.createColorMode(''));
  assert.deepEqual(a.graph(), baseline);
  const b = new Board(a.snapshot());
  a.removeColorMode(mode);
  b.applyColorMode(mode, ['left']);
  const x = a.snapshot(),
    y = b.snapshot();
  a.merge(y);
  b.merge(x);
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(a.query({ colorMode: mode }).length, 0);
});
test('a concurrent edit to a removed mode does not leave orphaned style references', () => {
  const { board: a, mode } = kit();
  const b = new Board(a.snapshot());
  a.removeColorMode(mode);
  b.setModeColor(mode, 'accent', '#12eeff');
  const x = a.snapshot(),
    y = b.snapshot();
  a.merge(y);
  b.merge(x);
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(a.get().colorModes, undefined);
  assert.equal(a.query({ colorMode: mode }).length, 0);
  a.undo();
  b.merge(a.snapshot());
  assert.deepEqual(a.graph(), b.graph());
});
test('a pasted page remaps modes and referenced colors while omitting unbound palette names', async () => {
  const { board, mode } = kit();
  board.setModeColor(mode, 'accent', '#ddaacc');
  board.saveColor('Private', '#eeddcc', [], 'unused');
  board.setModeColor(mode, 'unused', '#9876ff');
  board.createColorMode('Secret');
  const source = board.get();
  const { placePage } = await import('../src/transfer');
  const part = pageFragment(source, 'first');
  const copy = placePage(part, [], { x: 0, y: 0 }, undefined, source);
  const result = new Board({ version: 1, title: 'New', ...copy });
  assert.equal(result.get().colorModes?.length, 1);
  assert.notEqual(result.get().colorModes?.[0].id, mode);
  assert.equal(result.get().styles?.length, 2);
  assert.doesNotMatch(JSON.stringify(result.graph()), /Private|Secret|9876ff|style:accent/);
  assert.equal(
    result.query({ kind: 'text' }).some((s) => s.ink === '#ddaacc'),
    true,
  );
});
test('instances use the palette at the destination, even when the master is inside a different mode', () => {
  const { board, mode, find } = kit();
  board.setModeColor(mode, 'accent', '#f9d326');
  board.applyColorMode(mode, ['left']);
  board.applyColorMode(undefined, ['right']);
  assert.equal(find('button').fill, '#f9d326');
  assert.equal(find('copy').fill, '#005599');
  board.update('copy', { parent: 'left' });
  assert.equal(find('copy').fill, '#f9d326');
  board.update('copy', { parent: undefined });
  assert.equal(find('copy').fill, '#005599');
  board.undo();
  assert.equal(find('copy').fill, '#f9d326');
  board.redo();
  const replica = new Board(board.snapshot());
  assert.deepEqual(replica.graph(), board.graph());
  replica.update('copy', { text: 'Destination' });
  board.removeColor('accent');
  board.merge(replica.snapshot());
  replica.merge(board.snapshot());
  assert.deepEqual(replica.graph(), board.graph());
  assert.equal(find('copy').fill, '#005599');
  assert.equal(find('copy').text, 'Destination');
  assert.deepEqual(find('copy').overrides?.slice().sort(), ['fill', 'text']);
  board.undo();
  assert.equal(find('copy').fill, '#005599');
  assert.equal(find('copy').text, 'Destination');
  assert.deepEqual(find('copy').overrides, ['text']);
});

test('removing a named paint preserves each appearance and keeps same-color instances linked', () => {
  const { board, mode, find } = kit();
  board.setModeColor(mode, 'accent', '#dd4455');
  const sibling = { ...instantiate(find('button'), 0, 0), id: 'sibling' };
  const heading = { ...instantiate(find('caption'), 0, 0), parent: 'right', id: 'heading' };
  board.edit([sibling, heading]);
  board.removeColor('accent');
  assert.equal(find('copy').fill, '#dd4455');
  assert.equal(find('heading').ink, '#dd4455');
  assert.deepEqual(find('copy').overrides, ['fill']);
  assert.deepEqual(find('heading').overrides, ['ink']);
  assert.deepEqual(find('sibling').overrides, []);
  board.update('button', { fill: '#446699', text: 'Press' });
  assert.equal(find('sibling').fill, '#446699');
  assert.equal(find('copy').fill, '#dd4455');
  assert.equal(find('copy').text, 'Press');
  board.undo();
  board.undo();
  assert.equal(find('copy').fill, '#dd4455');
  assert.deepEqual(find('copy').overrides, []);
  assert.deepEqual(new Board(board.snapshot()).graph(), board.graph());
});
test('clipboard copies keep themed paints across colliding palettes and full page insertion stays linked', async () => {
  const { board, mode } = kit();
  board.setModeColor(mode, 'accent', '#ee1199');
  const { copyFragment, pasteFragment } = await import('../src/fragment');
  const { placePage } = await import('../src/transfer');
  const part = copyFragment(board.query(), ['left', 'right']);
  assert.ok(part.shapes.every((s) => !s.style && !s.colorMode));
  const destination = new Board({
    version: 1,
    title: 'New',
    shapes: [],
    styles: [{ id: 'accent', name: 'Existing', fill: '#ffffff' }],
  });
  destination.edit(pasteFragment(part));
  const copy = destination.query().find((s) => s.instanceOf)!;
  assert.equal(copy.fill, '#ee1199');
  assert.equal(destination.query().find((s) => s.id === copy.instanceOf)?.fill, '#005599');
  assert.deepEqual(copy.overrides, ['fill']);
  const source = board.get();
  const added = placePage(pageFragment(source, 'first'), [], { x: 0, y: 0 }, undefined, source);
  const target = new Board({ version: 1, title: 'New', ...added });
  const inserted = target.query().find((s) => s.instanceOf)!;
  assert.equal(inserted.fill, '#ee1199');
  assert.deepEqual(inserted.overrides, []);
  target.setModeColor(added.colorModes![0].id, added.styles!.find((s) => s.name === 'Accent')!.id, '#887700');
  assert.equal(target.query().find((s) => s.id === inserted.id)?.fill, '#887700');
});
