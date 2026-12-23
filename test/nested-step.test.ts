import { diagramPaths } from '../src/connector';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { planConnectorStep } from '../src/insert-step';
import { projectScene, frameScene, vector } from '../src/scene';

function setup({
  root = {},
  panel = {},
  lane = {},
  extra = [],
}: { root?: Partial<Shape>; panel?: Partial<Shape>; lane?: Partial<Shape>; extra?: Shape[] } = {}) {
  const sheet = shape('frame', 100, 64, {
    id: 'sheet',
    width: 560,
    height: 260,
    z: 1,
    text: 'Sheet',
    ...root,
  });
  const section = shape('frame', 28, 40, {
    id: 'section',
    parent: 'sheet',
    width: 504,
    height: 212,
    padding: 24,
    layout: 'vertical',
    z: 2,
    text: 'Section',
    ...panel,
  });
  const flow = shape('frame', 0, 0, {
    id: 'flow',
    parent: 'section',
    width: 456,
    height: 164,
    padding: 24,
    layout: 'grid',
    gap: 80,
    rowGap: 36,
    z: 3,
    text: 'Steps',
    ...lane,
  });
  const a = shape('rect', 0, 0, { id: 'a', parent: 'flow', width: 160, height: 116, z: 4, text: 'Draft' });
  const b = shape('rect', 0, 0, { id: 'b', parent: 'flow', width: 160, height: 116, z: 6, text: 'Publish' });
  const link = {
    ...wire(a, b),
    id: 'link',
    text: 'Send',
    z: 8,
    fromPort: 'right' as const,
    toPort: 'left' as const,
    autoRoute: true,
  };
  return new Board({ version: 1, title: 'Studio', shapes: [sheet, section, flow, a, b, link, ...extra] });
}
const options = { expandFrame: true, expandAncestors: true };
const scene = (b: Board) => new Map(projectScene(b.get().shapes).map((s) => [s.id, s]));
test('nested insert step requires a distinct opt-in for fixed ancestors and commits one reversible edit', () => {
  const board = setup(),
    before = board.graph(),
    peer = new Board(board.snapshot());
  for (const config of [{}, { expandFrame: true }, { expandAncestors: true }]) {
    const blocked = planConnectorStep(board, 'link', config);
    assert.ok(!blocked.ok && blocked.layout);
    assert.deepEqual(
      blocked.layout.frameChanges?.map((c) => [c.frameId, c.before.height, c.after.height, c.resize]),
      [
        ['flow', 164, 316, true],
        ['section', 212, 364, true],
        ['sheet', 260, 404, true],
      ],
    );
  }
  assert.deepEqual(before, board.graph());
  assert.equal(board.canUndo(), false);
  const plan = planConnectorStep(board, 'link', { ...options, text: 'Review' });
  assert.ok(plan.ok && plan.apply().ok);
  const after = board.graph(),
    view = scene(board);
  for (const change of plan.layout!.frameChanges!) {
    assert.equal(view.get(change.frameId)!.height, change.after.height);
    assert.equal(view.get(change.frameId)!.width, change.after.width);
  }
  const members = frameScene([...view.values()], view.get('sheet')!);
  assert.ok(vector(members).svg.includes('Review'));
  assert.equal(members.filter((s) => s.kind === 'wire').length, 2);
  assert.deepEqual(new Board(after).graph(), after);
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), after);
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), before);
  assert.deepEqual(peer.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
});
test('nested insert step only resizes fixed ancestors and leaves derived dimensions authored', () => {
  const board = setup({ lane: { sizingY: 'hug' }, panel: { sizingY: 'hug' } });
  const blocked = planConnectorStep(board, 'link', { expandFrame: true });
  assert.ok(!blocked.ok);
  assert.match(blocked.reason, /enclosing/);
  const plan = planConnectorStep(board, 'link', { expandAncestors: true });
  assert.ok(plan.ok);
  assert.equal(plan.layout!.requiresExpansion, false);
  assert.deepEqual(
    plan.layout!.frameChanges!.map((c) => c.resize),
    [false, false, true],
  );
  assert.ok(plan.apply().ok);
  assert.equal(board.get().shapes.find((s) => s.id === 'flow')!.height, 164);
  assert.equal(board.get().shapes.find((s) => s.id === 'section')!.height, 212);
  assert.equal(scene(board).get('flow')!.height, 316);
});
test('nested insert step respects pinned siblings and ignores pre-existing overflow and hidden layers', () => {
  const board = setup({
    extra: [
      shape('rect', 12, 238, { id: 'footer', width: 10, height: 18, parent: 'sheet', vertical: 'end' }),
      shape('rect', 500, 350, { id: 'old', parent: 'sheet', width: 180, height: 10 }),
      shape('rect', 0, 0, { id: 'off', parent: 'section', hidden: true, width: 940, height: 580 }),
    ],
  });
  const before = board.graph();
  const planned = planConnectorStep(board, 'link', options);
  assert.ok(planned.ok);
  assert.ok(planned.apply().ok);
  assert.equal(scene(board).get('sheet')!.height, 404);
  assert.equal(scene(board).get('footer')!.y, 64 + 238 + 144);
  assert.equal(scene(board).get('old')!.x, 600);
  board.undo();
  assert.deepEqual(board.graph(), before);
});
test('nested insert step delegates Fill expansion to the distributing parent and retains equal shares', () => {
  const sibling = shape('frame', 0, 0, {
    id: 'sibling',
    width: 456,
    height: 164,
    z: 8,
    parent: 'section',
    sizingY: 'fill',
  });
  const board = setup({
    lane: { sizingY: 'fill' },
    panel: { height: 396, gap: 20 },
    root: { height: 500 },
    extra: [sibling],
  });
  const planned = planConnectorStep(board, 'link', options);
  assert.ok(planned.ok);
  assert.equal(planned.layout!.requiresExpansion, false);
  assert.ok(planned.apply().ok);
  assert.equal(scene(board).get('flow')!.height, 316);
  assert.equal(scene(board).get('sibling')!.height, 316);
  assert.equal(scene(board).get('section')!.height, 700);
  assert.equal(scene(board).get('sheet')!.height, 740);
  assert.equal(board.get().shapes.find((s) => s.id === 'flow')!.sizingY, 'fill');
});
test('nested insert step leaves unrelated frames alone and checks locked, stale and rejected plans', () => {
  const board = setup({ root: { height: 900 } });
  const before = board.graph();
  const denied = planConnectorStep(board, 'link', {
    ...options,
    rule: ({ target }) => (target.id === 'b' ? 'Stop' : undefined),
  });
  assert.ok(denied.ok);
  assert.deepEqual(
    denied.layout!.frameChanges!.map((c) => c.frameId),
    ['flow', 'section'],
  );
  assert.equal(denied.apply().ok, false);
  assert.deepEqual(board.graph(), before);
  const pending = planConnectorStep(board, 'link', options);
  assert.ok(pending.ok);
  board.update('sheet', { locked: true });
  assert.equal(pending.apply().ok, false);
  assert.equal(planConnectorStep(board, 'link', options).ok, false);
  assert.equal(board.query({ kind: 'wire' }).length, 1);
});

test('nested insert step preview uses the same pins, bends and obstacle paths as the committed page', () => {
  for (const routing of ['curve', 'elbow', 'straight'] as const) {
    const board = setup();
    board.update('link', { routing });
    const plan = planConnectorStep(board, 'link', { ...options, kind: 'ellipse' });
    assert.ok(plan.ok);
    const preview = plan.previewSVG('Review & edit');
    assert.match(preview, /Review/);
    assert.ok(plan.apply('Review & edit').ok);
    const view = scene(board),
      wires = board.query({ kind: 'wire' });
    const routes = diagramPaths(wires, new Map([...view].filter(([, s]) => s.kind !== 'wire')));
    for (const leg of wires) assert.ok(preview.includes('d="' + routes.get(leg.id)!.d + '"'), routing);
  }
});
test('insert step previews avoid an off-selection obstacle without copying its label into the picture', () => {
  const a = shape('rect', 0, 200, { id: 'a', width: 100, height: 64 });
  const b = shape('rect', 900, 200, { id: 'b', width: 100, height: 64 });
  const blocker = shape('rect', 240, 178, { width: 95, height: 100, text: 'Unrelated text' });
  const board = new Board({
    version: 1,
    title: 'Studio',
    shapes: [a, b, blocker, { ...wire(a, b), id: 'flow', autoRoute: true }],
  });
  const plan = planConnectorStep(board, 'flow', { text: 'Review', percent: 72 });
  assert.ok(plan.ok);
  const picture = plan.previewSVG();
  assert.doesNotMatch(picture, /Unrelated text/);
  assert.ok(plan.apply().ok);
  const items = projectScene(board.get().shapes);
  const wires = items.filter((s) => s.kind === 'wire');
  const routes = diagramPaths(wires, new Map(items.filter((s) => s.kind !== 'wire').map((s) => [s.id, s])));
  assert.ok(routes.get('flow')!.detour?.length);
  for (const leg of wires) assert.ok(picture.includes('d="' + routes.get(leg.id)!.d + '"'));
});

test('nested insert step grows on both axes with asymmetric insets, skipping untouched ancestors', () => {
  const board = setup({
    root: { width: 920, height: 800 },
    panel: {
      layout: 'vertical',
      width: 504,
      height: 212,
      insets: { top: 16, bottom: 32, left: 30, right: 18 },
    },
    lane: { layout: 'horizontal', width: 456, height: 164 },
  });
  const plan = planConnectorStep(board, 'link', { ...options, kind: 'note' });
  assert.ok(plan.ok);
  const expected = [
    ['flow', 720, 240],
    ['section', 768, 288],
  ];
  assert.deepEqual(
    plan.layout!.frameChanges!.map((c) => [c.frameId, c.after.width, c.after.height]),
    expected,
  );
  assert.ok(plan.apply('Review').ok);
  const result = scene(board);
  for (const f of plan.layout!.frameChanges!) {
    assert.deepEqual(
      [result.get(f.frameId)!.width, result.get(f.frameId)!.height],
      [f.after.width, f.after.height],
    );
  }
});
test('nested insert step refuses to write a derived grid Fill size or move a locked sibling', () => {
  const grid = setup({ lane: { sizingY: 'fill' }, panel: { layout: 'grid' } });
  assert.equal(planConnectorStep(grid, 'link', options).ok, false);
  assert.equal(grid.canUndo(), false);
  const locked = setup({
    extra: [shape('rect', 12, 12, { parent: 'section', z: 12, width: 40, height: 30, locked: true })],
  });
  const before = locked.graph();
  const plan = planConnectorStep(locked, 'link', options);
  assert.ok(!plan.ok);
  assert.match(plan.reason, /Unlock/);
  assert.deepEqual(before, locked.graph());
});

const calendar = () => shape('rect', 140, 350, { id: 'calendar', width: 320, height: 100, text: 'Calendar' });
test('step clearance reports new page overlaps without moving a frame by default', () => {
  const board = setup({
    extra: [
      calendar(),
      shape('rect', 100, 324, { id: 'transparent', opacity: 0 }),
      shape('rect', 100, 330, { id: 'hidden', hidden: true }),
      shape('rect', 100, 468, { id: 'touching' }),
      shape('rect', 660, 340, { id: 'beside' }),
      shape('rect', 110, 310, { id: 'already-overlapping' }),
      shape('frame', 510, 334, { id: 'other', width: 120, height: 120 }),
      shape('rect', 0, 0, { id: 'child', parent: 'other' }),
    ],
  });
  const before = board.graph();
  const check = planConnectorStep(board, 'link', options);
  assert.ok(check.ok && check.layout?.clearance);
  const c = check.layout.clearance;
  assert.deepEqual(c.bounds, { x: 100, y: 64, width: 560, height: 404 });
  assert.deepEqual(c.overlaps.map((s) => s.id).sort(), ['calendar', 'other']);
  assert.equal(c.moved, false);
  assert.deepEqual(board.graph(), before);
  assert.ok(check.apply().ok);
  assert.equal(scene(board).get('sheet')!.y, 64);
  board.undo();
  assert.deepEqual(board.graph(), before);
});
test('step clearance moves only the outer frame, previews the final paths and undoes on both peers', () => {
  const board = setup({ extra: [{ ...calendar(), locked: true }] }),
    before = board.graph(),
    peer = new Board(board.snapshot());
  const proposed = planConnectorStep(board, 'link', options);
  assert.ok(proposed.ok);
  assert.deepEqual(proposed.layout?.clearance?.offset, { x: 0, y: -144 });
  const plan = planConnectorStep(board, 'link', { ...options, avoidOverlap: true });
  assert.ok(plan.ok && plan.layout?.clearance?.moved);
  const preview = plan.previewSVG('Review');
  assert.doesNotMatch(preview, /Calendar/);
  assert.equal(board.canUndo(), false);
  assert.ok(plan.apply('Review').ok);
  const view = scene(board),
    after = board.graph();
  assert.equal(view.get('calendar')!.y, 350);
  assert.equal(view.get('sheet')!.y, -80);
  assert.equal(view.get('sheet')!.height, 404);
  assert.equal(view.get(plan.card.id)!.y, plan.preview.find((s) => s.id === plan.card.id)!.y);
  const paths = diagramPaths(
    board.query({ kind: 'wire' }),
    new Map([...view].filter(([, s]) => s.kind !== 'wire')),
  );
  for (const leg of board.query({ kind: 'wire' }))
    assert.ok(preview.includes('d="' + paths.get(leg.id)!.d + '"'));
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), after);
  assert.deepEqual(new Board(after).graph(), after);
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), before);
  assert.deepEqual(peer.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
});
test('step clearance refuses to shift into other work or move locked children and grouped roots', () => {
  for (const config of [
    { extra: [calendar(), shape('rect', 120, -30, { id: 'above' })] },
    { extra: [calendar(), shape('rect', 0, 0, { parent: 'sheet', width: 20, height: 20, locked: true })] },
    { root: { group: 'group' }, extra: [calendar()] },
  ]) {
    const board = setup(config),
      before = board.graph();
    const plan = planConnectorStep(board, 'link', options);
    assert.ok(plan.ok && plan.layout?.clearance);
    assert.equal(plan.layout.clearance.offset, undefined);
    const blocked = planConnectorStep(board, 'link', { ...options, avoidOverlap: true });
    assert.ok(!blocked.ok);
    assert.match(blocked.reason, /space/);
    assert.deepEqual(board.graph(), before);
    assert.equal(board.canUndo(), false);
  }
});
test('step clearance handles horizontal, diagonal and rotated neighbors', () => {
  const right = shape('rect', 700, 84, { id: 'right', width: 30, height: 48 });
  for (const extra of [[right], [right, calendar()]]) {
    const board = setup({ lane: { layout: 'horizontal' }, extra });
    const plan = planConnectorStep(board, 'link', { ...options, kind: 'note', avoidOverlap: true });
    assert.ok(plan.ok && plan.layout?.clearance?.moved);
    const { offset } = plan.layout.clearance;
    assert.ok(offset && offset.x < 0);
    assert.equal(offset.y < 0, extra.length === 2);
    assert.ok(plan.apply().ok);
    const root = scene(board).get('sheet')!;
    assert.equal(root.x + root.width, 660);
    if (extra.length === 2) assert.equal(root.y + root.height, 324);
  }
  const rotated = shape('rect', 620, 500, { width: 180, height: 16, angle: Math.PI / 2 });
  const board = setup({ extra: [{ ...rotated, x: 530 }] });
  const plan = planConnectorStep(board, 'link', { ...options, avoidOverlap: true });
  assert.ok(plan.ok && plan.layout?.clearance?.moved);
});
test('step clearance retains the expansion and rule gates and rejects a stale move', () => {
  const board = setup({ extra: [calendar()] }),
    before = board.graph();
  assert.equal(planConnectorStep(board, 'link', { avoidOverlap: true }).ok, false);
  const denied = planConnectorStep(board, 'link', { ...options, avoidOverlap: true, rule: () => 'Denied' });
  assert.ok(denied.ok && !denied.apply().ok);
  assert.deepEqual(board.graph(), before);
  const pending = planConnectorStep(board, 'link', { ...options, avoidOverlap: true });
  board.update('calendar', { y: 540 });
  assert.ok(pending.ok && !pending.apply().ok);
  const fresh = planConnectorStep(board, 'link', { ...options, avoidOverlap: true });
  assert.ok(fresh.ok);
  assert.equal(fresh.layout?.clearance, undefined);
  assert.ok(fresh.apply().ok);
  assert.equal(scene(board).get('sheet')!.y, 64);
});
