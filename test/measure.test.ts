import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measureGaps } from '../src/measure';
test('measure horizontal, vertical and diagonal gaps and inside margins', () => {
  const a = { x: 10, y: 20, width: 100, height: 50 };
  const gaps = (b: typeof a) => measureGaps(a, b).map((l) => l.dx + l.dy);
  assert.deepEqual(gaps({ ...a, x: 152.5 }), [42.5]);
  assert.deepEqual(gaps({ ...a, y: -51 }), [21]);
  assert.deepEqual(gaps({ ...a, x: 125, y: 103 }), [15, 33]);
  assert.deepEqual(gaps({ x: 0, y: 0, width: 150, height: 100 }), [10, 40, 20, 30]);
  assert.deepEqual(gaps(a), []);
});
import { alignMove } from '../src/interaction';
import { shape } from '../src/model';
test('spacing guides use nearest siblings and yield to grid and closer edges', () => {
  const item = shape('note', 100, 0);
  const peers = [shape('note', 0, 0), shape('note', 600, 0), shape('note', 990, 0)];
  const move = (extra: typeof peers = [], grid = false) =>
    alignMove([item], [...peers, ...extra], { x: 203, y: 0 }, 1, grid, true);
  assert.equal(move().d.x, 200);
  assert.deepEqual(
    move().guides.gaps?.map((l) => l.dx),
    [108, 108],
  );
  assert.equal(move([shape('note', 304, 800)]).d.x, 204);
  assert.equal(move([], true).guides.gaps, undefined);
  assert.equal(alignMove([item], peers, { x: 203, y: 0 }, 2, false, true).d.x, 203);
  assert.equal(
    alignMove(
      [item],
      peers.map((s) => ({ ...s, parent: 'other' })),
      { x: 203, y: 0 },
      1,
      false,
      true,
    ).d.x,
    203,
  );
});
test('vertical spacing stays independent of edge snaps and mixed-parent selections', () => {
  const top = shape('note', 50, 20, { height: 80, parent: 'frame' });
  const bottom = shape('note', 50, 500, { height: 60, parent: 'frame' });
  const middle = shape('note', 50, 200, { height: 100, parent: 'frame' });
  const result = alignMove([middle], [top, bottom], { x: 2, y: 52 }, 1, false, true);
  assert.deepEqual(result.d, { x: 0, y: 50 });
  assert.deepEqual(result.guides.gaps, [
    { x: 146, y: 100, dx: 0, dy: 150 },
    { x: 146, y: 350, dx: 0, dy: 150 },
  ]);
  assert.equal(
    alignMove(
      [middle, { ...middle, id: 'other', parent: undefined }],
      [top, bottom],
      { x: 2, y: 52 },
      1,
      false,
      true,
    ).guides.gaps,
    undefined,
  );
});
