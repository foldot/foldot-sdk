import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, type Shape, toGraph, fromGraph } from '../src/model';
import { selectionColors, recolorSelection } from '../src/selection-colors';
import { instantiate } from '../src/library';
import { projectScene, vector } from '../src/scene';

const red = '#ee1144',
  blue = '#0055ff',
  cream = '#ffeecc';
function boardWith(children: Shape[]) {
  const root = shape('frame', 0, 0, { id: 'root', fill: cream, z: 0 });
  return new Board({
    version: 1,
    title: 'Color lab',
    shapes: [root, ...children.map((s, i) => ({ ...s, z: i + 1 }))],
  });
}
const find = (b: Board, id: string) => b.query().find((s) => s.id === id)!;
test('swaps colors simultaneously across nested frames, labels, strokes, gradient stops and paths in one undo', () => {
  const board = boardWith([
    shape('frame', 10, 10, { id: 'inside', parent: 'root', fill: cream }),
    shape('rect', 4, 4, {
      id: 'block',
      parent: 'inside',
      fill: red.toUpperCase(),
      stroke: red,
      ink: blue,
      text: 'A',
      gradient: { type: 'linear', angle: 55, color: blue },
    }),
    shape('text', 40, 10, {
      id: 'word',
      parent: 'inside',
      text: 'Hi',
      ink: red,
      marks: [{ format: 'bold', start: 0, end: 1 }],
    }),
    shape('path', 0, 0, {
      id: 'path',
      parent: 'root',
      points: [
        [0, 0],
        [20, 10],
        [40, 0],
      ],
      closed: true,
      interior: blue,
      fill: red,
    }),
    shape('star', 100, 0, { id: 'star', parent: 'root', fill: red, ink: blue, outline: true }),
    shape('line', 10, 40, { id: 'line', parent: 'root', ink: blue, fill: red }),
    shape('note', -10, 0, { id: 'outside', fill: red }),
  ]);
  const before = board.graph();
  const group = selectionColors(board.get(), ['root', 'inside', 'block']).colors;
  assert.deepEqual(group.find((c) => c.color === red)?.layerIds, ['block', 'word', 'path', 'line']);
  assert.deepEqual(group.find((c) => c.color === blue)?.layerIds, ['block', 'path', 'star']);
  assert.equal(group.length, 3);
  assert.equal(board.canUndo(), false);
  const changed = recolorSelection(board, ['root'], { EE1144: blue, [blue]: red });
  assert.deepEqual(changed, ['block', 'word', 'path', 'star', 'line']);
  const block = find(board, 'block');
  assert.equal(block.fill, blue);
  assert.equal(block.stroke, blue);
  assert.equal(block.ink, red);
  assert.deepEqual(block.gradient, { type: 'linear', angle: 55, color: red });
  assert.equal(find(board, 'word').ink, blue);
  assert.equal(find(board, 'word').marks?.length, 1);
  assert.equal(find(board, 'star').ink, red);
  assert.equal(find(board, 'star').fill, red);
  assert.equal(find(board, 'path').interior, red);
  assert.equal(find(board, 'outside').fill, red);
  assert.match(vector(projectScene(board.query())).svg, /stop-color="#0055ff"/);
  assert.deepEqual(new Board(board.snapshot()).graph(), board.graph());
  assert.deepEqual(toGraph(fromGraph(board.graph())), board.graph());
  board.undo();
  assert.deepEqual(board.graph(), before);
  assert.equal(board.canUndo(), false);
  board.redo();
  assert.equal(find(board, 'word').ink, blue);
});
test('hidden and locked descendants, folded topic children, invisible channels and shared originals stay protected', () => {
  const source = shape('button', 0, 0, { id: 'source', parent: 'root', library: true, fill: red });
  const board = boardWith([
    source,
    { ...instantiate(source, 500, 40), id: 'copy' },
    shape('frame', 1, 1, { id: 'locked', locked: true, parent: 'root' }),
    shape('button', 0, 0, { id: 'child', parent: 'locked', fill: red }),
    shape('ellipse', 0, 0, { id: 'hidden', parent: 'root', fill: red, hidden: true }),
    shape('text', 0, 0, { id: 'blank', parent: 'root', text: 'X', fill: red, ink: blue }),
    shape('topic', 0, 0, { id: 'topic', collapsed: true, fill: blue }),
    shape('topic', 0, 0, { id: 'leaf', branchOf: 'topic', fill: red }),
  ]);
  const result = selectionColors(board.get(), ['root', 'leaf', 'child']);
  assert.equal(result.protectedOriginals, 1);
  assert.ok(!result.colors.some((c) => c.color === red));
  assert.deepEqual(recolorSelection(board, ['root', 'leaf', 'child'], { [red]: blue }), []);
  assert.equal(board.canUndo(), false);
  assert.equal(find(board, 'copy').fill, red);
  assert.equal(find(board, 'blank').fill, red);
});
test('resolved themed paints become local values while palettes, originals and untouched instance fields remain live', () => {
  const source = shape('button', 400, 0, { id: 'source', library: true, fill: red });
  const board = boardWith([
    source,
    { ...instantiate(source, 50, 50), id: 'copy', parent: 'root' },
    shape('text', 5, 5, { id: 'word', text: 'Hi', parent: 'root' }),
    shape('rect', 20, 30, { id: 'outside' }),
  ]);
  board.saveColor('Accent', red, ['source', 'word', 'outside'], 'accent');
  const mode = board.createColorMode('Dark', ['root']);
  board.setModeColor(mode, 'accent', blue);
  const before = board.graph();
  const group = selectionColors(board.get(), ['root']).colors.find((c) => c.color === blue)!;
  assert.equal(group.linked, 1);
  assert.equal(group.instances, 1);
  assert.deepEqual(group.layerIds, ['copy', 'word']);
  recolorSelection(board, ['root'], { [blue]: '9f0' });
  assert.equal(find(board, 'copy').fill, '#99ff00');
  assert.deepEqual(find(board, 'copy').overrides, ['fill']);
  assert.equal(find(board, 'word').style, undefined);
  assert.equal(find(board, 'word').ink, '#99ff00');
  assert.equal(find(board, 'source').fill, red);
  assert.equal(find(board, 'outside').fill, red);
  assert.equal(board.get().colorModes![0].values.accent, blue);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  board.update('source', { text: 'Edited' });
  assert.equal(find(board, 'copy').text, 'Edited');
  board.update('copy', { overrides: [] });
  assert.equal(find(board, 'copy').fill, blue);
});
test('malformed, ambiguous or redundant color maps do not write partial changes', () => {
  const board = boardWith([shape('button', 0, 0, { parent: 'root', fill: red })]);
  const start = board.graph();
  assert.throws(() => recolorSelection(board, ['root'], { [red]: blue, [cream]: 'invalid' }));
  assert.throws(() => recolorSelection(board, ['root'], { [red]: blue, EE1144: cream }));
  assert.deepEqual(recolorSelection(board, ['root'], { EE1144: red }), []);
  assert.deepEqual(board.graph(), start);
  assert.ok(!board.canUndo());
});
test('independent edits merge and author undo keeps the other writer’s paint', () => {
  const a = boardWith([shape('button', 0, 0, { id: 'button', parent: 'root', fill: red, ink: blue })]);
  const b = new Board(a.snapshot());
  recolorSelection(a, ['root'], { [red]: cream });
  recolorSelection(b, ['root'], { [blue]: '#123456' });
  const x = a.snapshot(),
    y = b.snapshot();
  a.merge(y);
  b.merge(x);
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(find(a, 'button').ink, '#123456');
  assert.equal(find(a, 'button').fill, cream);
  a.undo();
  b.merge(a.snapshot());
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(find(b, 'button').ink, '#123456');
  assert.equal(find(b, 'button').fill, red);
});
test('a new named paint links only independent primary fills and text, in one undoable edit', () => {
  const board = boardWith([
    shape('button', 0, 0, { id: 'cta', parent: 'root', fill: red, ink: red }),
    shape('text', 0, 60, { id: 'label', parent: 'root', ink: red, text: 'Hue' }),
    shape('rect', 0, 100, { id: 'stroke', parent: 'root', fill: blue, stroke: red }),
    shape('rect', 0, 150, { id: 'linked', parent: 'root', fill: red }),
    shape('rect', 0, 180, { id: 'locked', parent: 'root', fill: red, locked: true }),
    shape('rect', 0, 220, { id: 'other', fill: red }),
  ]);
  board.saveColor('Prior', red, ['linked'], 'prior');
  const before = board.graph();
  const group = selectionColors(board.get(), ['root']).colors.find((c) => c.color === red)!;
  assert.deepEqual(group.styleTargets, ['cta', 'label']);
  const style = board.saveColor('Berry', group.color, group.styleTargets);
  assert.deepEqual(
    board.query({ style }).map((v) => v.id),
    ['cta', 'label'],
  );
  board.update('label', { ink: cream });
  assert.equal(find(board, 'cta').fill, cream);
  assert.equal(find(board, 'cta').ink, red);
  assert.equal(find(board, 'linked').style, 'prior');
  for (const id of ['locked', 'linked', 'other']) assert.equal(find(board, id).fill, red);
  assert.equal(find(board, 'stroke').stroke, red);
  board.undo();
  board.undo();
  assert.deepEqual(board.graph(), before);
});
