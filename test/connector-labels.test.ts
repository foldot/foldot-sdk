import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { diagramPaths } from '../src/connector';
import { vector, projectScene } from '../src/scene';
import { planConnectorLabels, type ConnectorLabelOptions } from '../src/connector-labels';
import { rotatedBounds } from '../src/viewport';
import { planFlowPrototype } from '../src/storyboard';
import { firstSheet } from '../src/contract';

const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id, i) =>
  shape('rect', i >= 2 ? 710 : 0, i % 2 ? 284 : 0, { id, text: id, width: 164, height: 108, z: i + 1 }),
);
const blue = {
  ...wire(a, d),
  text: 'Guided visit',
  id: 'blue',
  z: 6,
  weight: 3,
  fromPort: 'right' as const,
  toPort: 'left' as const,
};
const orange = {
  ...wire(b, c),
  text: 'Self guided',
  id: 'orange',
  z: 7,
  fromPort: 'right' as const,
  toPort: 'left' as const,
};
const straight = { ...wire(a, c, 'straight'), id: 'ac', z: 6, text: 'Ticket' };
const fresh = (...shapes: Shape[]) => new Board({ version: 1, title: 'Museum', shapes });
const cross = () => fresh(a, b, c, d, blue, orange);
const lines = (board: Board) => board.query({ kind: 'wire' });
function paths(board: Board) {
  return diagramPaths(
    lines(board),
    new Map(projectScene(board.get().shapes.filter((n) => n.kind !== 'wire')).map((n) => [n.id, n])),
  );
}
function plan(board: Board, options: ConnectorLabelOptions = {}) {
  const p = planConnectorLabels(board, options);
  assert.ok(p.ok, p.ok ? '' : p.reason);
  return p;
}
const view = (svg: string) => svg.match(/viewBox="([^"]+)"/)?.[1];
test('arrange labels separates two curves at a crossing, with the same preview, editor and export geometry', () => {
  const board = cross(),
    original = board.graph(),
    before = paths(board);
  assert.equal(before.get(blue.id)!.mx, before.get(orange.id)!.mx);
  assert.ok(Math.abs(before.get(blue.id)!.my - before.get(orange.id)!.my) < 1e-6);
  const p = plan(board);
  assert.equal(p.moves.length, 2);
  assert.deepEqual(p.unresolved, []);
  const first = p.previewSVG({ before: true, zoom: true }),
    last = p.previewSVG({ zoom: true });
  assert.equal(view(first), view(last));
  assert.notEqual(first, last);
  assert.notEqual(view(p.previewSVG()), view(last));
  assert.deepEqual(board.graph(), original);
  assert.ok(p.apply().ok);
  const after = paths(board),
    svg = vector(projectScene(board.get().shapes)).svg;
  assert.ok(Math.abs(after.get(blue.id)!.my - after.get(orange.id)!.my) > 30);
  for (const w of lines(board)) {
    const path = after.get(w.id)!;
    assert.equal(before.get(w.id)!.d, path.d);
    for (const source of [last, svg]) {
      assert.ok(source.includes('d="' + path.d + '"'));
      const x = source.match(new RegExp('<text x="([^"]+)" y="([^"]+)"[^>]*>' + w.text + '</text>'));
      assert.ok(x && Math.abs(+x[1] - path.mx) < 1e-6 && Math.abs(+x[2] - path.my) < 1e-6);
    }
  }
  const graph = board.graph();
  assert.deepEqual(new Board(graph).graph(), graph);
  assert.deepEqual(plan(board, { includePositioned: true }).moves, []);
  board.undo();
  assert.deepEqual(board.graph(), original);
  board.redo();
  assert.deepEqual(board.graph(), graph);
});
test('selected labels avoid rotated obstacles, unlabelled connectors and thick arrow tips', () => {
  const block = shape('rect', 390, 37, { id: 'wall', angle: Math.PI / 4, width: 86, height: 34, z: 5 });
  const board = fresh(a, c, straight, block);
  const p = plan(board);
  assert.equal(p.moves.length, 1);
  assert.ok(p.apply().ok);
  const x = paths(board).get('ac')!.mx,
    rect = rotatedBounds(block);
  assert.ok(x + 25 < rect.x || x - 25 > rect.x + rect.width);
  const wires = fresh(a, b, c, d, blue, { ...orange, text: '' });
  const one = plan(wires, { ids: [blue.id] });
  assert.equal(one.moves.length, 1);
  assert.deepEqual(one.unresolved, []);
  const thick = fresh(a, { ...c, x: 330 }, { ...straight, startTip: 'triangle', weight: 8 });
  const shift = plan(thick, { position: 'start' });
  assert.ok(!shift.moves.length || shift.moves[0].to > 25);
});
test('manual, locked and hidden labels never move implicitly and an unsolved label stays in place', () => {
  const board = fresh(a, b, c, d, { ...blue, labelPercent: 50 }, { ...orange, locked: true });
  const p = plan(board);
  assert.deepEqual(p.locked, [orange.id]);
  assert.deepEqual(p.positioned, [blue.id]);
  assert.equal(p.unresolved.length, 2);
  assert.equal(p.moves.length, 0);
  const second = plan(board, { includePositioned: true });
  assert.deepEqual(
    second.moves.map((m) => m.id),
    [blue.id],
  );
  assert.ok(second.apply().ok);
  assert.equal(lines(board)[1].labelPercent, undefined);
  const hidden = fresh(a, b, c, d, blue, { ...orange, hidden: true });
  assert.deepEqual(plan(hidden).moves, []);
  assert.ok(!planConnectorLabels(hidden, { ids: [orange.id] }).ok);
  const short = fresh(a, { ...c, x: 180 }, { ...straight, text: 'No room for this caption' });
  const impossible = plan(short);
  assert.equal(impossible.unresolved[0].id, 'ac');
  assert.equal(impossible.moves.length, 0);
  assert.ok(impossible.apply().ok);
  assert.ok(!short.canUndo());
});
test('a single label, exact preferences, manual waypoints, auto routing and nested frame coordinates', () => {
  const parent = shape('frame', 904, 582, { id: 'outer', z: 0, width: 1200, height: 700 });
  const sub = shape('frame', 20, 35, { id: 'inside', z: 1, parent: parent.id, width: 1080, height: 500 });
  for (const variant of [
    { routing: 'elbow' as const, waypoints: [[0, 120]] as [number, number][] },
    { routing: 'curve' as const, autoRoute: true },
    { routing: 'curve' as const, bend: 60 },
    { routing: 'straight' as const },
  ]) {
    const board = fresh(
      parent,
      sub,
      { ...a, parent: sub.id },
      { ...c, parent: sub.id },
      { ...straight, ...variant },
    );
    const path = paths(board).get('ac')!;
    const p = plan(board, { position: 'end' });
    assert.equal(p.moves[0].to, 75);
    assert.match(p.previewSVG(), /Ticket/);
    assert.ok(p.apply().ok);
    const after = paths(board).get('ac')!;
    assert.equal(path.d, after.d);
    assert.ok(after.mx > parent.x + 500);
    assert.equal(plan(board, { position: 'start' }).moves.length, 0);
    assert.equal(plan(board, { position: 'start', includePositioned: true }).moves[0].to, 25);
  }
});
test('peer edits invalidate the plan, local undo preserves their text and both replicas agree', () => {
  const board = cross(),
    peer = new Board(board.snapshot()),
    p = plan(board);
  peer.update('a', { text: 'New name' });
  board.merge(peer.snapshot());
  assert.equal(p.apply().ok, false);
  assert.ok(lines(board).every((w) => w.labelPercent === undefined));
  const p2 = plan(board, { ids: ['orange'] });
  assert.equal(p2.moves.length, 1);
  assert.ok(p2.apply().ok);
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  board.undo();
  peer.merge(board.snapshot());
  assert.equal(board.query().find((s) => s.id === 'a')!.text, 'New name');
  assert.ok(lines(peer).every((w) => w.labelPercent === undefined));
});
test('arranging a selected page preserves other sheets and the generated prototype links', () => {
  const other = [
    { ...a, id: 'n', page: 'next' },
    { ...c, id: 'm', page: 'next' },
  ];
  const alt = { ...wire(other[0], other[1]), id: 'new-link', text: 'Continue' };
  const board = new Board({
    version: 1,
    title: 'Pages',
    pages: [firstSheet, { id: 'next', name: 'Two', position: 1 }],
    shapes: [a, c, straight, ...other, alt],
  });
  for (const ids of [[], ['missing'], ['a'], ['ac', 'ac'], ['new-link', 'ac']])
    assert.equal(planConnectorLabels(board, { ids }).ok, false);
  const p = plan(board, { ids: ['new-link'], position: 'end' });
  assert.equal(p.moves.length, 1);
  assert.ok(p.apply().ok);
  planFlowPrototype(board, 'a').apply();
  const before = board.graph();
  assert.ok(plan(board, { position: 'start' }).apply().ok);
  const after = board.graph();
  assert.deepEqual(after.relations, before.relations);
  assert.ok(after.relations.some((r) => r.kind === 'sourceWire'));
  assert.deepEqual(
    after.entities.filter((s) => s.id !== 'shape:ac'),
    before.entities.filter((s) => s.id !== 'shape:ac'),
  );
});
test('automatic SVG exports include overhanging labels and preserve explicit frame crops', () => {
  const x = { ...a, width: 96, height: 66 };
  const y = { ...x, id: 'bottom', y: 316 };
  const link = { ...wire(x, y), text: 'Use the accessible entrance on the east side' };
  const compact = vector([x, y, { ...link, text: 'Enter' }]);
  assert.equal(compact.w, 160);
  const result = vector([x, y, link]);
  assert.ok(result.w > 340);
  const frame = vector([x, y, link], { x: 0, y: 0, width: 96, height: 382 });
  assert.equal(frame.w, 96);
  assert.equal(frame.h, 382);
  assert.equal(view(frame.svg), '0 0 96 382');
});
