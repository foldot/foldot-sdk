import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Board, shape, wire, reviewDocument, toGraph, maxFrameGrids, type LayoutGrid } from '../src/model';
import { measureLayoutGrid, planLayoutGrids, gridStops, squareStep } from '../src/layout-grids';
import { projectScene, vector, copyShapes } from '../src/scene';
import { alignMove } from '../src/interaction';
import { presentationDocument } from '../src/presentation';
import { duplicatePage } from '../src/pages';
const columns = {
  kind: 'columns',
  alignment: 'stretch',
  count: 4,
  margin: 24,
  gutter: 16,
  color: '#2865DF',
  opacity: 0.12,
} as const;
const rows = { ...columns, kind: 'rows' } as const;
const square = { kind: 'square', size: 8 } as const;
function studio() {
  const cover = shape('frame', -235, 150, { id: 'cover', width: 624, height: 448, z: 1, text: 'Cover' });
  const compact = shape('frame', 600, 150, { id: 'compact', width: 336, height: 448, z: 2, text: 'Mobile' });
  const tag = shape('rect', 48, 78, {
    id: 'tag',
    text: 'Coast',
    z: 3,
    parent: 'cover',
    width: 64,
    height: 64,
  });
  const next = shape('button', 210, 80, { id: 'next', parent: 'cover', to: 'compact', text: 'Route', z: 4 });
  return new Board({
    version: 1,
    title: 'Trail',
    shapes: [cover, compact, tag, next, { ...wire(tag, next), id: 'link', z: 5 }],
  });
}
const item = (b: Board, id = 'cover') => b.get().shapes.find((s) => s.id === id)!;
function commit(b: Board, ids: string[], grids: readonly LayoutGrid[]) {
  const p = planLayoutGrids(b, ids, grids);
  assert.ok(p.ok, p.ok ? '' : p.reason);
  assert.ok(p.apply().ok);
  return p;
}
test('layout grids stack multiple layers on two frames, keep all original coordinates and leave artwork and playback unchanged', () => {
  const b = studio();
  const before = b.graph(),
    svg = vector(projectScene(b.query())).svg,
    player = presentationDocument(b.get());
  const plan = planLayoutGrids(b, ['cover', 'compact'], [columns, rows, square]);
  assert.ok(plan.ok);
  assert.equal(plan.changed, 2);
  assert.deepEqual(b.graph(), before);
  assert.ok(plan.apply().ok);
  assert.equal(plan.apply().ok, false);
  const after = b.graph();
  assert.deepEqual(new Board(b.snapshot()).graph(), after);
  assert.deepEqual(new Board(after).graph(), after);
  const without = structuredClone(after);
  for (const e of without.entities.filter((e) => e.type === 'frame')) {
    assert.deepEqual(e.properties.layoutGrids, [columns, rows, square]);
    delete e.properties.layoutGrids;
  }
  assert.deepEqual(without, before);
  assert.deepEqual(vector(projectScene(b.query())).svg, svg);
  assert.deepEqual(presentationDocument(b.get()), player);
  assert.doesNotMatch(JSON.stringify(toGraph(reviewDocument(b.get()))), /layoutGrids|2865DF/);
  assert.equal(commit(b, ['cover', 'compact'], [columns, rows, square]).changed, 0);
  b.undo();
  assert.deepEqual(b.graph(), before);
  b.redo();
  assert.deepEqual(b.graph(), after);
  commit(b, ['cover'], []);
  assert.equal(item(b).layoutGrids, undefined);
  assert.deepEqual(item(b, 'compact').layoutGrids, [columns, rows, square]);
  b.undo();
  assert.deepEqual(b.graph(), after);
});
test('layout grids recalculate stretch, fixed and centered tracks from the latest projected frame size', () => {
  const b = studio(),
    measure = (g: LayoutGrid, id = 'cover') => {
      const grid = measureLayoutGrid(item(b, id), g);
      assert.ok(grid.kind !== 'square');
      return grid;
    };
  assert.equal(measure(columns).size, 132);
  assert.equal(measure(columns, 'compact').size, 60);
  assert.equal(measure(rows).size, 88);
  const fixed = { ...columns, alignment: 'end', size: 50 } as const;
  assert.equal(measure(fixed).start, 352);
  assert.equal(measure({ ...fixed, alignment: 'center' }).start, 188);
  assert.equal(measure({ ...fixed, alignment: 'start' }).start, 24);
  assert.equal(measure({ ...fixed, kind: 'rows' }).start, 176);
  commit(b, ['cover'], [columns, fixed]);
  b.update('cover', { width: 800.5 });
  assert.equal(measure(item(b).layoutGrids![0]).size, 176.125);
  assert.equal(measure(fixed).start, 528.5);
  assert.equal(measure(fixed).size, 50);
  b.update('cover', { width: 72 });
  assert.ok(measure(columns).clipped);
  assert.ok(measure(fixed).clipped);
  const only = commit(b, ['cover'], [fixed]);
  assert.equal(only.clipped, 1);
  assert.ok(
    gridStops(item(b), 'x', [10], 1).every((x) => x.position >= item(b).x && x.position <= item(b).x + 72),
  );
});
test('layout grids snap to visible track edges and nearest square lines in world coordinates at different zooms', () => {
  const b = studio();
  commit(b, ['cover'], [columns, rows]);
  const frame = item(b),
    child = projectScene(b.query()).find((s) => s.id === 'tag')!;
  const guideXs = gridStops(frame, 'x', [], 1).map((g) => g.position);
  assert.deepEqual(
    guideXs,
    [24, 156, 172, 304, 320, 452, 468, 600].map((x) => x - 235),
  );
  for (const z of [1, 2, 10]) {
    const result = alignMove([child], [], { x: -24 + 4 / z, y: -54 + 4 / z }, z, false, false, [], frame);
    assert.equal(result.d.x, -24);
    assert.equal(result.d.y, -54);
    assert.deepEqual(result.guides, { x: frame.x + 24, y: frame.y + 24 });
  }
  commit(b, ['cover'], [square, { ...columns, hidden: true }, { ...rows, opacity: 0 }]);
  assert.equal(squareStep(8, 0.25), 32);
  assert.deepEqual(gridStops(item(b), 'x', [-220, -600], 1), [{ axis: 'x', position: -219 }]);
  assert.deepEqual(gridStops(item(b), 'y', [170], 0.25), [{ axis: 'y', position: 182 }]);
  assert.equal(gridStops({ ...item(b), angle: 0.1 }, 'x', [20], 1).length, 0);
});
test('layout grids validate imports and reject a mixed, stale, hidden or overflowing batch without partial edits', () => {
  const b = studio(),
    before = b.graph();
  for (const list of [[], ['tag'], ['cover', 'tag'], ['cover', 'missing'], ['cover', 'cover']])
    assert.equal(planLayoutGrids(b, list, [columns]).ok, false);
  for (const g of [
    { ...columns, count: 0 },
    { ...columns, gutter: -1 },
    { ...columns, count: 1.5 },
    { ...columns, margin: Infinity },
    { ...columns, alignment: 'unknown' },
    { ...columns, size: 47 },
    { ...rows, color: 'red' },
    { ...rows, opacity: 1.2 },
    { ...square, size: 0 },
    { ...square, hidden: 'true' },
    { ...square, extra: 'bad' },
  ]) {
    assert.ok(!planLayoutGrids(b, ['cover'], [g] as LayoutGrid[]).ok);
    const file = structuredClone(before);
    file.entities.find((e) => e.type === 'frame')!.properties.layoutGrids = [g];
    assert.throws(() => new Board(file));
  }
  const nonFrame = structuredClone(before);
  nonFrame.entities.find((e) => e.type === 'rect')!.properties.layoutGrids = [square];
  assert.throws(() => new Board(nonFrame));
  assert.ok(!planLayoutGrids(b, ['cover'], Array(maxFrameGrids + 1).fill(square)).ok);
  assert.ok(!planLayoutGrids(b, ['cover', 'compact'], [{ ...columns, margin: 150 }]).ok);
  assert.deepEqual(b.graph(), before);
  const stale = planLayoutGrids(b, ['cover', 'compact'], [columns]);
  assert.ok(stale.ok);
  b.update('compact', { hidden: true });
  assert.equal(stale.apply().ok, false);
  assert.equal(planLayoutGrids(b, ['cover', 'compact'], [rows]).ok, false);
  assert.equal(item(b).layoutGrids, undefined);
  b.update('compact', { hidden: false, locked: true });
  assert.equal(planLayoutGrids(b, ['cover', 'compact'], [rows]).ok, false);
});
test('layout grids stay local to a nested frame on its own page and follow duplication and parent locking', () => {
  const b = studio();
  b.edit([shape('frame', 17, 53, { id: 'inside', width: 360, height: 240, parent: 'cover' })]);
  const custom = { ...columns };
  const p = planLayoutGrids(b, ['inside'], [custom]);
  assert.ok(p.ok);
  custom.count = 2;
  assert.ok(p.apply().ok);
  const nested = projectScene(b.query()).find((s) => s.id === 'inside')!;
  assert.equal(gridStops(nested, 'x', [], 1)[0].position, -235 + 17 + 24);
  assert.deepEqual(nested.layoutGrids, [columns]);
  assert.equal(item(b).layoutGrids, undefined);
  const copy = duplicatePage(b, 'first');
  const other = b.query({ page: copy.id }).find((s) => s.parent && s.kind === 'frame')!;
  assert.deepEqual(other.layoutGrids, [columns]);
  commit(b, [other.id], [rows]);
  assert.deepEqual(item(b, 'inside').layoutGrids, [columns]);
  b.update('cover', { locked: true });
  assert.ok(!planLayoutGrids(b, ['inside'], [square]).ok);
  assert.deepEqual(copyShapes([item(b, 'inside')], 10, 10)[0].layoutGrids, [columns]);
});
test('layout grids merge other-frame edits and a concurrent local resize without losing either on undo', () => {
  const a = studio(),
    b = new Board(a.snapshot());
  commit(a, ['cover'], [columns, rows]);
  commit(b, ['compact'], [square]);
  b.update('cover', { width: 880 });
  a.merge(b.snapshot());
  b.merge(a.snapshot());
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(item(b).width, 880);
  assert.deepEqual(item(a, 'compact').layoutGrids, [square]);
  a.undo();
  b.merge(a.snapshot());
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(item(b).layoutGrids, undefined);
  assert.equal(item(b).width, 880);
  assert.deepEqual(item(b, 'compact').layoutGrids, [square]);
});

test('layout grids follow margins even when a title center falls on the neighboring column edge', () => {
  const b = studio();
  commit(b, ['cover'], [columns]);
  const frame = item(b);
  const title = shape('text', frame.x + 48, frame.y + 132, { width: 260, height: 124, parent: frame.id });
  const delta = { x: -22, y: 0 };
  const aligned = alignMove([title], [], delta, 1, false, false, [], frame);
  assert.equal(aligned.d.x, -24);
  assert.equal(aligned.guides.x, frame.x + 24);
  const guide = { axis: 'x' as const, position: frame.x + 156, id: 'manual' };
  const manual = alignMove([title], [], delta, 1, false, false, [guide], frame);
  assert.equal(manual.d.x, -22);
  assert.equal(manual.guides.x, guide.position);
});
