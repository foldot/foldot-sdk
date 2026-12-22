import { prototypePaths, projectScene, vector } from '../src/scene';
import { reconnect } from '../src/vertices';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, fromGraph, toGraph, reviewDocument, type Shape, type Condition } from '../src/model';
import { prototypeAction, prototypeValues, prototypeLabel, meetsCondition } from '../src/prototype-state';
import { presentationDocument, prototypeFlow } from '../src/presentation';
import { duplicatePage } from '../src/pages';
import { bindPastedVariables, pageFragment, placePage } from '../src/transfer';
import { copyFragment, pasteFragment } from '../src/fragment';

function kit() {
  const frames = ['a', 'b', 'c', 'd'].map((id, i) => shape('frame', i * 400, 0, { id, z: i }));
  const trigger = shape('button', 0, 0, {
    id: 'go',
    parent: 'a',
    z: 6,
    to: 'b',
    assignment: { variable: 'count', op: 'add', value: 1 },
    condition: { variable: 'count', op: 'gte', value: 2, otherwise: 'c' },
  });
  const text = shape('text', 20, 90, {
    id: 'label',
    parent: 'b',
    z: 7,
    displayVariable: 'count',
    text: 'Items · {{value}}',
  });
  const variables = [
    { id: 'count', name: 'Private counter', initial: 1 },
    { id: 'private', name: 'Spare', initial: 'Unrelated' },
  ];
  const board = new Board({ version: 1, title: 'Studio', variables, shapes: [...frames, trigger, text] });
  return { board, trigger, text };
}
test('writes precede comparison and number, text and Boolean operations never change the board', () => {
  const { board, trigger, text } = kit();
  const before = board.graph();
  const init = prototypeValues(board.get().variables);
  assert.equal(prototypeAction(trigger, init).to, 'b');
  const action = prototypeAction(trigger, new Map([['count', 0]]));
  assert.equal(action.to, 'c');
  assert.equal(action.write?.value, 1);
  assert.equal(prototypeLabel(text, new Map([['count', 0]])).text, 'Items · 0');
  assert.equal(prototypeLabel(text, new Map([['count', '$&']])).text, 'Items · $&');
  assert.equal(
    prototypeAction(
      { ...trigger, condition: undefined, assignment: { variable: 'count', op: 'toggle' } },
      new Map([['count', false]]),
    ).write?.value,
    true,
  );
  assert.equal(
    prototypeAction(
      { ...trigger, condition: undefined, assignment: { variable: 'count', op: 'set', value: 'Blue' } },
      new Map([['count', 'Red']]),
    ).write?.value,
    'Blue',
  );
  assert.equal(prototypeAction(trigger, new Map([['count', 99999999]])).valid, false);
  assert.equal(prototypeAction(trigger, new Map()).valid, false);
  assert.equal(
    prototypeAction(
      { ...trigger, assignment: { variable: 'count', op: 'add', value: 0.1 } },
      new Map([['count', 0.2]]),
    ).write?.value,
    0.3,
  );
  for (const [op, correct] of Object.entries({
    eq: false,
    ne: true,
    lt: true,
    lte: true,
    gt: false,
    gte: false,
  })) {
    const test = { ...trigger.condition!, op: op as Condition['op'] };
    assert.equal(meetsCondition(test, 1), correct);
    assert.equal(meetsCondition(test, '1'), false);
  }
  assert.deepEqual(board.graph(), before);
});
test('definitions and four explicit relationship types survive graph, snapshot, duplicate and undo', () => {
  const { board } = kit(),
    graph = board.graph();
  const props = graph.entities.find((s) => s.id === 'shape:go')!.properties;
  assert.deepEqual(props.assignment, { op: 'add', value: 1 });
  assert.deepEqual(props.condition, { op: 'gte', value: 2 });
  for (const type of ['assignVariable', 'testVariable', 'otherwise', 'displayVariable']) {
    const edges = graph.relations.filter((r) => r.kind === type);
    assert.equal(edges.length, 1);
    assert.throws(() => fromGraph({ ...graph, relations: [...graph.relations, ...edges] }));
    if (type !== 'displayVariable')
      assert.throws(() => fromGraph({ ...graph, relations: graph.relations.filter((r) => r.kind !== type) }));
  }
  assert.deepEqual(toGraph(fromGraph(graph)), graph);
  assert.deepEqual(new Board(board.snapshot()).graph(), graph);
  const copy = duplicatePage(board, 'first');
  const items = board.query({ page: copy.id });
  const trigger = items.find((s) => s.condition)!;
  assert.ok(items.some((s) => s.id === trigger.condition!.otherwise));
  assert.ok(items.some((s) => s.id === trigger.to));
  assert.equal(trigger.assignment?.variable, 'count');
  board.undo();
  assert.deepEqual(board.graph(), graph);
});
test('invalid actions and references fail before mutations; removing a definition detaches dependent links', () => {
  const { board, trigger } = kit();
  const original = board.graph();
  for (const patch of [
    { assignment: { variable: 'count', op: 'toggle' } },
    { assignment: { variable: 'count', op: 'add', value: Infinity } },
    { assignment: { variable: 'count', op: 'set', value: 'text' } },
    { assignment: { variable: 'missing', op: 'add', value: 1 } },
    { assignment: { variable: 'count', op: 'script', value: 1 } },
    { condition: { ...trigger.condition, otherwise: 'missing' } },
    { condition: { ...trigger.condition, otherwise: 'b' } },
    { to: 'label' },
    { condition: { ...trigger.condition, otherwise: 'label' } },
    { condition: { ...trigger.condition, value: '1' } },
    { condition: { ...trigger.condition, op: 'unsafe' } },
    { interaction: { action: 'overlay' } },
    { displayVariable: 'wrong' },
  ])
    assert.throws(() => board.update('go', patch as Partial<Shape>));
  assert.throws(() => board.updateVariable('count', { initial: false }));
  assert.throws(() => board.createVariable('Private counter', 5));
  assert.throws(() => board.createVariable('Invalid', NaN));
  assert.throws(() => board.createVariable('Empty', 'a'.repeat(257)));
  assert.deepEqual(board.graph(), original);
  board.removeVariable('count');
  const go = board.query().find((s) => s.id === 'go')!;
  assert.ok(!go.condition && !go.assignment && !go.to);
  assert.equal(board.query().find((s) => s.id === 'label')!.displayVariable, undefined);
  board.undo();
  assert.deepEqual(board.graph(), original);
  board.edit([], ['c']);
  assert.equal(board.query().find((s) => s.id === 'go')!.to, undefined);
  board.undo();
  assert.deepEqual(board.graph(), original);
});
test('flow traversal includes both results and strips inaccessible bindings and private variable names', () => {
  const { board } = kit();
  const flow = prototypeFlow(board.query(), 'a')!;
  assert.deepEqual(
    flow.screens.map((s) => s.id),
    ['a', 'b', 'c'],
  );
  const part = presentationDocument(board.get(), 'first', 'a', 'flow');
  assert.equal(part.data.variables?.length, 1);
  assert.doesNotMatch(JSON.stringify(part), /Private|Spare|Unrelated|count|private/);
  assert.equal(prototypeFlow(part.data.shapes, part.initial!)?.frames.length, 3);
  assert.deepEqual(toGraph(fromGraph(toGraph(part.data))), toGraph(part.data));
  board.update('c', { hidden: true });
  const view = reviewDocument(board.get());
  assert.doesNotMatch(JSON.stringify(view), /Private counter|Spare|Unrelated/);
  const go = view.shapes.find((s) => s.id === 'go')!;
  assert.equal(go.condition, undefined);
  assert.equal(go.assignment, undefined);
  assert.equal(go.to, undefined);
  assert.doesNotMatch(JSON.stringify(toGraph(view)), /Unrelated|shape:c"/);
  const safe = presentationDocument(board.get(), 'first', 'a', 'flow');
  assert.equal(safe.data.shapes.filter((s) => s.kind === 'frame').length, 1);
});
test('portable fragments and inserted pages preserve references under fresh identifiers', () => {
  const { board } = kit();
  const original = board.get(),
    part = pageFragment(original, 'first');
  assert.equal(part.variables?.length, 1);
  const result = placePage(part, [], { x: 0, y: 0 }, undefined, original);
  const other = new Board({ version: 1, title: 'New', ...result });
  const target = other.get().variables![0].id;
  assert.notEqual(target, 'count');
  const hit = other.query().find((s) => s.condition)!;
  assert.equal(hit.condition!.variable, target);
  assert.equal(hit.assignment!.variable, target);
  assert.equal(other.query().find((s) => s.displayVariable)?.displayVariable, target);
  assert.ok(other.query().some((s) => s.id === hit.condition!.otherwise));
  const fragment = copyFragment(board.query(), ['a', 'b', 'c'], original.variables);
  assert.equal(fragment.variables?.length, 1);
  assert.doesNotThrow(() => new Board({ ...fragment, shapes: pasteFragment(fragment) }));
  const small = copyFragment(board.query(), ['a', 'b'], original.variables);
  assert.ok(!small.shapes.find((s) => s.id === 'go')!.to);
});
test('renaming, setting a default, and editing a condition concurrently are independent and undoable', () => {
  const { board: a, trigger } = kit();
  const b = new Board(a.snapshot()),
    c = new Board(a.snapshot());
  a.updateVariable('count', { name: 'Total' });
  b.updateVariable('count', { initial: 6 });
  c.update('go', { condition: { ...trigger.condition!, value: 5 } });
  const snapshots = [a, b, c].map((client) => client.snapshot());
  for (const client of [a, b, c]) for (const bytes of snapshots) client.merge(bytes);
  assert.deepEqual(a.graph(), b.graph());
  assert.deepEqual(a.graph(), c.graph());
  assert.deepEqual(
    a.get().variables!.find((v) => v.id === 'count'),
    { id: 'count', name: 'Total', initial: 6 },
  );
  b.undo();
  a.merge(b.snapshot());
  assert.equal(a.get().variables!.find((v) => v.id === 'count')!.name, 'Total');
  assert.equal(a.get().variables!.find((v) => v.id === 'count')!.initial, 1);
  assert.equal(a.query().find((s) => s.condition)?.condition?.value, 5);
});
test('deletion racing new bindings drops stale references and undo restores valid bindings', () => {
  const { board: a } = kit();
  const b = new Board(a.snapshot());
  a.removeVariable('count');
  b.update('d', { assignment: { variable: 'count', op: 'add', value: 1 } });
  const x = a.snapshot(),
    y = b.snapshot();
  a.merge(y);
  b.merge(x);
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(a.query().find((s) => s.id === 'd')!.assignment, undefined);
  a.undo();
  b.merge(a.snapshot());
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(a.query().find((s) => s.id === 'd')!.assignment?.variable, 'count');
});

test('pasting from another document isolates matching IDs, while local duplicates share the live variable', () => {
  const { board } = kit(),
    original = board.get();
  const part = copyFragment(board.query(), ['a', 'b', 'c'], original.variables);
  const copied = pasteFragment(part);
  const foreign = bindPastedVariables(part, copied);
  const id = foreign.variables?.[0].id;
  assert.ok(id && id !== 'count');
  const go = foreign.shapes.find((s) => s.assignment)!;
  assert.equal(go.condition?.variable, id);
  assert.equal(go.assignment?.variable, id);
  assert.equal(foreign.shapes.find((s) => s.displayVariable)?.displayVariable, id);
  assert.ok(foreign.shapes.some((s) => s.id === go.condition?.otherwise));
  board.updateVariable('count', { name: 'Current', initial: 9 });
  const local = bindPastedVariables(part, copied, board.get());
  assert.deepEqual(local.variables, []);
  assert.equal(local.shapes.find((s) => s.assignment)?.assignment?.variable, 'count');
});
test('a concurrent unlink never converts a conditional jump to an unconditional jump', () => {
  const { board: a, trigger } = kit();
  a.update('go', { condition: undefined });
  const b = new Board(a.snapshot());
  a.update('go', { to: undefined });
  b.update('go', { condition: trigger.condition });
  const x = a.snapshot(),
    y = b.snapshot();
  a.merge(y);
  b.merge(x);
  assert.deepEqual(a.graph(), b.graph());
  const go = a.query().find((s) => s.id === 'go')!;
  assert.ok(!go.condition && !go.to);
  a.update('go', { to: 'd' });
  assert.equal(a.query().find((s) => s.id === 'go')!.condition, undefined);
});

test('changing to a layer or overlay concurrently with a new condition keeps the alternative edit reversible', () => {
  for (const patch of [{ to: 'label' }, { to: 'c' }, { interaction: { action: 'overlay' as const } }]) {
    const { board: a, trigger } = kit();
    a.update('go', { condition: undefined });
    const b = new Board(a.snapshot());
    a.update('go', { condition: trigger.condition });
    b.update('go', patch);
    const x = a.snapshot(),
      y = b.snapshot();
    a.merge(y);
    b.merge(x);
    assert.deepEqual(a.graph(), b.graph());
    const go = a.query().find((s) => s.id === 'go')!;
    assert.equal(go.condition, undefined);
    assert.equal(go.to, patch.to ?? 'b');
    assert.equal(go.interaction?.action, patch.interaction?.action);
    b.undo();
    a.merge(b.snapshot());
    assert.deepEqual(a.graph(), b.graph());
    assert.deepEqual(a.query().find((s) => s.id === 'go')!.condition, trigger.condition);
  }
});

test('conditional paths avoid intervening frames, match the SVG and omit incomplete branches', () => {
  const { board } = kit();
  const scene = projectScene(board.query());
  const paths = prototypePaths(new Map(scene.map((s) => [s.id, s])));
  assert.equal(paths.length, 2);
  const [first, other] = paths;
  assert.equal(first.alternate, false);
  assert.equal(other.alternate, true);
  assert.match(first.d, / C /);
  assert.match(other.d, / C .* C /);
  assert.ok(other.below! > scene.find((s) => s.id === 'b')!.height);
  const out = vector(scene);
  for (const p of paths) assert.ok(out.svg.includes('d="' + p.d + '"'));
  assert.match(out.svg, /stroke-dasharray="7 5"/);
  for (const id of ['b', 'c', 'a']) {
    const svg = vector(scene.map((s) => (s.id === id ? { ...s, hidden: true } : s))).svg;
    assert.doesNotMatch(svg, /marker-end=/);
  }
  const clean = prototypePaths(new Map(scene.filter((s) => s.id !== 'b').map((s) => [s.id, s])));
  assert.deepEqual(clean, []);
});
test('retargeting a branch accepts child drops, keeps both arms distinct and preserves the assignment on undo', () => {
  const { board } = kit(),
    before = board.graph();
  const inside = shape('text', 20, 30, { id: 'inside', parent: 'd' });
  board.edit([inside]);
  for (const id of ['label', 'go', 'a', 'b', 'c'])
    assert.deepEqual(reconnect(board.query(), 'go', 'otherwise', id), []);
  board.edit(reconnect(board.query(), 'go', 'otherwise', 'inside'));
  const go = board.query().find((s) => s.id === 'go')!;
  assert.equal(go.condition?.otherwise, 'd');
  assert.equal(go.to, 'b');
  assert.equal(go.assignment?.variable, 'count');
  assert.deepEqual(reconnect(board.query(), 'go', 'end', 'inside'), []);
  board.undo();
  board.undo();
  assert.deepEqual(board.graph(), before);
});
