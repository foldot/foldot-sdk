import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shape } from '../src/model';
import { frameScene, vector } from '../src/scene';
test('slide contains only visible internal diagram edges, including nested endpoints', () => {
  const f = shape('frame', 100, 100);
  const nested = shape('frame', 100, 100, { parent: f.id });
  const a = shape('note', 100, 100, { parent: nested.id }),
    b = shape('note', 300, 100, { parent: f.id });
  const outside = shape('note', 900, 100);
  const edge = shape('wire', 0, 0, { from: a.id, to: b.id, text: 'Internal' });
  const cross = shape('wire', 0, 0, { from: a.id, to: outside.id, text: 'External' });
  const scene = [f, nested, a, b, outside, edge, cross];
  const slide = frameScene(scene, f);
  assert.deepEqual(slide, [f, nested, a, b, edge]);
  assert.match(vector(slide, f).svg, />Internal</);
  assert.deepEqual(
    frameScene(
      scene.map((s) => (s === nested ? { ...s, hidden: true } : s)),
      f,
    ),
    [f, b],
  );
});
