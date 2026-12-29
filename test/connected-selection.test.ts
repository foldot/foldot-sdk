import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { connectedSelection, connectionIndex, type ConnectionScope } from '../src/connected-selection';
import { diagramKinds } from '../src/contract';
import { copyShapes } from '../src/scene';
import { styleConnectors } from '../src/wire-style';
function sample() {
  const cards = ['order', 'delivery', 'post', 'rush', 'dispatch', 'reader', 'invoice', 'other'].map((id, i) =>
    shape(i ? diagramKinds[i] : 'note', i * 210, (i % 2) * 200, { id, z: i, text: id }),
  );
  const all = [...cards];
  const link = (x: number, y: number, id: string) =>
    all.push({ ...wire(cards[x], cards[y]), id, z: all.length + 1, text: id });
  link(0, 1, 'pack');
  link(1, 2, 'standard');
  link(1, 3, 'express');
  link(2, 4, 'ship');
  link(3, 4, 'drop');
  link(4, 5, 'notify');
  link(4, 6, 'billing');
  return all;
}
test('connectivity scopes follow the stored direction and never write selection into history', () => {
  const b = new Board({ version: 1, title: 'Studio', shapes: sample() });
  const before = b.graph();
  const from = (scope: ConnectionScope) => connectedSelection(b.query(), ['dispatch'], scope);
  assert.deepEqual(from('upstream'), {
    ids: ['order', 'delivery', 'post', 'rush', 'dispatch'],
    wires: ['pack', 'standard', 'express', 'ship', 'drop'],
  });
  assert.deepEqual(from('downstream'), {
    ids: ['dispatch', 'reader', 'invoice'],
    wires: ['notify', 'billing'],
  });
  assert.deepEqual(from('neighbors'), {
    ids: ['post', 'rush', 'dispatch', 'reader', 'invoice'],
    wires: ['ship', 'drop', 'notify', 'billing'],
  });
  assert.equal(from('all').ids.length, 7);
  assert.deepEqual(connectedSelection(b.query(), ['reader'], 'downstream'), { ids: ['reader'], wires: [] });
  assert.deepEqual(connectedSelection(b.query(), ['post', 'post', 'rush'], 'downstream').ids, [
    'post',
    'rush',
    'dispatch',
    'reader',
    'invoice',
  ]);
  assert.equal(b.canUndo(), false);
  assert.deepEqual(b.graph(), before);
});
test('all equally short paths survive including reversed and parallel edges but no lateral edge or detour', () => {
  const s = sample();
  s.push(
    { ...wire(s[3], s[2]), id: 'across' },
    { ...wire(s[2], s[1]), id: 'parallel' },
    { ...wire(s[6], s[5]), id: 'detour' },
  );
  const result = connectedSelection(s, ['order', 'reader'], 'between');
  assert.deepEqual(result, {
    ids: ['order', 'delivery', 'post', 'rush', 'dispatch', 'reader'],
    wires: ['pack', 'standard', 'express', 'ship', 'drop', 'notify', 'parallel'],
    distance: 4,
  });
  assert.deepEqual(connectedSelection(s, ['reader', 'order'], 'between'), result);
  assert.deepEqual(connectedSelection(s, ['rush', 'post'], 'between'), {
    ids: ['post', 'rush'],
    wires: ['across'],
    distance: 1,
  });
  assert.deepEqual(connectedSelection(s, ['delivery'], 'neighbors').wires, [
    'pack',
    'standard',
    'express',
    'parallel',
  ]);
  assert.deepEqual(connectedSelection(s, ['post', 'other'], 'between'), { ids: [], wires: [] });
  assert.deepEqual(connectedSelection(s, ['post', 'post'], 'between'), { ids: [], wires: [] });
  assert.deepEqual(connectedSelection(s, ['order', 'post', 'rush'], 'between'), { ids: [], wires: [] });
});
test('hidden and locked connectors and steps, groups and hidden ancestry stop traversal', () => {
  for (const patch of [{ locked: true }, { hidden: true }]) {
    const scene = sample().map((s) => (['standard', 'express'].includes(s.id) ? { ...s, ...patch } : s));
    assert.deepEqual(connectedSelection(scene, ['order']).ids, ['order', 'delivery']);
  }
  for (const patch of [{ group: 'related' }, { locked: true }, { hidden: true }]) {
    const frame = shape('frame', 0, 0, { id: 'work', ...patch });
    const nest = shape('frame', 0, 0, { id: 'inside', parent: frame.id });
    const scene = sample().map((s) => (s.id === 'delivery' ? { ...s, parent: nest.id } : s));
    assert.deepEqual(connectedSelection([...scene, frame, nest], ['order']), { ids: ['order'], wires: [] });
    assert.deepEqual(connectedSelection([...scene, frame, nest], ['order', 'delivery']), {
      ids: [],
      wires: [],
    });
    assert.equal(
      connectedSelection(
        [...scene, { ...frame, group: undefined, locked: false, hidden: false }, nest],
        ['order'],
      ).ids.length,
      7,
    );
  }
});
test('steps in frames can be reached without crossing pages, comments or direct prototype actions', () => {
  const s = sample();
  s[0].to = 'other';
  s[7].page = 'second';
  s[3].parent = 'work';
  s.push(
    shape('frame', 10, 10, { id: 'work' }),
    shape('comment', 12, 64, { id: 'comment', anchor: 'post', text: 'Proof' }),
  );
  const result = connectedSelection(s, ['order']);
  assert.equal(result.ids.length, 7);
  assert.ok(result.ids.includes('rush'));
  assert.deepEqual(connectedSelection(s, ['order', 'other']), { ids: [], wires: [] });
  assert.deepEqual(connectedSelection(s, ['missing']), { ids: [], wires: [] });
  assert.deepEqual(connectedSelection(s, []), { ids: [], wires: [] });
  assert.deepEqual(connectedSelection(s, ['pack']), { ids: [], wires: [] });
});
test('connector-only styling touches just the chosen paths, survives a peer merge and undoes in one step', () => {
  const b = new Board({ version: 1, title: 'Studio', shapes: sample() }),
    peer = new Board(b.snapshot()),
    before = b.graph();
  const traced = connectedSelection(b.query(), ['order', 'reader'], 'between');
  assert.equal(styleConnectors(b, traced.wires, { dash: 'dash-dot', weight: 4 }).length, 6);
  assert.equal(b.query({ kind: 'wire' }).filter((s) => s.dash === 'dash-dot').length, 6);
  assert.equal(b.query({ kind: 'wire' }).find((s) => s.id === 'billing')!.dash, undefined);
  peer.merge(b.snapshot());
  assert.deepEqual(peer.graph(), b.graph());
  b.undo();
  peer.merge(b.snapshot());
  assert.deepEqual(b.graph(), before);
  assert.deepEqual(peer.graph(), before);
});
test('duplicating an entire component remaps its internal wires, leaving two independent selections', () => {
  const s = sample(),
    part = connectedSelection(s, ['order']);
  const selected = new Set([...part.ids, ...part.wires]);
  const copies = copyShapes(
    s.filter((n) => selected.has(n.id)),
    50,
    80,
  );
  const b = new Board({ version: 1, title: 'Twins', shapes: [...s, ...copies] });
  const trace = connectedSelection(b.query(), [copies[0].id]);
  assert.equal(trace.ids.length, 7);
  assert.equal(trace.wires.length, 7);
  assert.ok([...trace.ids, ...trace.wires].every((id) => !selected.has(id)));
  assert.deepEqual(connectedSelection(b.query(), ['order']), part);
});
test('an iterative traversal handles a long loop and a shared index without duplicate results', () => {
  const cards = Array.from({ length: 10000 }, (_, i) => shape('rect', i, 0, { id: 'node-' + i }));
  const scene: Shape[] = [
    ...cards,
    ...cards.map((s, i) => ({ ...wire(s, cards[(i + 1) % cards.length]), id: 'edge-' + i })),
  ];
  const graph = connectionIndex(scene, 'node-0');
  for (const scope of ['all', 'upstream', 'downstream'] as const) {
    const hit = graph.select(['node-0'], scope);
    assert.equal(hit.ids.length, cards.length);
    assert.equal(hit.wires.length, cards.length);
  }
  const route = graph.select(['node-0', 'node-5000'], 'between');
  assert.equal(route.distance, 5000);
  assert.equal(route.wires.length, 10000);
  assert.equal(graph.select(['node-0', 'node-1'], 'between').distance, 1);
});
