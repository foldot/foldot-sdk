import { diagramKinds } from '../src/contract';
import { nearestWirePoint, wireLabelPercent } from '../src/waypoints';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, toGraph, reviewDocument } from '../src/model';
import { planConnectorStep, stepConnections } from '../src/insert-step';
import { createsCycle } from '../src/connections';
import { projectScene, vector, frameScene } from '../src/scene';
import { diagramPaths } from '../src/connector';
import { prototypeFromNotes } from '../src/storyboard';

function example() {
  const start = shape('rect', 0, 0, {
    id: 'a',
    text: 'Write',
    width: 100,
    height: 64,
    fill: '#724add',
    ink: '#ffffff',
    bold: true,
  });
  const end = shape('ellipse', 700, 0, { id: 'b', text: 'Ship', width: 100, height: 64 });
  const link = {
    ...wire(start, end),
    id: 'ab',
    stroke: '#273534',
    weight: 4,
    dash: 'dash-dot' as const,
    startTip: 'diamond' as const,
    endTip: 'arrow' as const,
    text: 'Ready',
    fromPort: 'right' as const,
    toPort: { u: 0, v: 0.5 },
    autoRoute: true,
  };
  return { start, end, link };
}
function load(shapes: ReturnType<typeof shape>[]) {
  return new Board({ version: 1, title: 'Studio', shapes });
}
test('insert step previews locally, preserves the label, style and attachments, then applies in one undo', () => {
  const { start, end, link } = example(),
    board = load([start, end, link]),
    before = board.graph();
  const planned = planConnectorStep(board, link.id, { kind: 'diamond', text: 'Review', percent: 40 });
  assert.ok(planned.ok);
  assert.deepEqual(board.graph(), before);
  assert.equal(board.canUndo(), false);
  const { card, incoming, outgoing } = planned;
  assert.equal(card.x, 290);
  assert.ok(Math.abs(card.y) < 1e-8);
  assert.equal(card.fill, start.fill);
  assert.equal(card.text, 'Review');
  assert.equal(incoming.id, link.id);
  assert.equal(incoming.fromPort, 'right');
  assert.equal(incoming.toPort, undefined);
  assert.equal(outgoing.fromPort, undefined);
  assert.deepEqual(outgoing.toPort, link.toPort);
  assert.equal(incoming.text, 'Ready');
  assert.equal(outgoing.text, '');
  for (const edge of [incoming, outgoing])
    for (const field of ['weight', 'stroke', 'dash', 'startTip', 'endTip', 'routing', 'autoRoute'] as const)
      assert.equal(edge[field], link[field]);
  assert.ok(planned.apply().ok);
  assert.equal(planned.apply().ok, false);
  assert.equal(board.query({ kind: 'wire' }).length, 2);
  const after = board.graph();
  assert.deepEqual(new Board(after).graph(), after);
  assert.ok(vector(projectScene(board.get().shapes)).svg.includes('Review'));
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
});
test('insert step avoids rotated obstacles, shares frame-local coordinates and survives presentation filtering', () => {
  const { start, end, link } = example(),
    frame = shape('frame', 250, 400, { width: 800, height: 360 });
  const a = { ...start, y: 140, parent: frame.id },
    b = { ...end, y: 140, parent: frame.id };
  const obstacle = shape('rect', 360, 126, { width: 80, height: 80, parent: frame.id, angle: Math.PI / 4 });
  const board = load([frame, a, b, obstacle, { ...link, autoRoute: false }]);
  const plan = planConnectorStep(board, link.id);
  assert.ok(plan.ok && plan.shifted);
  assert.equal(plan.card.parent, frame.id);
  assert.equal(plan.card.x, 350);
  assert.ok(plan.card.y >= 0 && plan.card.y + plan.card.height <= frame.height);
  assert.ok(plan.card.y < 65 || plan.card.y > 230);
  assert.ok(plan.apply('Release').ok);
  const view = frameScene(projectScene(board.get().shapes), frame);
  assert.equal(view.filter((s) => s.kind === 'wire').length, 2);
  assert.ok(vector(view).svg.includes('Release'));
  assert.ok(new Board(toGraph(reviewDocument(board.get()))));
});
test('insert step validates both proposed legs against each other, rejects stale edits and never leaks half an operation', () => {
  const { start, end, link } = example(),
    board = load([start, end, link]),
    before = board.graph();
  const calls: string[] = [];
  const plan = planConnectorStep(board, link.id, {
    rule: (c) => {
      calls.push(c.source.id);
      assert.equal(c.wires.length, 1);
      assert.equal(createsCycle(c), false);
      if (c.target.id === end.id) return 'No direct publishing';
    },
  });
  assert.ok(plan.ok);
  assert.equal(calls.length, 0);
  assert.deepEqual(plan.apply(), { ok: false, reason: 'No direct publishing' });
  assert.deepEqual(calls, ['a', plan.card.id]);
  assert.deepEqual(board.graph(), before);
  assert.equal(board.canUndo(), false);
  board.update(start.id, { text: 'Edited by a peer' });
  assert.equal(plan.apply().ok, false);
  assert.equal(board.query({ kind: 'wire' }).length, 1);
  const sideEffect = planConnectorStep(board, link.id, {
    rule: () => {
      board.update(end.id, { locked: true });
      return undefined;
    },
  });
  assert.ok(sideEffect.ok && !sideEffect.apply().ok);
  assert.equal(board.get().shapes.length, 3);
  assert.equal(planConnectorStep(board, link.id).ok, false);
});
test('insert step keeps manual points in world coordinates and routes through a named intermediate note', () => {
  const { start, end, link } = example();
  const a = { ...start, kind: 'note' as const },
    b = { ...end, kind: 'note' as const };
  const board = load([
    a,
    b,
    {
      ...link,
      autoRoute: false,
      routing: 'straight',
      waypoints: [
        [-180, 60],
        [180, 60],
      ],
    },
  ]);
  const plan = planConnectorStep(board, link.id, { text: 'Check' });
  assert.ok(plan.ok);
  assert.equal(plan.card.kind, 'note');
  assert.ok(plan.apply().ok);
  const items = board.get().shapes;
  const paths = diagramPaths(board.query({ kind: 'wire' }), new Map(items.map((s) => [s.id, s])));
  assert.deepEqual(paths.get(link.id)?.points, [{ x: 220, y: 92 }]);
  assert.deepEqual(paths.get(plan.outgoing.id)?.points, [{ x: 580, y: 92 }]);
  const flow = prototypeFromNotes(board.query({ kind: 'note' }), items);
  assert.equal(flow.filter((s) => s.kind === 'frame').length, 3);
  assert.ok(flow.some((s) => s.kind === 'button' && s.text === 'Ready'));
});
test('insert step refuses invalid coordinates, hidden or locked lines, unavailable frames and invalid input', () => {
  const { start, end, link } = example();
  for (const props of [{ locked: true }, { hidden: true }]) {
    const board = load([start, end, { ...link, ...props }]);
    assert.equal(planConnectorStep(board, link.id).ok, false);
  }
  const frame = shape('frame', 0, 0, { width: 800, height: 64, layout: 'horizontal' });
  const board = load([frame, { ...start, parent: frame.id }, { ...end, parent: frame.id }, link]);
  assert.equal(planConnectorStep(board, link.id).ok, false);
  for (const percent of [0, 100, NaN, Infinity, -5])
    assert.equal(planConnectorStep(board, link.id, { percent }).ok, false);
  assert.equal(board.canUndo(), false);
});

test('insert step does not mutate live endpoints, handles a bent vertical path and preserves the exact outer port', () => {
  const { start, end, link } = example();
  const edge = {
    ...link,
    routing: 'curve' as const,
    fromPort: 'bottom' as const,
    toPort: { u: 0.5, v: 0 },
    bend: 115,
    autoRoute: false,
  };
  const board = load([{ ...start, props: { team: 'Design' } }, { ...end, x: 0, y: 680 }, edge]);
  const original = board.graph();
  const planned = planConnectorStep(board, 'ab', { kind: 'ellipse' });
  assert.ok(planned.ok);
  assert.ok(planned.card.x > 100);
  assert.ok(Math.abs(planned.card.y - 340) < 0.001);
  planned.preview[0].props!.team = 'Changed';
  planned.outgoing.toPort = { u: 1, v: 1 };
  assert.deepEqual(board.graph(), original);
  assert.ok(planned.apply('Review').ok);
  assert.deepEqual(board.query({ kind: 'wire' }).find((s) => s.id !== edge.id)?.toPort, edge.toPort);
  assert.equal(board.query({ kind: 'ellipse' }).filter((s) => s.text === 'Review').length, 1);
  board.undo();
  assert.deepEqual(board.graph(), original);
});
test('insert step shifts short links without moving endpoints and never inserts under a locked ancestor', () => {
  const { start, end, link } = example();
  const board = load([start, { ...end, x: 132 }, link]);
  const plan = planConnectorStep(board, link.id);
  assert.ok(plan.ok && plan.shifted);
  assert.ok(plan.card.y >= start.height + 8);
  const nested = shape('frame', 0, 0, { width: 800, height: 360, locked: true });
  const locked = load([nested, { ...start, parent: nested.id }, { ...end, parent: nested.id }, link]);
  assert.equal(planConnectorStep(locked, link.id).ok, false);
  assert.equal(locked.canUndo(), false);
});

test('locating a connector preserves fractions through a long route and keeps whole label positions', () => {
  const { start, end, link } = example();
  const far = { ...end, x: 10100 };
  const edge = { ...link, routing: 'straight' as const };
  const board = load([start, far, edge]);
  const path = diagramPaths(
    [edge],
    new Map([
      [start.id, start],
      [far.id, far],
    ]),
  ).get(edge.id)!;
  const hit = nearestWirePoint(edge, path, { x: 3257.4, y: 28 })!;
  assert.ok(Math.abs(hit.percent - 31.574) < 1e-8);
  assert.equal(hit.y, 32);
  assert.equal(hit.vertical, false);
  assert.equal(wireLabelPercent(edge, path, hit), 32);
  const plan = planConnectorStep(board, edge.id, { percent: hit.percent, kind: 'triangle' });
  assert.ok(plan.ok);
  assert.ok(Math.abs(plan.card.x + plan.card.width / 2 - hit.x) < 1e-8);
  assert.equal(nearestWirePoint(edge, path, { x: NaN, y: 0 }), undefined);
  assert.equal(nearestWirePoint(edge, { x: 1, y: 1, tx: 1, ty: 1, bend: 0 }, { x: 1, y: 1 }), undefined);
  assert.equal(board.canUndo(), false);
});

test('a later visit to the same point belongs to the second connector, including on a curved loop', () => {
  for (const routing of ['curve', 'elbow', 'straight'] as const) {
    const { start, end, link } = example();
    const via: [number, number][] = [
      [-180, 0],
      [-180, 220],
      [180, 220],
      [180, 0],
      [-180, 0],
      [-180, -160],
      [180, -160],
    ];
    const edge = { ...link, autoRoute: false, waypoints: via, routing };
    const board = load([start, end, edge]);
    const path = diagramPaths(
      [edge],
      new Map([
        [start.id, start],
        [end.id, end],
      ]),
    ).get(edge.id)!;
    assert.deepEqual(path.points[0], path.points[4]);
    const selected = nearestWirePoint(edge, path, path.points[2])!;
    const plan = planConnectorStep(board, edge.id, { percent: selected.percent, kind: 'star' });
    assert.ok(plan.ok);
    const original = board.graph();
    assert.ok(plan.apply('Fire').ok);
    const scene = projectScene(board.query());
    const paths = diagramPaths(board.query({ kind: 'wire' }), new Map(scene.map((s) => [s.id, s])));
    const before = paths.get(edge.id)!.points,
      after = paths.get(plan.outgoing.id)!.points;
    assert.equal(before.length, 2, routing);
    assert.equal(after.length, 4, routing);
    for (const [i, p] of [...before, ...after].entries()) {
      const prev = path.points[i < 2 ? i : i + 1];
      assert.ok(Math.hypot(p.x - prev.x, p.y - prev.y) < 1e-7);
    }
    assert.equal(plan.incoming.text, edge.text);
    assert.equal(plan.outgoing.text, '');
    board.undo();
    assert.deepEqual(board.graph(), original);
    board.destroy();
  }
});

test('all quick-create step kinds split a diagram in a single edit without changing the source', () => {
  for (const kind of ['note', ...diagramKinds] as const) {
    const { start, end, link } = example();
    const b = load([start, end, link]);
    const snapshot = b.graph();
    const plan = planConnectorStep(b, link.id, { kind, text: '检验', percent: 66.75 });
    assert.ok(plan.ok);
    assert.equal(plan.card.kind, kind);
    assert.ok(plan.previewSVG().includes('检验'));
    assert.ok(plan.apply().ok);
    assert.equal(b.query({ kind: 'wire' }).length, 2);
    assert.equal(b.query().find((s) => s.id === plan.card.id)?.text, '检验');
    const next = b.graph();
    assert.deepEqual(new Board(next).graph(), next);
    b.undo();
    assert.deepEqual(b.graph(), snapshot);
    b.redo();
    assert.deepEqual(b.graph(), next);
    b.destroy();
  }
});

test('the picked section follows the actual detour rather than the line between endpoints', () => {
  const { start, end, link } = example();
  const obstacle = shape('rect', 310, -80, { id: 'wall', width: 180, height: 240 });
  const board = load([start, end, obstacle, link]);
  const ids = new Map(board.query().map((s) => [s.id, s]));
  const path = diagramPaths([link], ids).get(link.id)!;
  assert.ok(path.detour?.length);
  const section = nearestWirePoint(link, path, { x: path.mx, y: path.my })!;
  assert.ok(Math.abs(section.y - 32) > 100);
  assert.ok(Math.abs(section.percent - 50) < 0.001);
  assert.equal(wireLabelPercent(link, path, section), 50);
  const plan = planConnectorStep(board, link.id, { percent: section.percent });
  assert.ok(plan.ok);
  assert.ok(plan.shifted);
  assert.ok(plan.apply('绕行').ok);
  assert.deepEqual(
    board.query().find((s) => s.id === 'wall'),
    ids.get('wall'),
  );
});

test('step connections preserve parallel routes, captions and incoming direction', () => {
  const { start, end, link } = example();
  const second = { ...link, id: 'rush', text: 'Rush print', z: 8 };
  const other = shape('note', -320, 0, { id: 'other', text: 'First\ncheck' });
  const previous = { ...wire(other, start), id: 'previous' };
  const board = load([other, start, end, previous, { ...link, z: 7 }, second]);
  const before = board.graph();
  const links = stepConnections(board.query(), start.id);
  assert.deepEqual(
    links.map((l) => [l.direction, l.peer, l.label]),
    [
      ['after', 'Ship', 'Ready'],
      ['after', 'Ship', 'Rush print'],
      ['before', 'First check', ''],
    ],
  );
  const chosen = links.find((l) => l.edgeId === 'rush')!;
  assert.equal(chosen.peerId, end.id);
  const plan = planConnectorStep(board, chosen.edgeId, { text: 'Check stock' });
  assert.ok(plan.ok);
  assert.deepEqual(board.graph(), before);
  assert.ok(plan.apply().ok);
  const current = board.query();
  assert.equal(current.find((s) => s.id === link.id)?.to, end.id);
  assert.equal(current.find((s) => s.id === 'rush')?.to, plan.card.id);
  assert.equal(current.find((s) => s.id === 'rush')?.text, 'Rush print');
  assert.equal(current.find((s) => s.from === plan.card.id)?.to, end.id);
  board.undo();
  assert.deepEqual(board.graph(), before);
});
test('step connections exclude unavailable links, ancestors, targets and other pages', () => {
  const { start, end, link } = example();
  const frame = shape('frame', 0, 0, { id: 'outer' });
  for (const prop of ['hidden', 'locked'] as const) {
    assert.deepEqual(stepConnections([start, end, { ...link, [prop]: true }], start.id), []);
    assert.deepEqual(stepConnections([start, { ...end, [prop]: true }, link], start.id), []);
    assert.deepEqual(
      stepConnections([{ ...frame, [prop]: true }, start, { ...end, parent: frame.id }, link], start.id),
      [],
    );
    assert.deepEqual(stepConnections([{ ...start, [prop]: true }, end, link], start.id), []);
  }
  assert.deepEqual(stepConnections([start, end, { ...link, page: 'elsewhere' }], start.id), []);
  assert.deepEqual(stepConnections([start, { ...end, page: 'elsewhere' }, link], start.id), []);
  assert.deepEqual(stepConnections([start, link], start.id), []);
  assert.deepEqual(stepConnections([start, end, link], 'unknown'), []);
});
