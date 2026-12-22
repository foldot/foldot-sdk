import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  Board,
  shape,
  wire,
  wireTips,
  type Shape,
  type WireTip,
  fromGraph,
  reviewDocument,
} from '../src/model';
import { diagramPaths, tipPaths, wireEnds, wireMarkers, wirePaint } from '../src/connector';
import { connectShapes } from '../src/connections';
import { vector, projectScene } from '../src/scene';
import { copyFragment, pasteFragment } from '../src/fragment';
import { presentationDocument } from '../src/presentation';

const pair = (startTip: WireTip, endTip: WireTip) => ({ startTip, endTip });
function sample() {
  const frame = shape('frame', 0, 0, { width: 970, height: 460 });
  const a = shape('rect', 60, 68, { parent: frame.id }),
    b = shape('ellipse', 720, 200, { parent: frame.id });
  const edge = {
    ...wire(a, b),
    stroke: '#006f63',
    weight: 4,
    dash: 'dash-dot' as const,
    fromPort: 'right' as const,
    toPort: 'left' as const,
    ...pair('diamond', 'arrow'),
  };
  const board = new Board({ version: 1, title: 'Routes', shapes: [frame, a, b, edge] });
  return { board, frame, a, b, edge };
}
test('legacy arrowhead presets are read without changing the saved properties', () => {
  for (const [arrowheads, start, end] of [
    [undefined, 'none', 'open'],
    ['end', 'none', 'open'],
    ['none', 'none', 'none'],
    ['both', 'open', 'open'],
  ] as const) {
    const a = shape('note', 0, 0),
      b = shape('note', 420, 0);
    const board = new Board({ version: 1, title: 'Existing', shapes: [a, b, { ...wire(a, b), arrowheads }] });
    const saved = board.graph();
    const current = fromGraph(saved).shapes.find((s) => s.kind === 'wire')!;
    assert.deepEqual(wireEnds(current), pair(start, end));
    assert.deepEqual(wireEnds({ ...current, endTip: 'circle' }), pair(start, 'circle'));
    assert.deepEqual(wireEnds({ ...current, startTip: 'none' }), pair('none', end));
    const props = saved.entities.find((s) => s.type === 'wire')!.properties;
    assert.ok(!('startTip' in props) && !('endTip' in props));
    assert.equal(props.arrowheads, arrowheads);
    board.destroy();
  }
});
test('all 49 tip pairs use the same path and marker definitions in curves, elbows and straight SVG', () => {
  const { board, edge } = sample();
  const nodes = projectScene(board.get().shapes).filter((s) => s.kind !== 'wire');
  const byId = new Map(nodes.map((s) => [s.id, s]));
  for (const routing of ['curve', 'straight', 'elbow'] as const) {
    const route = diagramPaths([{ ...edge, routing }], byId).get(edge.id)!;
    for (const start of wireTips)
      for (const end of wireTips) {
        const current = { ...edge, ...pair(start, end), routing };
        const svg = vector([...nodes, current]).svg;
        assert.ok(svg.includes('d="' + route.d + '"'));
        assert.equal(svg.includes('marker-start='), start !== 'none');
        assert.equal(svg.includes('marker-end='), end !== 'none');
        assert.equal(svg.includes('auto-start-reverse'), start !== 'none');
        for (const [where, key] of [
          ['start', start],
          ['end', end],
        ] as const) {
          if (key === 'none') continue;
          const id = svg.match(new RegExp('marker-' + where + '="url[(]#([^)]+)[)]"'))![1];
          const def = svg.split('<marker id="' + id + '"')[1].split('</marker>')[0];
          assert.ok(def.includes('d="' + tipPaths[key] + '"'));
          assert.ok(def.includes('stroke="#006f63"'));
          assert.ok(def.includes('fill="' + (key === 'open' || key === 'bar' ? 'none' : '#006f63') + '"'));
          assert.ok(!def.includes('dasharray'));
        }
        const markers = wireMarkers(current, 'id', 'shared');
        assert.equal(markers.defs.length, new Set([start, end].filter((s) => s !== 'none')).size);
      }
  }
  board.destroy();
});
test('independent tip edits merge, undo by author and retain direction through reverse and handoff', () => {
  const { board, frame, a, b, edge } = sample();
  const peer = new Board(board.snapshot());
  board.update(edge.id, { startTip: 'bar' });
  peer.update(edge.id, { endTip: 'circle' });
  board.merge(peer.snapshot());
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  const current = (shapes: Shape[]) => shapes.find((s) => s.kind === 'wire')!;
  assert.deepEqual(wireEnds(current(board.get().shapes)), pair('bar', 'circle'));
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.deepEqual(wireEnds(current(peer.get().shapes)), pair('diamond', 'circle'));
  board.redo();
  const reverse = connectShapes(board, b.id, a.id, { edgeId: edge.id });
  assert.ok(reverse.ok);
  assert.equal(reverse.edge.from, b.id);
  assert.equal(reverse.edge.fromPort, 'left');
  const doc = board.get();
  for (const shapes of [
    doc.shapes,
    fromGraph(board.graph()).shapes,
    presentationDocument(doc).data.shapes,
    reviewDocument(doc).shapes,
    pasteFragment(copyFragment(doc.shapes, [frame.id])),
  ]) {
    assert.deepEqual(wireEnds(current(shapes)), pair('bar', 'circle'));
  }
  board.update(edge.id, { arrowheads: 'none', startTip: undefined, endTip: undefined });
  assert.deepEqual(wireEnds(current(board.get().shapes)), pair('none', 'none'));
  board.undo();
  assert.deepEqual(wireEnds(current(board.get().shapes)), pair('bar', 'circle'));
  board.destroy();
  peer.destroy();
});
test('invalid tip styles and misplaced properties fail without a partial update', () => {
  const { board, a, edge } = sample();
  const prior = board.graph();
  for (const key of ['startTip', 'endTip']) {
    for (const v of [false, null, {}, 2, 'invalid', 'constructor', 'open ']) {
      assert.throws(() => board.update(edge.id, { [key]: v, text: 'Changed' }));
      const malformed = structuredClone(prior);
      malformed.entities.find((s) => s.type === 'wire')!.properties[key] = v;
      assert.throws(() => fromGraph(malformed));
    }
    assert.throws(() => board.update(a.id, { [key]: 'circle' }));
  }
  assert.deepEqual(board.graph(), prior);
  board.destroy();
});
test('short connections make room for tips at low zoom without changing the saved weight', () => {
  const a = shape('rect', 0, 0),
    b = shape('rect', a.width + 24, 0);
  const edge = { ...wire(a, b, 'straight'), weight: 8, ...pair('diamond', 'circle') };
  const path = diagramPaths(
    [edge],
    new Map([
      [a.id, a],
      [b.id, b],
    ]),
  ).get(edge.id)!;
  assert.equal(path.length, 24);
  assert.equal(wirePaint(edge, path, 0.25).strokeWidth, 2);
  assert.equal(wirePaint({ ...edge, startTip: 'none' }, path, 0.25).strokeWidth, 4);
  assert.equal(wirePaint(edge, path, 8).strokeWidth, 1);
  assert.equal(edge.weight, 8);
});

test('painted runs meet the back of filled tips even when the two markers differ', () => {
  const { board, edge } = sample();
  const nodes = projectScene(board.get().shapes);
  const path = diagramPaths([edge], new Map(nodes.map((s) => [s.id, s]))).get(edge.id)!;
  for (const dash of ['long-dash', 'dotted', 'dash-dot', 'short-dash', 'dashed'] as const) {
    for (const zoom of [0.05, 0.5, 1, 6]) {
      const paint = wirePaint({ ...edge, dash }, path, zoom);
      const ratio = paint.pathLength! / path.length;
      const segments = paint.strokeDasharray!.split(' ').map(Number);
      const period = segments.reduce((a, b) => a + b, 0);
      // A diamond extends 4.75 strokes into the shaft and an arrow extends 4.5.
      for (const at of [paint.strokeWidth * 4.75, path.length - paint.strokeWidth * 4.5]) {
        const cycles = (at * ratio + paint.strokeDashoffset! - segments[0] / 2) / period;
        assert.ok(Math.abs(cycles - Math.round(cycles)) < 1e-8);
      }
    }
  }
  board.destroy();
});
