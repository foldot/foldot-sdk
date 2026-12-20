import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, fromGraph, parseBoard, firstSheet, toGraph } from '../src/model';
import { projectScene } from '../src/scene';
test('typed graph has one representation for each relation and preserves all pages', () => {
  const b = new Board();
  b.edit(
    [
      shape('frame', 0, 0, { id: 'a' }),
      shape('button', 30, 40, { id: 'b', to: 'a', parent: 'a', group: 'g', style: 'blue' }),
      shape('note', 0, 0, { page: 'second' }),
    ],
    [],
    undefined,
    [firstSheet, { id: 'second', name: 'Two' }],
  );
  const graph = b.graph();
  assert.equal(graph.relations.length, 7);
  assert.equal(graph.entities.find((e) => e.id === 'shape:b')!.properties.to, undefined);
  assert.deepEqual(new Board(parseBoard(JSON.parse(JSON.stringify(graph)))).graph(), graph);
  assert.deepEqual(new Board(b.snapshot()).graph(), graph);
  assert.throws(() => fromGraph({ ...graph, relations: graph.relations.slice(1) }));
  assert.throws(() => fromGraph({ ...graph, relations: [...graph.relations, graph.relations[0]] }));
  assert.throws(() => fromGraph({ ...graph, entities: graph.entities.filter((e) => e.id !== 'shape:a') }));
});
test('transaction rejects invalid targets without changes, undo covers the whole gesture', () => {
  const b = new Board();
  let calls = 0;
  b.subscribe(() => calls++);
  assert.throws(() =>
    b.transaction((d) => {
      d.set('a', shape('button', 0, 0, { id: 'a', to: 'gone' }));
    }),
  );
  assert.equal(calls, 0);
  b.transaction((d) => {
    d.set('a', shape('rect', 0, 0, { id: 'a' }));
    d.set('b', shape('button', 0, 0, { id: 'b', to: 'a' }));
  });
  assert.equal(calls, 1);
  b.undo();
  assert.equal(b.get().shapes.length, 0);
  b.redo();
  b.edit([], ['a']);
  assert.equal(b.query({ kind: 'button' })[0].to, undefined);
});
test('instances follow their master, respect overrides and detach on delete', () => {
  const b = new Board();
  const a = shape('button', 0, 0, { id: 'master' });
  b.edit([a, { ...a, id: 'instance', x: 100, instanceOf: 'master', overrides: [] }]);
  b.update('instance', { text: 'Buy' });
  b.update('master', { text: 'Hello', fill: '#aa2211' });
  assert.equal(b.query({ instanceOf: 'master' })[0].text, 'Buy');
  assert.equal(b.query({ instanceOf: 'master' })[0].fill, '#aa2211');
  b.update('instance', { overrides: [] });
  assert.equal(b.query({ instanceOf: 'master' })[0].text, 'Hello');
  b.edit([], ['master']);
  assert.equal(b.get().shapes[0].instanceOf, undefined);
  b.undo();
  assert.equal(b.query({ instanceOf: 'master' }).length, 1);
});
test('layout and precision values survive file exchange', () => {
  const f = shape('frame', 10, 15, { layout: 'vertical', padding: 30, gap: 9 });
  const a = shape('note', 0, 0, { parent: f.id, radius: 3, opacity: 0.3 });
  const data = fromGraph(toGraph({ version: 1, title: 'Layout', shapes: [f, a, { ...a, id: 'b' }] }));
  const scene = projectScene(data.shapes);
  assert.equal(scene[2].y, 15 + 30 + 192 + 9);
  assert.equal(scene[1].x, 40);
});
