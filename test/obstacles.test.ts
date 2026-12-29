import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, fromGraph, type Shape } from '../src/model';
import { diagramPaths } from '../src/connector';
import { obstacleIndex } from '../src/obstacles';
import { traceWire, wireLabelPercent } from '../src/waypoints';
import { connectShapes } from '../src/connections';
import { vector, projectScene, frameScene } from '../src/scene';
import { rotatedBounds } from '../src/viewport';
import { presentationDocument } from '../src/presentation';
function demo(vertical = false) {
  const make = (id: string, x: number, y: number, width: number, height: number) =>
    shape('rect', vertical ? y : x, vertical ? x : y, {
      id,
      width: vertical ? height : width,
      height: vertical ? width : height,
    });
  const a = make('a', 0, 200, 100, 100),
    b = make('b', 900, 200, 100, 100);
  const w = { ...wire(a, b), autoRoute: true, id: 'w', text: 'Send' };
  const block = make('wall', 390, 195, 220, 110);
  const nodes = [a, b, block];
  return { a, b, w, block, nodes, make };
}
function route(w: Shape, nodes: Shape[], shown?: (s: Shape) => boolean) {
  const ids = new Map(nodes.map((s) => [s.id, s]));
  return diagramPaths([w], ids, shown).get(w.id)!;
}
function clear(w: Shape, nodes: Shape[], obstacles: Shape[]) {
  const p = route(w, nodes);
  assert.ok(p.detour?.length);
  const { samples } = traceWire(p, w.routing, p.bend, undefined, w.labelPercent, true, p.detour);
  assert.ok(samples?.length);
  for (const s of obstacles) {
    const bounds = rotatedBounds(s);
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1],
        b = samples[i];
      for (let k = 0; k <= 8; k++) {
        const x = a.x + ((b.x - a.x) * k) / 8,
          y = a.y + ((b.y - a.y) * k) / 8;
        assert.ok(
          x < bounds.x || x > bounds.x + bounds.width || y < bounds.y || y > bounds.y + bounds.height,
          JSON.stringify({ s: s.id, x, y, d: p.d }),
        );
      }
    }
  }
  return p;
}
test('automatic paths clear rotated obstacles, enter on-axis, and agree when reversed, translated and exported', () => {
  for (const vertical of [false, true])
    for (const routing of ['curve', 'elbow'] as const) {
      const { a, b, w, block, nodes } = demo(vertical);
      w.routing = routing;
      block.angle = 0.37;
      w.labelPercent = 25;
      const p = clear(w, nodes, [block]);
      assert.equal(wireLabelPercent(w, p, { x: p.mx, y: p.my }), 25);
      assert.equal(p.d.includes(' C '), routing === 'curve');
      assert.ok(p.d.startsWith('M ' + p.x + ' ' + p.y + (vertical ? ' V ' : ' H ')));
      assert.ok(p.d.endsWith(vertical ? ' V ' + p.ty : ' H ' + p.tx));
      const back = route({ ...w, from: b.id, to: a.id, labelPercent: 75 }, [...nodes].reverse());
      assert.deepEqual(back.detour, p.detour!.slice().reverse());
      assert.ok(Math.hypot(back.mx - p.mx, back.my - p.my) < 0.0001);
      const shifted = route(
        w,
        nodes.map((s) => ({ ...s, x: s.x - 20, y: s.y + 31 })),
      );
      assert.ok(Math.hypot(shifted.mx - p.mx + 20, shifted.my - p.my - 31) < 0.0001);
      const { svg } = vector([...nodes, w]);
      assert.ok(svg.includes('d="' + p.d + '"') && svg.includes('x="' + p.mx + '" y="' + p.my + '"'));
    }
});
test('inactive routes, old files, straight wires, hidden items, backgrounds and other pages keep direct paths', () => {
  const { a, b, block, w, nodes, make } = demo();
  const direct = route(w, [a, b]);
  for (const extra of [
    { ...block, hidden: true },
    { ...block, opacity: 0 },
    { ...block, page: 'second' },
    make('background', -20, -20, 1050, 620),
    make('tiny', 300, 250, 1, 1),
  ]) {
    assert.equal(route(w, [a, b, extra]).d, direct.d);
  }
  assert.equal(route(w, nodes, (s) => s !== block).d, direct.d);
  assert.equal(route({ ...w, autoRoute: undefined }, nodes).d, direct.d);
  assert.match(route({ ...w, routing: 'straight' }, nodes).d, / L /);
  assert.equal(route({ ...w, autoRoute: false, waypoints: [[0, -90]] }, nodes).points.length, 1);
  block.y += 180;
  assert.equal(route(w, nodes).d, direct.d);
});
test('several walls force alternating lanes, a tight opening remains routable and a full frame wall reports blocked', () => {
  for (const vertical of [false, true]) {
    const { a, b, w, make } = demo(vertical);
    const frame = shape('frame', 0, 0, {
      id: 'floor',
      width: vertical ? 500 : 1000,
      height: vertical ? 1000 : 500,
    });
    a.parent = b.parent = frame.id;
    const left = make('low', 239, 163, 110, 337),
      right = make('high', 580, 0, 110, 336);
    left.parent = right.parent = frame.id;
    const nodes = [frame, a, b, left, right];
    const p = clear(w, nodes, [left, right]);
    assert.ok(p.detour!.length >= 6);
    const outside = make('overlay', 447, 0, 38, 500);
    assert.equal(route(w, [...nodes, outside]).d, p.d);
    outside.parent = frame.id;
    const fallback = route(w, [...nodes, outside]);
    assert.equal(fallback.detour, null);
    assert.equal(fallback.d, route({ ...w, autoRoute: false }, nodes).d);
    const narrow = make('near', 125, 150, 60, 220);
    narrow.parent = frame.id;
    clear(w, [a, b, frame, narrow], [narrow]);
  }
});
test('automatic routing is computed from projected frame contents and does not leak obstacle coordinates to stored wires', () => {
  const { a, b, w, block } = demo();
  const frame = shape('frame', 48, 83, { id: 'page', width: 1020, height: 500 });
  a.parent = b.parent = block.parent = frame.id;
  const data = { version: 1 as const, title: 'Auto', shapes: [frame, a, b, block, w] };
  const board = new Board(data);
  const scene = projectScene(data.shapes);
  const path = route(w, scene);
  assert.ok(path.detour?.length);
  const visible = frameScene(scene, frame);
  assert.equal(route(w, visible).d, path.d);
  const exported = projectScene(presentationDocument(data).data.shapes);
  const edge = exported.find((s) => s.kind === 'wire')!;
  assert.equal(route(edge, exported).d, path.d);
  const saved = board.graph();
  const record = saved.entities.find((e) => e.type === 'wire')!;
  assert.equal(record.properties.autoRoute, true);
  for (const k of ['detour', 'waypoints', 'grips', 'samples']) assert.equal(record.properties[k], undefined);
  const peer = new Board(board.snapshot());
  board.update(block.id, { y: 5 });
  peer.update(w.id, { labelPercent: 42 });
  board.merge(peer.snapshot());
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  const reopened = fromGraph(peer.graph()).shapes;
  const current = reopened.find((s) => s.kind === 'wire')!;
  assert.equal(current.labelPercent, 42);
  assert.equal(route(current, projectScene(reopened)).detour, undefined);
  board.undo();
  assert.equal(route(current, projectScene(board.get().shapes)).d, path.d);
  board.destroy();
  peer.destroy();
});
test('automatic mode is opt-in in the SDK, retains manual controls and rejects invalid wire properties', () => {
  const { a, b, block } = demo();
  const board = new Board({ version: 1, title: 'Routes', shapes: [a, b, block] });
  const result = connectShapes(board, a.id, b.id, { autoRoute: true, routing: 'elbow' });
  assert.ok(result.ok && result.edge.autoRoute);
  const w = result.edge;
  const nodes = [a, b, block];
  board.update(w.id, { waypoints: [[0, 146]], bend: -60 });
  const current = () => board.query({ kind: 'wire' })[0];
  assert.ok(route(current(), nodes).detour);
  board.update(w.id, { autoRoute: undefined });
  assert.deepEqual(route(current(), nodes).points, [{ x: 500, y: 396 }]);
  assert.equal(current().bend, -60);
  assert.throws(() => board.update(w.id, { autoRoute: 'yes' as never }));
  assert.throws(() => board.update(a.id, { autoRoute: true }));
  board.destroy();
});
test('obstacle lookup stays local and bounds work in dense corridors', () => {
  const { a, b, w, block, make } = demo();
  const far = Array.from({ length: 5000 }, (_, i) => make('far' + i, i * 50, -2500, 40, 40));
  const blocks = obstacleIndex([...far, block]);
  assert.equal(blocks({ left: 0, right: 1000, top: 0, bottom: 400 }).length, 1);
  assert.equal(route(w, [a, b, block, ...far]).d, route(w, [a, b, block]).d);
  const dense = Array.from({ length: 85 }, (_, i) => make('wall' + i, 120 + i * 8, 170, 5, 110));
  assert.equal(route(w, [a, b, ...dense]).detour, null);
});

test('aligned return paths share a single clear span across a row or column at every stroke weight', () => {
  for (const vertical of [true, false]) {
    const { a, b, w, make } = demo(vertical);
    const middle = make('center', 400, 200, 100, 100);
    const nodes = [a, middle, b];
    const side = vertical ? 'right' : 'bottom';
    for (const routing of ['curve', 'elbow'] as const)
      for (const weight of [1, 2, 4, 8]) {
        const link: Shape = { ...w, fromPort: side, toPort: side, routing, weight };
        const p = clear(link, nodes, [middle]);
        assert.equal(p.detour!.length, 2, p.d);
        const axis = vertical ? 'x' : 'y';
        assert.deepEqual(
          p.detour!.map((pt) => pt[axis]),
          [320 + weight / 2, 320 + weight / 2],
        );
        const back = route({ ...link, from: b.id, to: a.id }, nodes);
        assert.deepEqual(back.detour, p.detour!.slice().reverse());
        assert.ok(vector([...nodes, link]).svg.includes('d="' + p.d + '"'));
        const taller = make('taller', 400, 200, 100, 200);
        clear(link, [a, taller, b], [taller]);
      }
  }
});
