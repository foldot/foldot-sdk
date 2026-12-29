import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, diagramKinds, shape, wire, type Shape } from '../src/model';
import { changeShapes } from '../src/change-shape';
import { projectScene, vector } from '../src/scene';

const get = (b: Board, id: string) => b.get().shapes.find((s) => s.id === id)!;
function setup(extra: Shape[] = [], opts: Partial<Shape> = {}) {
  const outer = shape('frame', 40, 70, {
    id: 'outer',
    width: 860,
    height: 288,
    layout: 'horizontal',
    padding: 24,
    gap: 90,
    z: 1,
  });
  const a = shape('rect', 12, 18, {
    id: 'draft',
    z: 2,
    text: 'Draft',
    parent: outer.id,
    width: 160,
    height: 128,
  });
  const b = shape('rect', 245, 86, {
    id: 'task',
    parent: outer.id,
    width: 196,
    height: 128,
    z: 3,
    text: 'Review',
    angle: 0.21,
    fill: '#007668',
    ink: '#ffffff',
    bold: true,
    marks: [{ format: 'italic', start: 0, end: 3 }],
    name: 'Decision',
    radius: 8,
    stroke: '#116644',
    weight: 2,
    group: 'tasks',
    to: 'other',
    interaction: { action: 'navigate', transition: { effect: 'fade', duration: 200, easing: 'linear' } },
    ...opts,
  });
  const c = shape('ellipse', 605, 52, {
    id: 'ship',
    z: 4,
    text: 'Publish',
    parent: outer.id,
    width: 160,
    height: 128,
  });
  const comment = shape('comment', 512, 202, {
    id: 'pin',
    text: 'Approved',
    anchor: 'task',
    pin: { u: 0.4, v: 0.6 },
    z: 5,
  });
  const other = shape('frame', 1100, 70, { id: 'other', text: 'Decision', z: 9 });
  return new Board({
    version: 1,
    title: 'Studio',
    shapes: [
      outer,
      a,
      b,
      c,
      comment,
      other,
      {
        ...wire(a, b),
        id: 'in',
        z: 7,
        text: 'Wait',
        fromPort: 'right' as const,
        toPort: { u: 0, v: 0.78 },
        bend: 27,
      },
      { ...wire(b, c), id: 'out', z: 8, fromPort: 'right' as const, autoRoute: true },
      ...extra,
    ],
  });
}
test('change shape keeps ID, ports, pins, actions, text, styles and layout in all diagram pairs', () => {
  for (const from of diagramKinds)
    for (const to of diagramKinds) {
      const b = setup([], { kind: from });
      const before = b.graph();
      const result = changeShapes(b, ['task', 'task'], to);
      assert.deepEqual(result, { ok: true, changed: from === to ? [] : ['task'] });
      const expected = structuredClone(before);
      expected.entities.find((s) => s.id === 'shape:task')!.type = to;
      assert.deepEqual(b.graph(), expected);
      assert.deepEqual(new Board(expected).graph(), expected);
      assert.ok(vector(projectScene(b.query())).svg.includes('Draft'));
      assert.equal(b.canUndo(), from !== to);
      if (from !== to) {
        b.undo();
        assert.deepEqual(b.graph(), before);
        b.redo();
        assert.deepEqual(b.graph(), expected);
      }
      b.destroy();
    }
});
test('change shape projects shared typography and avoids leaving star parameters on another kind', () => {
  const board = setup([], { kind: 'star', sides: 7, innerRadius: 0.35 });
  const id = board.saveTextStyle('Headline', get(board, 'task'), ['task']);
  const original = board.graph();
  assert.ok(changeShapes(board, ['task'], 'polygon').ok);
  assert.equal(get(board, 'task').innerRadius, undefined);
  assert.equal(get(board, 'task').sides, 7);
  assert.ok(changeShapes(board, ['task'], 'ellipse').ok);
  assert.equal(get(board, 'task').sides, undefined);
  assert.equal(get(board, 'task').textStyle, id);
  assert.equal(board.query({ textStyle: id }).length, 1);
  board.undo();
  board.undo();
  assert.deepEqual(board.graph(), original);
  const malformed = structuredClone(original);
  malformed.entities.find((s) => s.id === 'shape:task')!.type = 'rect';
  assert.throws(() => new Board(malformed));
});
test('change shape validates every affected connector against the whole proposed selection in one edit', () => {
  const board = setup(),
    before = board.graph();
  const seen: string[] = [];
  const denied = changeShapes(board, ['draft', 'task'], 'diamond', (ctx) => {
    seen.push(ctx.previous!.id);
    if (ctx.previous!.id === 'in') {
      assert.equal(ctx.source.kind, 'diamond');
      assert.equal(ctx.target.kind, 'diamond');
      assert.deepEqual(ctx.toPort, { u: 0, v: 0.78 });
      assert.deepEqual(
        ctx.wires.map((s) => s.id),
        ['out'],
      );
      (ctx.target as Shape).text = 'Mutated';
    } else return 'Requires task';
  });
  assert.deepEqual(denied, { ok: false, reason: 'Requires task' });
  assert.deepEqual(seen, ['in', 'out']);
  assert.deepEqual(board.graph(), before);
  assert.equal(board.canUndo(), false);
  const ok = changeShapes(board, ['draft', 'task'], 'diamond', () => undefined);
  assert.ok(ok.ok);
  assert.equal(get(board, 'task').text, 'Review');
  assert.equal(board.query({ kind: 'diamond' }).length, 2);
  board.undo();
  assert.deepEqual(board.graph(), before);
});
test('change shape handles stale or throwing rules and skips unchanged kinds without callbacks', () => {
  const board = setup();
  const fail = () => {
    throw new Error('Rejected');
  };
  assert.deepEqual(changeShapes(board, ['draft'], 'rect', fail), { ok: true, changed: [] });
  assert.ok(!changeShapes(board, ['task'], 'triangle', fail).ok);
  assert.equal(board.canUndo(), false);
  const stale = changeShapes(board, ['task'], 'chevron', () => {
    board.update('task', { text: 'Team edit' });
    return undefined;
  });
  assert.ok(!stale.ok);
  assert.equal(get(board, 'task').kind, 'rect');
  assert.equal(get(board, 'task').text, 'Team edit');
});
test('change shape refuses missing, locked, hidden, component, template and mixed unsupported selections', () => {
  for (const id of ['absent', 'pin', 'outer', 'in']) {
    const b = setup();
    assert.ok(!changeShapes(b, ['draft', id], 'star').ok);
    assert.equal(b.canUndo(), false);
  }
  for (const opts of [{ locked: true }, { hidden: true }]) {
    const b = setup();
    b.update('outer', opts);
    const before = b.graph();
    assert.ok(!changeShapes(b, ['task', 'draft'], 'triangle').ok);
    assert.deepEqual(b.graph(), before);
  }
  for (const opts of [
    { locked: true },
    { hidden: true },
    { library: true },
    { storySlot: { role: 'accent', value: '#007668' } },
  ] as Partial<Shape>[]) {
    const b = setup([], opts);
    assert.ok(!changeShapes(b, ['draft', 'task'], 'ellipse').ok);
    assert.equal(b.canUndo(), false);
  }
  const b = setup([shape('rect', 0, 0, { id: 'copy', instanceOf: 'task' })]);
  for (const id of ['copy', 'task']) assert.ok(!changeShapes(b, [id], 'callout').ok);
  assert.equal(b.canUndo(), false);
});
test('change shape merges a peer label and corner count and restores peer edits on undo', () => {
  const board = setup([], { kind: 'star', sides: 6, innerRadius: 0.35 }),
    peer = new Board(board.snapshot());
  assert.ok(changeShapes(board, ['task'], 'ellipse').ok);
  peer.update('task', { text: 'Team edit', sides: 9, innerRadius: 0.28 });
  board.merge(peer.snapshot());
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.equal(get(peer, 'task').kind, 'ellipse');
  assert.equal(get(peer, 'task').text, 'Team edit');
  assert.equal(get(peer, 'task').sides, undefined);
  assert.equal(get(peer, 'task').innerRadius, undefined);
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.equal(get(peer, 'task').kind, 'star');
  assert.equal(get(peer, 'task').sides, 9);
  assert.equal(get(peer, 'task').innerRadius, 0.28);
  assert.equal(get(peer, 'task').text, 'Team edit');
});

test('convert sticky notes to every diagram kind without replacing the object, comments, ports or actions', () => {
  for (const kind of diagramKinds) {
    const b = setup([], {
      kind: 'note',
      fill: '#ffe188',
      ink: '#192c3a',
      stroke: undefined,
      weight: undefined,
    });
    const before = b.graph();
    const result = changeShapes(b, ['task'], kind);
    assert.deepEqual(result, { ok: true, changed: ['task'] });
    const expected = structuredClone(before);
    const step = expected.entities.find((e) => e.id === 'shape:task')!;
    step.type = kind;
    Object.assign(step.properties, { fitText: true });
    assert.deepEqual(b.graph(), expected);
    assert.deepEqual(new Board(b.snapshot()).graph(), expected);
    assert.ok(changeShapes(b, ['task'], 'note').ok);
    assert.deepEqual(b.graph(), before);
    b.undo();
    assert.deepEqual(b.graph(), expected);
    b.undo();
    assert.deepEqual(b.graph(), before);
    b.destroy();
  }
});
test('convert diagram shapes back to paper, remove diagram fields and undo a mixed selection as one', () => {
  const b = setup([], {
    kind: 'star',
    outline: true,
    sides: 7,
    innerRadius: 0.3,
    fitText: true,
    dash: 'dashed',
  });
  const before = b.graph();
  assert.ok(
    !changeShapes(b, ['draft', 'task'], 'note', ({ target }) =>
      target.kind === 'note' ? 'No notes' : undefined,
    ).ok,
  );
  assert.deepEqual(b.graph(), before);
  assert.deepEqual(changeShapes(b, ['draft', 'task'], 'note'), { ok: true, changed: ['draft', 'task'] });
  const item = get(b, 'task');
  for (const key of ['fitText', 'innerRadius', 'sides', 'stroke', 'dash', 'weight', 'outline'] as const)
    assert.equal(item[key], undefined);
  assert.equal(item.fill, '#007668');
  assert.equal(get(b, 'draft').kind, 'note');
  assert.equal(get(b, 'ship').kind, 'ellipse');
  assert.deepEqual(b.graph().relations, before.relations);
  b.undo();
  assert.deepEqual(b.graph(), before);
});
test('convert sticky notes with bound variables only to compatible shapes and reject invalid graph fields', () => {
  const a = shape('note', 0, 0, { id: 'a', displayVariable: 'count', text: 'Items {{value}}' });
  const b = new Board({
    version: 1,
    title: 'Display',
    variables: [{ id: 'count', name: 'Items', initial: 3 }],
    shapes: [a],
  });
  const before = b.graph();
  assert.ok(!changeShapes(b, ['a'], 'diamond').ok);
  assert.deepEqual(b.graph(), before);
  for (const k of ['rect', 'ellipse', 'note'] as const) {
    assert.ok(changeShapes(b, ['a'], k).ok);
    assert.equal(get(b, 'a').displayVariable, 'count');
  }
  assert.deepEqual(b.graph(), before);
  for (const props of [{ fitText: true }, { innerRadius: 0.4 }, { sides: 7 }]) {
    const file = structuredClone(before);
    Object.assign(file.entities.find((e) => e.id === 'shape:a')!.properties, props);
    assert.throws(() => new Board(file));
  }
});
test('convert a star during peer edits, merge hidden fields safely and recover them on undo', () => {
  const b = setup([], { kind: 'star', sides: 6, innerRadius: 0.25 });
  const peer = new Board(b.snapshot());
  assert.ok(changeShapes(b, ['task'], 'note').ok);
  peer.update('task', { sides: 9, innerRadius: 0.4, fitText: true, text: 'Peer title' });
  b.merge(peer.snapshot());
  peer.merge(b.snapshot());
  assert.deepEqual(b.graph(), peer.graph());
  const note = get(b, 'task');
  assert.equal(note.kind, 'note');
  assert.equal(note.text, 'Peer title');
  for (const key of ['sides', 'innerRadius', 'fitText'] as const) assert.equal(note[key], undefined);
  b.undo();
  peer.merge(b.snapshot());
  assert.deepEqual(b.graph(), peer.graph());
  const restored = get(b, 'task');
  assert.equal(restored.kind, 'star');
  assert.equal(restored.sides, 9);
  assert.equal(restored.innerRadius, 0.4);
  assert.ok(restored.fitText);
  assert.equal(restored.text, 'Peer title');
  b.redo();
  assert.ok(changeShapes(b, ['task'], 'star').ok);
  assert.equal(get(b, 'task').sides, undefined);
  assert.equal(get(b, 'task').innerRadius, undefined);
});
test('convert while a peer binds a variable and preserve that binding on undo', () => {
  const b = new Board({
    version: 1,
    title: 'Cards',
    variables: [{ id: 'count', name: 'Items', initial: 2 }],
    shapes: [shape('note', 0, 0, { id: 'a' })],
  });
  const peer = new Board(b.snapshot());
  assert.ok(changeShapes(b, ['a'], 'diamond').ok);
  peer.update('a', { displayVariable: 'count' });
  b.merge(peer.snapshot());
  peer.merge(b.snapshot());
  assert.deepEqual(b.graph(), peer.graph());
  assert.equal(get(b, 'a').displayVariable, undefined);
  b.undo();
  assert.equal(get(b, 'a').displayVariable, 'count');
  b.redo();
  assert.ok(changeShapes(b, ['a'], 'rect').ok);
  assert.equal(get(b, 'a').displayVariable, undefined);
});
