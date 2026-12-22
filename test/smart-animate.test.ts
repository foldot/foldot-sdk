import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, fromGraph, toGraph, type Shape } from '../src/model';
import { matchPrototypeLayers } from '../src/smart-animate';
import { presentationDocument, prototypeFlow } from '../src/presentation';
import { pasteFragment, copyFragment } from '../src/fragment';
import { projectScene } from '../src/projection';

const transition = { effect: 'smart', duration: 430, easing: 'ease-in-out' } as const;
function fixture() {
  const first = shape('frame', 0, 0, { id: 'day', flowName: 'Private start' });
  const second = shape('frame', 480, 0, { id: 'night' });
  const sun = shape('ellipse', 28, 40, { id: 'sun', parent: 'day', name: 'Private planet', fill: '#112233' });
  const moon = shape('ellipse', 140, 86, {
    id: 'moon',
    parent: 'night',
    name: 'Private planet',
    fill: '#bbccdd',
  });
  const navigate = shape('button', 0, 0, {
    parent: 'day',
    to: 'night',
    text: 'Enter',
    interaction: { action: 'navigate', transition },
  });
  return { first, second, sun, moon, navigate, items: [first, second, sun, moon, navigate] };
}
test('pairs are unique per parent and independent of layer or frame order', () => {
  const { items, moon, sun } = fixture();
  const left = shape('frame', 35, 0, { parent: 'day', name: 'Header', layout: 'vertical' });
  const right = shape('frame', 5, 0, { parent: 'night', name: 'Header', layout: 'vertical' });
  const child = shape('ellipse', 40, 60, { name: moon.name, parent: left.id });
  const other = shape('ellipse', 0, 0, { name: sun.name, parent: right.id });
  const nested = projectScene([...items, left, right, child, other].reverse());
  const matches = matchPrototypeLayers(nested, 'day', 'night');
  assert.equal(matches.length, 3);
  assert.equal(matches.find((m) => m.from.id === sun.id)?.to.id, moon.id);
  assert.equal(matches.find((m) => m.from.id === child.id)?.to.id, other.id);
  assert.equal(matches.find((m) => m.from.id === child.id)?.to.x, 501);
  assert.equal(matchPrototypeLayers(nested, 'night', 'day').length, 3);
  assert.deepEqual(matchPrototypeLayers(nested, 'day', left.id), []);
  const hidden = nested.map((s) => (s.id === right.id ? { ...s, hidden: true } : s));
  assert.deepEqual(
    matchPrototypeLayers(hidden, 'day', 'night').map((m) => m.to.id),
    ['moon'],
  );
});
test('ambiguous, hidden, mismatched and unlabelled layers never interpolate against unrelated objects', () => {
  const { items, moon } = fixture();
  for (const patch of [
    { name: '' },
    { name: 'Other' },
    { kind: 'rect' as const },
    { hidden: true },
    { text: 'Changed' },
    { gradient: { type: 'linear' as const, color: '#224466', angle: 90 } },
  ])
    assert.deepEqual(
      matchPrototypeLayers(
        items.map((s) => (s === moon ? { ...s, ...patch } : s)),
        'day',
        'night',
      ),
      [],
    );
  const duplicate = shape('ellipse', 0, 0, { name: moon.name, parent: 'day' });
  assert.deepEqual(matchPrototypeLayers([...items, duplicate], 'day', 'night'), []);
  assert.equal(matchPrototypeLayers([...items, { ...duplicate, hidden: true }], 'day', 'night').length, 1);
  assert.equal(matchPrototypeLayers(items, 'day', 'day').length, 0);
  assert.equal(matchPrototypeLayers(items, 'day', 'gone').length, 0);
});
test('presentations anonymize names without breaking the animation or exposing unlinked screens', () => {
  const { items } = fixture();
  const doc = new Board({
    version: 1,
    title: 'Confidential',
    shapes: [...items, shape('frame', 0, 650, { name: 'Private draft' })],
  });
  const before = doc.graph();
  const exported = presentationDocument(doc.get(), 'first', 'day', 'flow');
  const portable = JSON.parse(JSON.stringify({ ...exported, graph: toGraph(exported.data) }));
  assert.doesNotMatch(JSON.stringify(portable), /Private|planet|Confidential|sun|moon|Private draft/);
  assert.equal(Object.keys(portable.layerKeys).length, 2);
  const shapes = fromGraph(portable.graph).shapes;
  const frames = prototypeFlow(shapes, portable.initial)!.screens;
  const pairs = matchPrototypeLayers(shapes, frames[0].id, frames[1].id, portable.layerKeys);
  assert.equal(pairs.length, 1);
  assert.equal(pairs[0].from.fill, '#112233');
  assert.equal(pairs[0].to.fill, '#bbccdd');
  assert.deepEqual(doc.graph(), before);
  const copy = pasteFragment(copyFragment(doc.query(), ['day', 'night']));
  const trigger = copy.find((s) => s.to)!;
  assert.equal(matchPrototypeLayers(copy, trigger.parent!, trigger.to!).length, 1);
  doc.update('sun', { name: 'Duplicate' });
  assert.equal(matchPrototypeLayers(doc.query(), 'day', 'night').length, 0);
  doc.undo();
  assert.deepEqual(doc.graph(), before);
});
test('smart navigation and concurrent edits survive sync without losing settings on destination deletion undo', () => {
  const { items, navigate } = fixture();
  const a = new Board({ version: 1, title: 'Flows', shapes: items }),
    b = new Board(a.snapshot());
  const sync = () => {
    const x = a.snapshot(),
      y = b.snapshot();
    a.merge(y);
    b.merge(x);
    assert.deepEqual(a.graph(), b.graph());
  };
  a.update('sun', { x: 77 });
  b.update(navigate.id, {
    interaction: { action: 'navigate', transition: { ...transition, duration: 640 } },
  });
  sync();
  assert.equal(a.query().find((s) => s.id === 'sun')?.x, 77);
  const before = a.graph();
  assert.throws(() => a.update(navigate.id, { interaction: { action: 'overlay', transition } }));
  assert.deepEqual(a.graph(), before);
  a.edit([], ['night', 'moon']);
  sync();
  assert.equal(b.query().find((s) => s.id === navigate.id)?.interaction, undefined);
  a.undo();
  sync();
  assert.deepEqual(a.graph(), before);
  assert.deepEqual(new Board(before).graph(), before);
});

import { linkedFrame } from '../src/linked-frame';
import { wire } from '../src/contract';
test('linked screen creation remaps nested geometry, preserves existing names, includes local wires and undoes in one edit', () => {
  const frame = shape('frame', 0, 0, { width: 320, height: 480, flowName: 'Flow 1' });
  const block = shape('frame', 440, 0, { width: 360, height: 480 });
  const group = shape('frame', 18, 12, { parent: frame.id, name: 'Controls' });
  const orange = shape('ellipse', 40, 40, { parent: group.id, name: 'Ellipse 1' });
  const blue = shape('ellipse', 10, 40, { parent: group.id });
  const trigger = shape('button', 0, 320, { parent: frame.id, text: 'Next' });
  const hidden = shape('rect', 5, 5, { parent: frame.id, hidden: true });
  const source = [
    frame,
    group,
    orange,
    blue,
    trigger,
    hidden,
    block,
    wire(orange, blue),
    wire(orange, block),
  ];
  const board = new Board({ version: 1, title: 'Studio', shapes: source });
  const original = board.graph();
  const change = linkedFrame(board.get(), trigger.id);
  assert.deepEqual(board.graph(), original);
  board.edit(change.edits);
  const all = new Map(board.query().map((s) => [s.id, s]));
  const dest = all.get(change.target)!;
  assert.equal(dest.x, 896);
  assert.equal(dest.flowName, undefined);
  assert.equal(all.get(change.trigger)?.to, frame.id);
  assert.equal(all.get(trigger.id)?.to, change.target);
  assert.equal(all.get(blue.id)?.name, 'Ellipse 2');
  assert.equal(all.get(orange.id)?.name, 'Ellipse 1');
  assert.equal(all.get(group.id)?.name, 'Controls');
  assert.equal(board.query({ kind: 'wire' }).length, 3);
  assert.equal(board.query({ kind: 'rect' }).length, 1);
  assert.equal(matchPrototypeLayers(board.query(), frame.id, dest.id).length, 4);
  assert.throws(() => linkedFrame(board.get(), trigger.id));
  const saved = board.graph();
  board.undo();
  assert.deepEqual(board.graph(), original);
  board.redo();
  assert.deepEqual(board.graph(), saved);
});
