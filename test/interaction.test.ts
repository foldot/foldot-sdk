import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectionSurface, workspaceTone } from '../src/theme';
import { box } from '../src/visual';
import { Board, shape, validate, firstSheet } from '../src/model';
import { copyShapes, vector, projectScene } from '../src/scene';
import { resizeFrom, alignMove, makeGroup, transitiveIds, layerOrder } from '../src/interaction';
import { framePresets, paperGridSize, paperOrigin, canvasToolbarPosition, noteColors } from '../src/paper';

test('paper sizes and placement use centered world coordinates', () => {
  assert.deepEqual(framePresets['16:9'], [896, 504]);
  assert.equal(noteColors.length, 24);
  const note = shape('note', 0, 0);
  assert.deepEqual([note.width, note.height, note.size, note.fill], [192, 192, 24, '#fff1a8']);
  assert.deepEqual(paperOrigin(390, 350, note, { gridModeEnabled: false, gridSize: 20 }), { x: 294, y: 254 });
  assert.deepEqual(paperOrigin(390, 350, note, { gridModeEnabled: true, gridSize: 20 }), { x: 300, y: 260 });
});
test('grid stays legible at all zoom levels', () => {
  for (const z of [0.1, 0.2, 0.4, 0.7, 1, 1.15, 2, 4, 12, 30]) {
    const n = paperGridSize(20, z);
    assert.ok(n >= 16 && n < 64);
  }
});
test('grid and object snapping use different thresholds', () => {
  const s = shape('note', 0, 0),
    b = shape('note', 211, 316);
  assert.equal(alignMove([s], [b], { x: 17, y: 0 }, 1, false, true).d.x, 19);
  assert.equal(alignMove([s], [b], { x: 17, y: 0 }, 4, false, true).d.x, 17);
  assert.equal(alignMove([s], [b], { x: 17, y: 0 }, 1, true, false).d.x, 20);
});
for (const dir of ['ne', 'nw', 'se', 'sw'] as const)
  test('resize pinned corner ' + dir, () => {
    const s = shape('rect', 12, 48, { angle: Math.PI / 3 });
    function fixed(t: typeof s) {
      const x = (t.width / 2) * (dir.endsWith('e') ? -1 : 1),
        y = (t.height / 2) * (dir.startsWith('s') ? -1 : 1);
      return [
        t.x + t.width / 2 + x * Math.cos(t.angle) - y * Math.sin(t.angle),
        t.y + t.height / 2 + x * Math.sin(t.angle) + y * Math.cos(t.angle),
      ];
    }
    for (const constrain of [false, true]) {
      const next = resizeFrom(s, dir, { x: -35, y: 62 }, constrain);
      assert.ok(fixed(next).every((n, i) => Math.abs(n - fixed(s)[i]) < 0.001));
      if (constrain) assert.ok(Math.abs(next.width / next.height - s.width / s.height) < 0.001);
    }
  });
test('layer operations preserve relative order inside a group', () => {
  const items = ['a', 'b', 'c', 'd'].map((id, z) => shape('rect', 10, 20, { id, z }));
  const result = layerOrder(items, new Set(['b', 'c']), true, true);
  assert.deepEqual(
    result.map((s) => s.id),
    ['d', 'b', 'c'],
  );
  const group = makeGroup(items.slice(1, 3));
  assert.deepEqual(transitiveIds([...items.slice(0, 1), ...group], ['b']), ['b', 'c']);
  const copies = copyShapes(group, 28, 28);
  assert.equal(copies[0].group, copies[1].group);
  assert.notEqual(copies[0].group, group[0].group);
});
test('toolbar avoids the tool rail and handles', () => {
  const pos = canvasToolbarPosition(
    { x: 0, y: 230, width: 110, height: 160, angle: 0 },
    { width: 1360, height: 840, zoom: { value: 1 }, scrollX: 0, scrollY: 0 },
    { width: 400, height: 48 },
    [{ left: 16, top: 60, width: 42, height: 640 }],
  );
  assert.ok(pos && pos.left >= 66 && (pos.top + 48 <= 190 || pos.left >= 150));
});
test('new object and page properties persist across storage, merge and undo', () => {
  const a = new Board(),
    b = new Board(a.snapshot());
  const pages = [firstSheet, { id: 'two', name: 'Two' }];
  const s = shape('note', 0, 0, {
    text: '草稿',
    page: 'two',
    font: 'Georgia',
    bold: true,
    group: 'ideas',
    locked: true,
  });
  a.edit([s], [], undefined, pages);
  b.merge(a.snapshot());
  assert.deepEqual(b.get(), a.get());
  assert.deepEqual(new Board(a.get()).get(), a.get());
  a.undo();
  assert.equal(a.get().pages, undefined);
  assert.equal(a.get().shapes.length, 0);
  a.redo();
  assert.deepEqual(a.get(), b.get());
});
test('shape styles, paths and labels are preserved in SVG', () => {
  const s = [
    shape('rect', 0, 0, { outline: true, text: 'A & B', bold: true }),
    shape('arrow', 25, 20, { reverse: true }),
    shape('diamond', 40, 60),
  ];
  const { svg } = vector(projectScene(s));
  assert.match(svg, /A &amp; B/);
  assert.match(svg, /polygon points=/);
  assert.match(svg, /fill="none"[^>]*stroke="#252432"/);
  assert.match(svg, /font-weight="700"/);
  assert.match(svg, /M 168 0 L 0 1/);
});
test('invalid input cannot introduce arbitrary SVG attributes', () => {
  const data = { version: 1 as const, title: 't', shapes: [shape('note', 0, 0)] };
  for (const change of [{ align: 'other' }, { weight: -1 }, { font: '"bad' }, { locked: 1 }])
    assert.throws(() => validate({ ...data, shapes: [{ ...data.shapes[0], ...change } as any] }));
  assert.throws(() => validate({ ...data, pages: [firstSheet, firstSheet] }));
});
test('concurrent additions on separate replicas retain both pages and their notes', () => {
  const a = new Board(),
    b = new Board(a.snapshot());
  for (const [doc, id] of [
    [a, 'a'],
    [b, 'b'],
  ] as const) {
    doc.edit([shape('note', 0, 0, { page: id, text: id })], [], undefined, [firstSheet, { id, name: id }]);
  }
  const left = a.snapshot(),
    right = b.snapshot();
  a.merge(right);
  b.merge(left);
  assert.deepEqual(a.get(), b.get());
  assert.deepEqual(
    a.get().pages?.map((p) => p.id),
    ['first', 'a', 'b'],
  );
  assert.equal(a.get().shapes.length, 2);
});
test('paper preferences persist, merge, undo and validate', () => {
  const a = new Board(),
    b = new Board(a.snapshot());
  a.setPaper({ grid: 'dots' });
  b.setPaper({ paper: '#eeeedd' });
  a.merge(b.snapshot());
  assert.equal(a.get().grid, 'dots');
  assert.equal(a.get().paper, '#eeeedd');
  a.undo();
  assert.equal(a.get().grid, undefined);
  assert.equal(a.get().paper, '#eeeedd');
  assert.deepEqual(new Board(a.snapshot()).get(), a.get());
  assert.throws(() => a.setPaper({ paper: 'transparent' }));
});
import { wrapLines } from '../src/text-layout';
test('picture text preserves graphemes, hard breaks and clipping', () => {
  assert.deepEqual(wrapLines('一二三四', 20, 10, 'sans-serif', 500, 0, 4), ['一二', '三四']);
  assert.deepEqual(wrapLines('A\n\nB', 50, 10, 'sans-serif', 500, 0, 2), ['A', '']);
  assert.deepEqual(wrapLines('👩‍💻A', 11, 10, 'sans-serif', 500, 0, 3), ['👩‍💻', 'A']);
  const scene = [
    shape('note', 0, 0, { radius: 17, text: 'Long text wraps into rows', width: 74, height: 160 }),
    shape('rect', 1, 1, { text: 'hidden', hidden: true }),
  ];
  const { svg } = vector(scene);
  assert.ok(!svg.includes('hidden'));
  assert.match(svg, /rx="17"/);
  assert.ok(svg.split('<text ').length > 2);
});
test('frame viewport omits export padding and preserves visible geometry', () => {
  const frame = shape('frame', 42, 99, { width: 320, height: 494 });
  const { svg, w, h } = vector([frame], frame);
  assert.equal(w, 320);
  assert.equal(h, 494);
  assert.ok(svg.includes('viewBox="42 99 320 494"'));
});
import { transformSelection } from '../src/interaction';
test('group scale and rotation preserve pivot, stroke proportions and original data', () => {
  const a = shape('path', 0, 0, {
    points: [
      [0, 0],
      [10, 20],
    ],
    width: 10,
    height: 20,
    weight: 2,
  });
  const b = shape('note', 100, 0, { width: 20, height: 20 });
  const [x, y] = transformSelection([a, b], { x: 0, y: 0 }, 2, Math.PI / 2);
  assert.deepEqual(x.points, [
    [0, 0],
    [20, 40],
  ]);
  assert.equal(x.weight, 4);
  assert.ok(Math.abs(y.x + 40) < 1e-7);
  assert.ok(Math.abs(y.y - 200) < 1e-7);
  assert.equal(b.width, 20);
  assert.throws(() => transformSelection([a, { ...b, locked: true }], { x: 0, y: 0 }, 1, 1));
});
test('edge handles change one dimension and keep opposite edge anchored after rotation', () => {
  const s = shape('rect', 60, 50, { angle: Math.PI / 2, width: 100, height: 80 });
  const east = resizeFrom(s, 'e', { x: 300, y: 20 });
  assert.equal(Math.round(east.width), 120);
  assert.equal(east.height, 80);
  assert.equal(Math.round(east.x), 50);
  assert.equal(Math.round(east.y), 60);
  const north = resizeFrom(s, 'n', { x: 20, y: 40 });
  assert.equal(north.width, 100);
  assert.equal(Math.round(north.height), 100);
});
import { polygonPoints, nearPolygon } from '../src/geometry';
test('polygon geometry fits exact bounds and exports independent stroke properties', () => {
  for (const kind of ['triangle', 'star', 'polygon', 'chevron', 'diamond', 'callout'] as const) {
    const s = shape(kind, 0, 0, { width: 200, height: 170, stroke: '#654321', weight: 5, dash: 'dashed' });
    const points = polygonPoints(s);
    assert.equal(Math.max(...points.map((p) => p[0])), 200);
    assert.equal(Math.max(...points.map((p) => p[1])), 170);
    assert.ok(nearPolygon(s, points[0][0], points[0][1], 1));
    const { svg } = vector([s]);
    assert.ok(svg.includes('stroke="#654321"'));
    assert.ok(svg.includes('stroke-dasharray="20 15"'));
  }
  for (const sides of [1, 2.5, 33])
    assert.throws(() => validate({ version: 1, title: 'bad', shapes: [shape('star', 0, 0, { sides })] }));
});
import { alignSelection, gridSelection, selectionSpacing } from '../src/align';
import { rotatedBounds } from '../src/viewport';
test('align and distribute by rotated edges while preserving endpoints', () => {
  const a = shape('rect', 100, 5, { width: 60, height: 100, angle: Math.PI / 2 }),
    b = shape('rect', 220, 65, { width: 20, height: 20 }),
    c = shape('rect', 400, 30, { width: 40, height: 80 });
  const group = [a, b, c];
  const left = alignSelection(group, 'left');
  for (const item of left) assert.ok(Math.abs(rotatedBounds(item).x - 80) < 0.001);
  const edits = alignSelection(group, 'horizontal');
  assert.equal(edits.length, 1);
  assert.equal(edits[0].x, 280);
  assert.equal(edits[0].id, b.id);
  assert.deepEqual(alignSelection([a, { ...c, locked: true }], 'left'), []);
});
import { copyFragment, pasteFragment } from '../src/fragment';
import { wire } from '../src/model';
test('copy fragments keep internal references and detach missing parents at projected coordinates', () => {
  const f = shape('frame', 123, 340, { layout: 'vertical', padding: 24 });
  const target = shape('frame', 600, 300);
  const child = shape('button', 1, 2, { parent: f.id, to: target.id });
  const other = shape('note', 2, 8, { parent: f.id });
  const items = [f, target, child, other, wire(child, other)];
  const fragment = copyFragment(items, [child.id]);
  assert.equal(fragment.shapes.length, 1);
  assert.equal(fragment.shapes[0].parent, undefined);
  assert.equal(fragment.shapes[0].to, undefined);
  assert.equal(fragment.shapes[0].x, 147);
  assert.equal(fragment.shapes[0].y, 364);
  const copies = pasteFragment(copyFragment(items, [f.id, target.id]), { x: 0, y: 0 });
  assert.equal(copies.length, 5);
  assert.equal(copies[2].parent, copies[0].id);
  assert.equal(copies[2].to, copies[1].id);
  assert.equal(copies[4].from, copies[2].id);
  assert.equal(copies[4].to, copies[3].id);
  assert.doesNotThrow(() => new Board({ version: 1, title: 'fresh', shapes: copies }));
});
import { applyAppearance, gradientGeometry } from '../src/paint';
test('gradient endpoints, compatible style transfer and export retain valid references', () => {
  const a = shape('rect', 10, 20, {
    width: 100,
    height: 80,
    fill: '#000000',
    gradient: { type: 'linear', angle: 90, color: '#ffffff' },
  });
  const { x1, x2, y1, y2 } = gradientGeometry(a);
  assert.ok(
    Math.abs(x1) < 1e-6 && Math.abs(x2 - 100) < 1e-6 && Math.abs(y1 - 40) < 1e-6 && Math.abs(y2 - 40) < 1e-6,
  );
  const b = shape('ellipse', 50, 50, { text: 'Independent' });
  const c = applyAppearance(a, b);
  assert.equal(c.id, b.id);
  assert.equal(c.text, b.text);
  assert.deepEqual(c.gradient, a.gradient);
  assert.notEqual(c.gradient, a.gradient);
  const { svg } = vector([a, c]);
  assert.match(svg, /url\(#paint1\)/);
  assert.match(svg, /linearGradient id="paint1"/);
  assert.throws(() =>
    validate({
      title: 'bad',
      version: 1,
      shapes: [{ ...a, gradient: { type: 'linear', angle: -10, color: '#ab0000' } }],
    }),
  );
});
import { shortcutLabel } from '../src/controls';
test('action hints use platform conventions', () => {
  assert.equal(shortcutLabel('Ctrl Shift C', true), '⌘⇧C');
  assert.equal(shortcutLabel('Ctrl Shift C', false), 'Ctrl+Shift+C');
  assert.equal(shortcutLabel('Alt 1', true), '⌥1');
});

test('ellipse geometry ignores rectangle corner radii in playback, canvas and SVG', () => {
  for (const radius of [0, 5, undefined]) {
    const oval = shape('ellipse', 0, 0, { width: 180, height: 60, radius });
    assert.equal(box(oval).borderRadius, '50%');
    assert.match(vector([oval]).svg, /<ellipse cx="90" cy="30" rx="90" ry="30"/);
    assert.equal(box(shape('rect', 0, 0, { radius })).borderRadius, radius);
  }
});
test('exact spacing orders rotated siblings and keeps the first visual edge fixed', () => {
  const a = shape('rect', 100, 50, { width: 60, height: 100, angle: Math.PI / 2 });
  const b = shape('rect', 220, 90, { width: 20, height: 20 });
  const c = shape('rect', 400, 120, { width: 40, height: 80 });
  const x = selectionSpacing([c, a, b], 'horizontal')!;
  assert.equal(x.gap, undefined);
  const changes = x.edits(24.5);
  assert.deepEqual(
    changes.map((s) => [s.id, s.x, s.y]),
    [
      [b.id, 204.5, 90],
      [c.id, 249, 120],
    ],
  );
  assert.equal(selectionSpacing([a, ...changes], 'horizontal')?.gap, 24.5);
  assert.deepEqual(x.edits(-1), []);
  assert.deepEqual(x.edits(1e8), []);
  assert.equal(selectionSpacing([a, { ...b, locked: true }], 'vertical'), undefined);
  assert.equal(selectionSpacing([a, { ...b, page: 'two' }], 'vertical'), undefined);
  assert.equal(selectionSpacing([a, { ...b, parent: 'f' }], 'horizontal'), undefined);
  assert.equal(selectionSpacing([b, c], 'vertical')?.edits(0)[0].y, 110);
});

test('grid uses rotated extents, preserves bindings and keeps paint order', () => {
  const a = shape('rect', 100, 50, { width: 60, height: 100, angle: Math.PI / 2 });
  const b = shape('rect', 220, 90, { width: 20, height: 20, to: a.id });
  const c = shape('rect', 400, 120, { width: 40, height: 80 });
  const result = gridSelection([c, a, b], 2, 12);
  assert.deepEqual(
    result.map((s) => s.id),
    [c.id, b.id],
  );
  assert.equal(result[0].x, 80);
  assert.equal(result[0].y, 142);
  assert.equal(result[1].x, 192);
  assert.equal(result[1].to, a.id);
  assert.deepEqual(gridSelection([a, { ...b, locked: true }], 1, 20), []);
  assert.deepEqual(gridSelection([a, b], 2, -1), []);
});
test('match base styles without conflating gradients, tracking or unrelated components', async () => {
  const { matchesAttribute } = await import('../src/paint');
  const a = shape('text', 0, 0, { text: 'A', lineHeight: 1.7, letterSpacing: 0.04 });
  const b = shape('text', 100, 100, { text: 'B' });
  assert.equal(matchesAttribute(a, b, 'text style'), false);
  const c = applyAppearance(a, b);
  assert.equal(matchesAttribute(a, c, 'text style'), true);
  assert.equal(c.text, 'B');
  assert.equal(c.x, 100);
  assert.equal(matchesAttribute(a, b, 'component'), false);
  assert.equal(matchesAttribute(a, { ...b, instanceOf: a.id }, 'component'), true);
  const red = shape('rect', 0, 0, { fill: '#FF0000' });
  const circle = shape('ellipse', 0, 0, { fill: '#ff0000' });
  assert.ok(matchesAttribute(red, circle, 'fill'));
  assert.ok(
    !matchesAttribute(red, { ...circle, gradient: { type: 'linear', color: '#ffffff', angle: 0 } }, 'fill'),
  );
  assert.ok(!matchesAttribute(red, { ...circle, outline: true }, 'fill'));
});
test('cluster notes by color or first Unicode tag without changing identities or grouping', async () => {
  const { clusterNotes } = await import('../src/align');
  const a = shape('note', 0, 0, { text: '#UX #second', fill: '#ff0000', angle: 0.3 });
  const b = shape('note', 200, 0, { text: '第二 #体验', fill: '#00ff00' });
  const c = shape('note', 450, 0, { text: 'also #ux', fill: '#00FF00' });
  const d = shape('note', 50, 250, { text: 'none', fill: '#FF0000' });
  const items = [a, b, c, d];
  for (const mode of ['tag', 'color'] as const) {
    const edits = clusterNotes(items, mode);
    const next = items.map((s) => edits.find((v) => v.id === s.id) ?? s);
    assert.deepEqual(clusterNotes(next, mode), []);
    assert.deepEqual(
      next.map((s) => s.text),
      items.map((s) => s.text),
    );
    if (mode === 'tag') {
      assert.ok(next[2].y > next[0].y);
      assert.ok(next[3].x > next[1].x);
    } else assert.equal(next[1].x, next[2].x);
  }
  for (const patch of [{ locked: true }, { parent: 'another' }, { group: 'set' }, { page: 'elsewhere' }])
    assert.deepEqual(clusterNotes([{ ...a, ...patch }, b], 'tag'), []);
});

test('selection samples the visible perimeter, accounting for mixed, hidden and rotated layers', () => {
  const base = shape('rect', 0, 0, { width: 200, height: 200, fill: '#071020' });
  const selected = shape('rect', 50, 50, { width: 100, height: 100, fill: '#ffffff', angle: Math.PI / 4 });
  const tone = (...layers: (typeof base)[]) =>
    selectionSurface(selected, [...layers, selected], 'light', 1, (s) => !s.hidden);
  assert.equal(tone(), 'light');
  assert.equal(tone(base), 'dark');
  // A small light patch under the center never reaches the outline.
  assert.equal(tone(base, shape('rect', 75, 75, { width: 50, height: 50, fill: '#ffffff' })), 'dark');
  assert.equal(tone({ ...base, hidden: true }), 'light');
  assert.equal(tone({ ...base, width: 100 }), 'image');
  assert.equal(tone({ ...base, opacity: 0.6 }), 'image');
  assert.equal(tone({ ...base, kind: 'image' }), 'image');
});

test('a short touch window scrolls the selection toolbar beside the shape instead of blocking text editing', () => {
  const view = { width: 844, height: 390, scrollX: 0, scrollY: 0, zoom: { value: 1 } };
  const item = { x: 370, y: 181, width: 104, height: 72, angle: 0 };
  const pos = canvasToolbarPosition(
    item,
    view,
    { width: 756, height: 52 },
    [
      { left: 12, top: 12, width: 387, height: 52 },
      { left: 636, top: 12, width: 196, height: 52 },
      { left: 16, top: 72, width: 52, height: 246 },
      { left: 385, top: 326, width: 447, height: 52 },
    ],
    true,
  );
  assert.ok(pos && pos.maxWidth && pos.maxWidth >= 200);
  assert.ok(pos.left + pos.maxWidth <= view.width - 8);
  assert.ok(pos.left >= item.x + item.width + 72 || pos.left + pos.maxWidth <= item.x - 72);
});

test('auto workspace uses visible text and unfilled strokes on the current page', () => {
  const ink = '#102339',
    white = '#ffffff';
  const dark = shape('rect', 0, 0, { outline: true, ink, text: 'Review' });
  const light = shape('text', 20, 90, { ink: white, text: 'Complete' });
  assert.equal(workspaceTone([dark], 'dark', 'auto'), 'light');
  assert.equal(workspaceTone([light], 'light', 'auto'), 'dark');
  for (const item of [
    { ...dark, parent: 'f' },
    { ...dark, hidden: true },
    { ...dark, opacity: 0 },
    { ...dark, outline: false },
    { ...light, text: '   ' },
  ]) {
    assert.equal(workspaceTone([item], 'dark', 'auto'), 'dark');
  }
  assert.equal(workspaceTone([dark, light], 'dark', 'auto'), 'dark');
  assert.equal(workspaceTone([light, dark], 'light', 'auto'), 'light');
  assert.equal(workspaceTone([dark, light, { ...dark, id: 'extra' }], 'dark', 'auto'), 'light');
  assert.equal(workspaceTone([{ ...dark, text: '', stroke: white }], 'light', 'auto'), 'dark');
  for (const kind of ['arrow', 'path', 'line'] as const) {
    const stroke = shape(kind, 2, 2, { fill: ink });
    assert.equal(workspaceTone([stroke], 'dark', 'auto'), 'light');
    assert.equal(workspaceTone([{ ...stroke, fill: '#777777' }], 'dark', 'auto'), 'dark');
  }
});
test('workspace preferences yield to saved paper and keep controls independent', () => {
  const items = [shape('rect', 0, 0, { outline: true, ink: '#000000' })];
  assert.equal(workspaceTone(items, 'dark', 'theme'), 'dark');
  assert.equal(workspaceTone(items, 'dark', 'light'), 'light');
  assert.equal(workspaceTone(items, 'light', 'dark'), 'dark');
  for (const mode of ['theme', 'auto', 'light', 'dark'] as const) {
    assert.equal(workspaceTone(items, 'light', mode, '#102339'), 'dark');
    assert.equal(workspaceTone(items, 'dark', mode, '#F9FAFC'), 'light');
  }
});

test('landscape quick create uses a free strip outside the row without covering ports or zoom', () => {
  const view = { width: 844, height: 390, scrollX: 0, scrollY: 0, zoom: { value: 1 } };
  const item = { x: 586, y: 119, width: 162, height: 162, angle: 0 };
  const controls = [
    { left: 12, top: 12, width: 387, height: 52 },
    { left: 636, top: 12, width: 196, height: 52 },
    { left: 16, top: 72, width: 52, height: 246 },
    { left: 385, top: 326, width: 447, height: 52 },
  ];
  const bar = { width: 615, height: 52 };
  const pos = canvasToolbarPosition(item, view, bar, controls, true, true);
  assert.deepEqual(pos, { left: 12, top: 326, maxWidth: 365 });
  const closed = [...controls, { left: 0, top: 326, width: 385, height: 52 }];
  const above = canvasToolbarPosition({ ...item, y: 160 }, view, bar, closed, true, true);
  assert.ok(above && above.top === 12 && above.left >= 407 && above.left + above.maxWidth! <= 628);
  const blocked = [...closed, { left: 390, top: 12, width: 246, height: 52 }];
  assert.deepEqual(
    canvasToolbarPosition(item, view, bar, blocked, true, true),
    canvasToolbarPosition(item, view, bar, blocked, true),
  );
});
