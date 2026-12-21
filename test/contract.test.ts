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
import { frameLayout } from '../src/frame-layout';
test('auto layout distributes visible siblings, stretches cards and fits wrapped rows', () => {
  const f = shape('frame', 100, 50, {
    layout: 'horizontal',
    width: 300,
    height: 140,
    padding: 10,
    gap: 10,
    distribute: 'between',
    crossAlign: 'center',
  });
  const a = shape('rect', 0, 0, { parent: f.id, width: 80, height: 40 });
  const b = { ...a, id: 'b' },
    hidden = { ...a, id: 'hidden', hidden: true };
  const items = [a, hidden, b];
  const row = frameLayout(f, items);
  assert.equal(row.placed.get(a.id)?.x, 110);
  assert.equal(row.placed.get(b.id)?.x, 310);
  assert.equal(row.placed.get(a.id)?.y, 100);
  assert.equal(row.width, 190);
  assert.equal(row.height, 60);
  const col = frameLayout({ ...f, layout: 'vertical', crossAlign: 'stretch' }, items);
  assert.equal(col.placed.get(b.id)?.width, 280);
  assert.equal(col.placed.get(b.id)?.y, 140);
  const grid = frameLayout({ ...f, layout: 'grid', width: 170 }, items);
  assert.equal(grid.placed.get(b.id)?.y, 110);
  assert.equal(grid.height, 110);
  assert.equal(b.width, 80);
  assert.deepEqual(fromGraph(toGraph({ version: 1, title: 'layout', shapes: [f, ...items] })).shapes[0], f);
});
import { reorderFrame } from '../src/frame-layout';
test('dragging a card across layout slots previews the committed order', () => {
  const f = shape('frame', 100, 50, { layout: 'vertical' });
  const a = shape('note', 0, 0, { parent: f.id, z: 1 }),
    b = shape('note', 0, 0, { parent: f.id, z: 2 });
  const updates = reorderFrame(f, [a, b], b.id, { x: 140, y: 80 });
  assert.equal(updates.length, 2);
  const projected = projectScene([f, ...[a, b].map((s) => updates.find((v) => v.id === s.id)!)]);
  assert.ok(projected[2].y < projected[1].y);
});
import { instantiate, componentLibrary } from '../src/library';
test('library instances follow formatting across pages and detach from missing masters', () => {
  const master = shape('button', 0, 0, { text: 'Continue', library: true });
  const item = instantiate(master, 100, 100, 'other');
  const board = new Board({
    title: 'kit',
    version: 1,
    shapes: [master, item],
    pages: [
      { id: 'first', name: 'First' },
      { id: 'other', name: 'Other' },
    ],
  });
  assert.equal(componentLibrary(board).length, 1);
  board.format(master.id, 0, 4, 'italic');
  assert.equal(board.query({ instanceOf: master.id })[0].marks![0].format, 'italic');
  board.update(item.id, { text: 'Go' });
  board.update(master.id, { text: 'Continue now', fill: '#991177' });
  const override = board.query({ instanceOf: master.id })[0];
  assert.equal(override.text, 'Go');
  assert.equal(override.fill, '#991177');
  board.update(item.id, { overrides: [] });
  assert.equal(board.query({ instanceOf: master.id })[0].text, 'Continue now');
  assert.deepEqual(new Board(board.graph()).graph(), board.graph());
  board.edit([], [master.id]);
  assert.equal(board.query()[0].instanceOf, undefined);
});
test('offline master edits merge with independent overrides', () => {
  const s = shape('note', 0, 0, { library: true, text: 'Source' });
  const item = instantiate(s, 200, 200);
  const a = new Board({ version: 1, title: 'library', shapes: [s, item] });
  const b = new Board(a.snapshot());
  a.update(s.id, { fill: '#aabbcc' });
  b.update(item.id, { text: 'Variant' });
  b.merge(a.join(b.snapshot())!);
  assert.deepEqual(a.graph(), b.graph());
  const result = a.query({ instanceOf: s.id })[0];
  assert.equal(result.text, 'Variant');
  assert.equal(result.fill, '#aabbcc');
  a.update(s.id, { text: 'New label' });
  assert.equal(a.query({ instanceOf: s.id })[0].text, 'Variant');
});
test('offline changes to the same master field never splice into instance overrides', () => {
  const s = shape('note', 0, 0, { library: true, text: 'Source' }),
    i = instantiate(s, 200, 100);
  const a = new Board({ version: 1, title: 'x', shapes: [s, i] }),
    b = new Board(a.snapshot()),
    c = new Board(a.snapshot());
  a.update(s.id, { text: 'Main', fill: '#001122' });
  b.update(i.id, { text: 'Override' });
  c.update(i.id, { fill: '#aabbcc' });
  const aa = a.snapshot(),
    bb = b.snapshot(),
    cc = c.snapshot();
  a.merge(bb);
  a.merge(cc);
  b.merge(cc);
  b.merge(aa);
  c.merge(aa);
  c.merge(bb);
  assert.deepEqual(a.graph(), b.graph());
  assert.deepEqual(a.graph(), c.graph());
  const item = a.query({ instanceOf: s.id })[0];
  assert.equal(item.text, 'Override');
  assert.equal(item.fill, '#aabbcc');
  a.update(i.id, { overrides: [] });
  assert.equal(a.query({ instanceOf: s.id })[0].text, 'Main');
  a.update(i.id, { instanceOf: undefined, overrides: undefined });
  assert.equal(a.query().find((v) => v.id === i.id)?.fill, '#001122');
});
import { ancestors, descendants } from '../src/contract';
import { copyFragment } from '../src/fragment';
test('nested frames compose free and automatic coordinates and reject cycles', () => {
  const root = shape('frame', 100, 200, { layout: 'vertical', padding: 25, id: 'root' });
  const inner = shape('frame', 5, 10, { parent: root.id, layout: 'horizontal', padding: 10, id: 'inner' });
  const text = shape('text', 30, 10, { text: 'Child', parent: inner.id });
  const shapes = [text, inner, root];
  const scene = projectScene(shapes);
  assert.deepEqual([scene[0].x, scene[0].y], [135, 235]);
  assert.equal(ancestors(text, new Map(shapes.map((s) => [s.id, s]))).length, 2);
  assert.equal(descendants(shapes, [root.id]).size, 3);
  assert.equal(copyFragment(shapes, [root.id]).shapes.length, 3);
  const board = new Board({ version: 1, title: 'nest', shapes });
  assert.throws(() => board.update('root', { parent: 'inner' }), /cycle/);
  assert.deepEqual(new Board(board.graph()).graph(), board.graph());
});
import { unframe } from '../src/scene';
test('unframing an auto-layout group preserves projected children and undo restores nesting', () => {
  const root = shape('frame', 80, 55);
  const f = shape('frame', 50, 70, { parent: root.id, layout: 'vertical', padding: 20 });
  const child = shape('note', 700, 800, { parent: f.id });
  const board = new Board({ version: 1, title: 'group', shapes: [root, f, child] });
  const point = () => projectScene(board.get().shapes).find((s) => s.id === child.id)!;
  const before = point();
  assert.deepEqual(unframe(board, f.id), [child.id]);
  assert.equal(point().parent, root.id);
  assert.deepEqual([point().x, point().y], [before.x, before.y]);
  board.undo();
  assert.deepEqual(point(), before);
});
test('named colors update across pages, detach with current appearance and round-trip through the graph', () => {
  const a = shape('rect', 10, 20),
    b = shape('text', 30, 50, { page: 'second' });
  const board = new Board({
    version: 1,
    title: 'colors',
    shapes: [a, b],
    pages: [firstSheet, { id: 'second', name: 'Two' }],
  });
  const id = board.saveColor('Ocean', '#126699', [a.id, b.id]);
  assert.equal(board.query({ kind: 'text' })[0].ink, '#126699');
  board.update(a.id, { fill: '#324588' });
  assert.equal(board.query({ kind: 'text' })[0].ink, '#324588');
  assert.equal(board.graph().entities.filter((e) => e.type === 'style').length, 1);
  assert.deepEqual(new Board(board.graph()).graph(), board.graph());
  board.update(b.id, { style: undefined });
  board.saveColor('New ocean', '#44aaee', [], id);
  assert.equal(board.query({ kind: 'text' })[0].ink, '#324588');
  board.removeColor(id);
  assert.equal(board.query({ kind: 'rect' })[0].fill, '#44aaee');
  assert.equal(board.get().styles, undefined);
  board.undo();
  assert.equal(board.get().styles?.[0].name, 'New ocean');
  assert.throws(() => board.saveColor('bad', 'no color'));
});
import { swapInstance } from '../src/library';
test('instance paint stays independent of shared colors in new and legacy documents', () => {
  for (const kind of ['rect', 'text'] as const)
    for (const legacy of [false, true]) {
      const field = kind === 'text' ? 'ink' : 'fill';
      const main = shape(kind, 0, 0, { style: 'ocean', library: true, text: 'A' });
      const peer = shape(kind, 100, 0, { style: 'ocean', text: 'Peer' });
      const instance = instantiate(main, 200, 200);
      assert.equal(instance.style, undefined);
      if (legacy) instance.style = 'ocean';
      const board = new Board({
        version: 1,
        title: 'Style',
        styles: [{ id: 'ocean', name: 'Ocean', fill: '#123456' }],
        shapes: [main, peer, instance],
      });
      const read = () => board.query({ instanceOf: main.id })[0];
      board.update(instance.id, { [field]: '#00aaff' });
      assert.equal(board.get().styles?.[0].fill, '#123456');
      assert.equal(read().style, undefined);
      assert.equal(read()[field], '#00aaff');
      board.update(main.id, { [field]: '#112233' });
      assert.equal(read()[field], '#00aaff');
      board.update(instance.id, { overrides: [] });
      assert.equal(read()[field], '#112233');
      board.undo();
      assert.equal(read()[field], '#00aaff');
      const copy = new Board(board.snapshot());
      assert.deepEqual(copy.graph(), board.graph());
      copy.destroy();
      board.destroy();
    }
});
test('component swap preserves local overrides and position, validates kind, and supports undo', () => {
  const a = shape('button', 0, 0, { text: 'A', library: true, fill: '#123456' }),
    b = shape('button', 0, 0, { text: 'B', library: true, fill: '#773344' }),
    c = shape('text', 0, 0, { library: true, text: 'C' });
  const item = instantiate(a, 500, 300);
  const board = new Board({ version: 1, title: 'Buttons', shapes: [a, b, c, item] });
  board.update(item.id, { text: 'Custom' });
  assert.throws(() => swapInstance(board, item.id, c.id));
  swapInstance(board, item.id, b.id);
  const next = board.query({ instanceOf: b.id })[0];
  assert.equal(next.x, item.x);
  assert.equal(next.text, 'Custom');
  assert.equal(next.fill, b.fill);
  board.undo();
  assert.equal(board.query({ instanceOf: a.id })[0].text, 'Custom');
  board.redo();
  board.update(item.id, { overrides: [] });
  assert.equal(board.query({ instanceOf: b.id })[0].text, 'B');
  board.destroy();
});
test('typography survives graph, snapshot and SVG layout with bounded values', async () => {
  const { vector } = await import('../src/scene');
  const b = new Board();
  const item = shape('text', 0, 0, {
    text: 'AB\nCD',
    size: 20,
    height: 120,
    width: 300,
    lineHeight: 1.6,
    letterSpacing: 0.05,
  });
  b.edit([item]);
  const restored = fromGraph(b.graph()).shapes[0];
  assert.equal(restored.letterSpacing, 0.05);
  assert.equal(new Board(b.snapshot()).get().shapes[0].lineHeight, 1.6);
  const svg = vector([restored]).svg;
  assert.match(svg, /letter-spacing="0.05em"/);
  const y = [...svg.matchAll(/<text [^>]* y="([0-9.]+)"/g)].map((m) => Number(m[1]));
  assert.equal(y[1] - y[0], 32);
  for (const patch of [{ lineHeight: 0 }, { lineHeight: 6 }, { letterSpacing: -0.3 }, { letterSpacing: 3 }])
    assert.throws(() => b.update(item.id, patch));
  assert.match(vector([shape('text', 0, 0, { text: 'old' })]).svg, /letter-spacing="-0.025em"/);
});
