import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareGraphs } from '../src/compare';
import { shape, toGraph } from '../src/model';
test('graph comparisons track links and entities without depending on JSON order', () => {
  const a = shape('button', 0, 0, { id: 'a', to: 'b' }),
    b = shape('rect', 0, 0, { id: 'b' });
  const first = toGraph({ version: 1, title: 'A', shapes: [a, b] });
  const same = JSON.parse(JSON.stringify(first));
  same.entities.reverse();
  same.relations.reverse();
  assert.deepEqual(compareGraphs(first, same), { added: [], removed: [], changed: [] });
  const next = toGraph({
    version: 1,
    title: 'B',
    shapes: [
      { ...b, id: 'c' },
      { ...a, to: 'c' },
    ],
  });
  assert.deepEqual(compareGraphs(first, next), {
    added: ['shape:c'],
    removed: ['shape:b'],
    changed: ['board', 'shape:a'],
  });
});
