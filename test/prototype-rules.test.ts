import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  Board,
  shape,
  toGraph,
  fromGraph,
  reviewDocument,
  orderedAssignment,
  assignmentSteps,
  branchCondition,
  conditionTests,
  type VariableWrite,
  type VariableTest,
  type Shape,
} from '../src/model';
import { prototypeValues, prototypeAction } from '../src/prototype-state';
import { presentationDocument } from '../src/presentation';
import { copyFragment, pasteFragment } from '../src/fragment';
import { pageFragment, placePage } from '../src/transfer';
import { duplicatePage } from '../src/pages';
import { reconnect } from '../src/vertices';

const writes: VariableWrite[] = [
  { variable: 'seats', op: 'set', value: 1 },
  { variable: 'guests', op: 'toggle' },
  { variable: 'seats', op: 'add', value: 2 },
  { variable: 'meeting', op: 'set', value: 'Studio' },
];
const tests: VariableTest[] = [
  { variable: 'seats', op: 'gte', value: 3 },
  { variable: 'guests', op: 'eq', value: true },
  { variable: 'meeting', op: 'eq', value: 'Studio' },
];
function kit() {
  const frames = ['a', 'b', 'c', 'd'].map((id, i) => shape('frame', 410 * i, 0, { id, z: i }));
  const button = shape('button', 0, 0, {
    id: 'book',
    parent: 'a',
    z: 5,
    to: 'b',
    assignment: orderedAssignment(writes),
    condition: branchCondition(tests, 'c'),
  });
  const variables = [
    { id: 'seats', name: 'Private seats', initial: 5 },
    { id: 'guests', name: 'With guest', initial: false },
    { id: 'meeting', name: 'Office', initial: 'Hall' },
    { id: 'other', name: 'Other', initial: 'Hidden value' },
  ];
  const board = new Board({ version: 1, title: 'Studio', variables, shapes: [...frames, button] });
  return { board, button, values: prototypeValues(variables) };
}
const get = (b: Board) => b.query().find((s) => s.id === 'book')!;
test('one click runs ordered writes and compares final values with all or any', () => {
  const { board, button, values } = kit();
  const original = board.graph();
  const result = prototypeAction(button, values);
  assert.equal(result.valid, true);
  assert.equal(result.to, 'b');
  assert.equal(result.write, undefined);
  assert.deepEqual(
    result.writes.map((w) => w.value),
    [1, true, 3, 'Studio'],
  );
  assert.equal(values.get('seats'), 5);
  const reverse = { ...button, assignment: orderedAssignment([...writes].reverse()) };
  assert.equal(prototypeAction(reverse, values).to, 'c');
  assert.equal(
    prototypeAction({ ...reverse, condition: branchCondition(tests, 'c', 'any') }, values).to,
    'b',
  );
  const none = {
    ...reverse,
    assignment: undefined,
    condition: branchCondition([{ ...tests[0], value: 8 }, ...tests.slice(1)], 'c', 'any'),
  };
  assert.equal(prototypeAction(none, values).to, 'c');
  assert.deepEqual(board.graph(), original);
  assert.equal(board.canUndo(), false);
});
test('failed steps and missing comparisons return no partial writes or navigation', () => {
  const { button, values } = kit();
  for (const patch of [
    { assignment: orderedAssignment([...writes, { variable: 'seats', op: 'add', value: 99999999 }]) },
    { assignment: orderedAssignment([...writes, { variable: 'missing', op: 'set', value: 1 }]) },
    { condition: branchCondition([...tests, { variable: 'absent', op: 'eq', value: true }], 'c', 'any') },
    { condition: branchCondition([...tests, { variable: 'seats', op: 'ne', value: '3' }], 'c', 'any') },
  ]) {
    const result = prototypeAction({ ...button, ...patch }, values);
    assert.deepEqual(result, { valid: false, write: undefined, writes: [], to: undefined });
  }
  assert.equal(values.get('guests'), false);
});
test('numbered graph slots preserve order, reject duplicate, missing, nested and malformed operations', () => {
  const { board } = kit(),
    graph = board.graph(),
    before = structuredClone(graph);
  const props = graph.entities.find((e) => e.id === 'shape:book')!.properties;
  assert.doesNotMatch(JSON.stringify(props), /seats|guests|meeting/);
  for (const kind of [
    'assignVariable:1',
    'assignVariable:2',
    'assignVariable:3',
    'testVariable:1',
    'testVariable:2',
  ]) {
    const edge = graph.relations.find((r) => r.kind === kind)!;
    assert.ok(edge);
    assert.throws(() => fromGraph({ ...graph, relations: graph.relations.filter((r) => r !== edge) }));
    assert.throws(() => fromGraph({ ...graph, relations: [...graph.relations, edge] }));
    for (const slot of [
      kind + ':1',
      'assignVariable:0',
      'testVariable:01',
      'assignVariable:16',
      'testVariable:1.0',
      'assignVariable:-1',
    ])
      assert.throws(() =>
        fromGraph({ ...graph, relations: [...graph.relations, { ...edge, kind: slot }] } as typeof graph),
      );
  }
  assert.deepEqual(toGraph(fromGraph({ ...graph, relations: [...graph.relations].reverse() })), graph);
  assert.deepEqual(graph, before);
  for (const spec of [{ variable: 'seats' }, { then: [] }, { nested: 'bad' }]) {
    const altered = structuredClone(graph);
    Object.assign(
      (altered.entities.find((e) => e.id === 'shape:book')!.properties.assignment as { then: object[] })
        .then[0],
      spec,
    );
    assert.throws(() => fromGraph(altered));
  }
  assert.deepEqual(new Board(board.snapshot()).graph(), graph);
});
test('limits and types are checked before writing, single steps retain their original format', () => {
  const { board, button } = kit(),
    graph = board.graph();
  for (const patch of [
    { assignment: { ...button.assignment, then: [] } },
    { assignment: { ...button.assignment, then: [{ variable: 'seats', op: 'toggle' }] } },
    { assignment: { ...button.assignment, then: [{ variable: 'meeting', op: 'add', value: 2 }] } },
    { assignment: { ...button.assignment, then: [{ ...writes[0], then: [writes[0]] }] } },
    { assignment: { ...button.assignment, then: [{ variable: 'seats', op: 'add', value: NaN }] } },
    { assignment: { ...button.assignment, then: Array(16).fill(writes[1]) } },
    { condition: { ...button.condition, match: 'some' } },
    { condition: { ...button.condition, tests: undefined } },
    { condition: { ...button.condition, tests: [{ ...tests[0], variable: 'missing' }] } },
    { condition: { ...button.condition, tests: [{ ...tests[1], op: 'gt' }] } },
    { condition: { ...button.condition, tests: Array(16).fill(tests[1]) } },
  ])
    assert.throws(() => board.update('book', patch as Partial<Shape>));
  assert.throws(() => orderedAssignment([]));
  assert.throws(() => branchCondition([], 'c'));
  assert.deepEqual(board.graph(), graph);
  const all = Array(16).fill(writes[1]);
  board.update('book', {
    assignment: orderedAssignment(all),
    condition: branchCondition(Array(16).fill(tests[1]), 'c'),
  });
  assert.deepEqual(new Board(board.graph()).graph(), board.graph());
  board.update('book', {
    assignment: orderedAssignment([writes[0]]),
    condition: branchCondition([tests[0]], 'c'),
  });
  assert.deepEqual(get(board).assignment, writes[0]);
  assert.deepEqual(get(board).condition, { ...tests[0], otherwise: 'c' });
});
test('branch export strips hidden or unrelated data, remaps every slot and survives paste and retargeting', () => {
  const { board } = kit();
  const part = presentationDocument(board.get(), 'first', 'a', 'flow');
  assert.equal(part.data.variables?.length, 3);
  assert.doesNotMatch(JSON.stringify(part), /Private|Hidden value|seats|meeting|guests|Office/);
  const exported = part.data.shapes.find((s) => s.condition)!;
  assert.equal(prototypeAction(exported, prototypeValues(part.data.variables)).to, exported.to);
  const serialized = JSON.parse(JSON.stringify(toGraph(part.data)));
  assert.deepEqual(new Board(serialized).graph(), serialized);
  const placed = placePage(pageFragment(board.get(), 'first'), [], { x: 0, y: 0 });
  const hit = placed.shapes.find((s) => s.condition)!;
  assert.equal(prototypeAction(hit, prototypeValues(placed.variables)).to, hit.to);
  for (const a of [...assignmentSteps(hit.assignment), ...conditionTests(hit.condition)])
    assert.ok(placed.variables!.some((v) => v.id === a.variable));
  const fragment = copyFragment(board.query(), ['a', 'b', 'c'], board.get().variables);
  assert.doesNotThrow(() => new Board({ ...fragment, shapes: pasteFragment(fragment) }));
  const small = copyFragment(board.query(), ['a', 'c'], board.get().variables);
  assert.ok(!small.shapes.find((s) => s.id === 'book')!.assignment);
  assert.ok(!small.variables);
  const page = duplicatePage(board, 'first');
  const copy = board.query({ page: page.id }).find((s) => s.condition)!;
  assert.deepEqual(conditionTests(copy.condition), tests);
  assert.notEqual(copy.condition?.otherwise, 'c');
  board.undo();
  board.edit(reconnect(board.query(), 'book', 'otherwise', 'd'));
  assert.equal(get(board).condition?.otherwise, 'd');
  assert.deepEqual(conditionTests(get(board).condition), tests);
  board.update('d', { hidden: true });
  const view = reviewDocument(board.get());
  assert.equal(view.variables, undefined);
  assert.doesNotMatch(JSON.stringify(view), /Studio".*Studio|meeting|guests|seats/);
});
test('removing any referenced variable drops the affected lists as units, undo restores all bindings', () => {
  const { board } = kit();
  const first = board.graph();
  board.removeVariable('guests');
  const s = get(board);
  assert.ok(!s.assignment && !s.condition && !s.to);
  board.undo();
  assert.deepEqual(board.graph(), first);
  board.redo();
  assert.equal(get(board).to, undefined);
});
test('a concurrent deletion wins over late references and undo restores the complete lists', () => {
  const { board: a } = kit();
  a.update('book', { condition: undefined, assignment: undefined });
  const b = new Board(a.snapshot());
  a.removeVariable('guests');
  b.update('book', { assignment: orderedAssignment(writes), condition: branchCondition(tests, 'c') });
  const x = a.snapshot(),
    y = b.snapshot();
  a.merge(y);
  b.merge(x);
  assert.deepEqual(a.graph(), b.graph());
  for (const key of ['condition', 'assignment', 'to'] as const) assert.equal(get(a)[key], undefined);
  a.undo();
  b.merge(a.snapshot());
  assert.deepEqual(a.graph(), b.graph());
  assert.deepEqual(assignmentSteps(get(a).assignment), writes);
  assert.deepEqual(conditionTests(get(a).condition), tests);
});
test('custom Boolean labels remain presentation data and retain their type through edits and undo', () => {
  const { board } = kit(),
    before = board.graph();
  const labels = { on: 'Member', off: 'Guest' };
  board.updateVariable('guests', { labels });
  board.update('book', { displayVariable: 'guests' });
  const cut = presentationDocument(board.get(), 'first', 'a', 'flow');
  const hit = cut.data.shapes.find((s) => s.assignment)!;
  assert.deepEqual(cut.data.variables?.find((v) => v.id === hit.displayVariable)?.labels, labels);
  assert.deepEqual(new Board(board.snapshot()).graph(), board.graph());
  board.updateVariable('guests', { name: 'Account' });
  assert.deepEqual(board.get().variables?.find((v) => v.id === 'guests')!.labels, labels);
  assert.throws(() => board.updateVariable('meeting', { labels }));
  assert.throws(() => board.updateVariable('guests', { labels: { on: 'Member', off: '' } }));
  board.updateVariable('guests', { labels: undefined });
  assert.ok(!board.get().variables?.find((v) => v.id === 'guests')!.labels);
  board.undo();
  board.undo();
  board.undo();
  board.undo();
  assert.deepEqual(board.graph(), before);
});
