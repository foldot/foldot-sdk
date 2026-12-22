import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, fromGraph, toGraph, type Shape } from '../src/model';
import { frameLayout } from '../src/frame-layout';
import { projectScene } from '../src/projection';

test('fill shares remaining width after insets, gaps and fixed children while hidden children take no space', () => {
  const row = shape('frame', 10, 100, {
    layout: 'horizontal',
    width: 500,
    height: 120,
    gap: 10,
    insets: { top: 3, left: 20, right: 30, bottom: 7 },
    crossAlign: 'center',
  });
  const item = shape('rect', 0, 0, { z: 2, width: 100, height: 60 });
  const first = shape('rect', 0, 0, { z: 1, sizingX: 'fill', sizingY: 'fill' });
  const second = shape('rect', 0, 0, { z: 3, sizingX: 'fill', width: 90, height: 50 });
  const result = frameLayout(row, [first, item, { ...item, hidden: true, id: 'skip' }, second]);
  const a = result.placed.get(first.id)!,
    b = result.placed.get(second.id)!;
  assert.deepEqual([a.x, a.y, a.width, a.height], [30, 103, 165, 110]);
  assert.deepEqual([b.x, b.y, b.width, b.height], [315, 133, 165, 50]);
  assert.equal(result.placed.size, 3);
  assert.equal(first.width, 188);
  const tight = frameLayout({ ...row, width: 30 }, [first, item, second]);
  assert.equal(tight.placed.get(first.id)?.width, 1);
});
test('nested hugging frames follow dynamic contents through a graph round trip, undo and sync', () => {
  const root = shape('frame', 20, 30, { layout: 'vertical', sizingX: 'hug', sizingY: 'hug', padding: 8 });
  const child = shape('frame', 0, 0, {
    parent: root.id,
    layout: 'horizontal',
    sizingX: 'hug',
    sizingY: 'hug',
    gap: 12,
    padding: 10,
  });
  const first = shape('rect', 0, 0, { parent: child.id, width: 100, height: 90 });
  const second = shape('rect', 0, 0, { parent: child.id, width: 55, height: 25 });
  const data = { title: 'Sizing', version: 1 as const, shapes: [root, child, first, second] };
  const b = new Board(fromGraph(toGraph(data)));
  const peer = new Board(b.snapshot());
  const dimensions = (board: Board) => {
    const r = projectScene(board.get().shapes).find((s) => s.id === root.id)!;
    return [r.width, r.height];
  };
  assert.deepEqual(dimensions(b), [203, 126]);
  b.update(second.id, { width: 75, height: 150 });
  peer.merge(b.snapshot());
  assert.deepEqual(dimensions(peer), [223, 186]);
  assert.deepEqual(b.graph(), peer.graph());
  b.undo();
  assert.deepEqual(dimensions(b), [203, 126]);
  b.update(first.id, { hidden: true });
  assert.deepEqual(dimensions(b), [91, 61]);
});
test('a nested grid reflows after filling its parent and contributes measured height to the outer frame', () => {
  const frame = shape('frame', 0, 0, { width: 220, padding: 10, layout: 'vertical', sizingY: 'hug' });
  const grid = shape('frame', 10, 10, {
    parent: frame.id,
    width: 90,
    padding: 0,
    gap: 8,
    rowGap: 20,
    layout: 'grid',
    sizingX: 'fill',
    sizingY: 'hug',
  });
  const cells = Array.from({ length: 4 }, (_, i) =>
    shape('rect', 0, 0, { parent: grid.id, width: 90, height: 45, z: i }),
  );
  const scene = projectScene([frame, grid, ...cells]);
  assert.deepEqual([scene[0].height, scene[1].width, scene[1].height], [130, 200, 110]);
  assert.deepEqual([scene[4].x, scene[4].y], [10, 75]);
  const wide = projectScene([{ ...frame, width: 500 }, grid, ...cells]);
  assert.deepEqual([wide[0].height, wide[1].height], [65, 45]);
});
test('hug and fill cycles use intrinsic child size and ignore layout when switched to free placement', () => {
  const frame = shape('frame', 10, 10, { layout: 'horizontal', sizingX: 'hug', sizingY: 'hug', padding: 0 });
  const item = shape('rect', 33, 44, {
    parent: frame.id,
    width: 65,
    height: 39,
    sizingX: 'fill',
    sizingY: 'fill',
  });
  const [p, c] = projectScene([frame, item]);
  assert.deepEqual([p.width, p.height, c.width, c.height], [65, 39, 65, 39]);
  const free = projectScene([{ ...frame, layout: 'free' }, item]);
  assert.deepEqual([free[0].width, free[1].x, free[1].y], [frame.width, 43, 54]);
  const b = new Board({ version: 1, title: 'Example', shapes: [frame, item] });
  for (const patch of [
    { rowGap: -1 },
    { sizingX: 'wide' },
    { insets: { top: 2, left: 2, right: 1 } },
    { insets: { top: 2, left: 3, right: 4, bottom: NaN } },
  ]) {
    assert.throws(() => b.update(frame.id, patch as Partial<Shape>));
  }
  assert.throws(() => b.update(item.id, { sizingX: 'hug' }));
});
