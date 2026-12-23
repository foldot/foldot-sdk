import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { comment } from '../src/comments';
import { projectScene, commentLocation } from '../src/projection';
import { planFlowPrototype } from '../src/storyboard';
import { connectorStepCandidates, planConnectorStep } from '../src/insert-step';
import { stepDropTarget, previewStepDrop } from '../src/step-drop';
import { diagramPaths } from '../src/connector';
import { diagramKinds } from '../src/contract';
import { rotatedBounds } from '../src/viewport';

const get = (b: Board, id: string) => b.query().find((s) => s.id === id)!;
const world = (b: Board) => new Map(projectScene(b.query()).map((s) => [s.id, s]));
function studio(extra: Shape[] = [], options: Partial<Shape> = {}) {
  const a = shape('rect', 0, 40, { id: 'a', z: 1, width: 140, height: 120, text: 'Layout' });
  const b = shape('ellipse', 880, 40, { id: 'b', z: 2, width: 160, height: 120, text: 'Print' });
  const card = shape('note', 430, 390, {
    id: 'check',
    z: 3,
    width: 160,
    height: 128,
    text: 'Check ' + '纸'.repeat(260),
    fill: '#ffe29a',
    bold: true,
    marks: [{ format: 'italic', start: 0, end: 5 }],
    ...options,
  });
  const pin = {
    ...comment(0, 0, 'Review this', card.page),
    ...commentLocation({ x: 485, y: 430 }, card),
    id: 'pin',
    z: 4,
  };
  const link = {
    ...wire(a, b),
    id: 'edge',
    z: 5,
    text: 'Proof',
    weight: 3,
    stroke: '#224499',
    dash: 'dash-dot' as const,
    fromPort: 'right' as const,
    toPort: 'left' as const,
  };
  return new Board({
    version: 1,
    title: 'Studio',
    pages: [
      { id: 'first', name: 'Draft' },
      { id: 'second', name: 'Other' },
    ],
    shapes: [a, b, card, pin, link, ...extra],
  });
}

test('moving an existing card splices only one new edge, retaining rich text, comment identity and history', () => {
  const b = studio(),
    before = b.graph(),
    old = get(b, 'check'),
    peer = new Board(b.snapshot());
  const p = planConnectorStep(b, 'edge', { existingId: old.id, percent: 65 });
  assert.ok(p.ok);
  assert.deepEqual(b.graph(), before);
  assert.equal(p.card.id, old.id);
  assert.equal(p.card.x, 541);
  assert.equal(p.card.y, 36);
  assert.equal(p.shifted, false);
  assert.equal(p.incoming.id, 'edge');
  assert.equal(p.incoming.to, old.id);
  assert.equal(p.incoming.fromPort, 'right');
  assert.equal(p.outgoing.toPort, 'left');
  assert.equal(p.outgoing.from, old.id);
  assert.equal(p.outgoing.to, 'b');
  assert.equal(p.incoming.text, 'Proof');
  assert.equal(p.outgoing.text, '');
  assert.equal(p.outgoing.dash, 'dash-dot');
  assert.equal(p.apply('Overwrite').ok, false);
  assert.deepEqual(b.graph(), before);
  p.card.text = 'Mutated plan';
  assert.ok(p.apply().ok);
  const after = b.graph();
  assert.equal(after.entities.length, before.entities.length + 1);
  assert.deepEqual(get(b, 'check'), { ...old, x: 541, y: 36 });
  assert.equal(get(b, 'pin').anchor, 'check');
  const placed = world(b).get('pin')!;
  assert.equal(placed.x, 596);
  assert.equal(placed.y, 76);
  assert.deepEqual(planFlowPrototype(b, 'a').sources, ['a', 'check', 'b']);
  assert.deepEqual(new Board(after).graph(), after);
  peer.merge(b.snapshot());
  assert.deepEqual(peer.graph(), after);
  b.undo();
  peer.merge(b.snapshot());
  assert.deepEqual(peer.graph(), before);
  b.redo();
  assert.deepEqual(b.graph(), after);
});

test('step candidates exclude hidden links, grouped or protected items and cards from another page', () => {
  const loose = shape('star', 450, 300, { id: 'loose' });
  const hidden = { ...wire(loose, shape('note', 300, 0, { id: 'check' })), hidden: true, id: 'hidden' };
  const b = studio([loose, hidden]);
  assert.deepEqual(connectorStepCandidates(b.query(), get(b, 'edge')), []);
  b.edit([], ['hidden']);
  assert.deepEqual(
    connectorStepCandidates(b.query(), get(b, 'edge'))
      .map((s) => s.id)
      .sort(),
    ['check', 'loose'],
  );
  for (const id of ['a', 'b', 'edge', 'pin', 'gone', '']) {
    assert.equal(planConnectorStep(b, 'edge', { existingId: id }).ok, false);
  }
  for (const change of [
    { locked: true },
    { hidden: true },
    { group: 'set' },
    { to: 'a' },
    { page: 'second' },
  ]) {
    const trial = studio([], change);
    const original = trial.graph();
    assert.equal(planConnectorStep(trial, 'edge', { existingId: 'check' }).ok, false);
    assert.deepEqual(trial.graph(), original);
  }
  for (const option of [{ kind: 'ellipse' as const }, { text: 'Rename' }]) {
    assert.equal(planConnectorStep(b, 'edge', { existingId: 'check', ...option }).ok, false);
  }
});

test('a stale or rejected drop never moves the card or leaves a partial wire', () => {
  const b = studio(),
    before = b.graph(),
    calls: string[] = [];
  const drop = previewStepDrop(b, { id: 'edge', percent: 45 }, 'check', ({ source, target, wires }) => {
    calls.push(source.id);
    assert.equal(wires.length, 1);
    if (target.id === 'b') return 'Second leg denied';
  });
  assert.ok(drop && !drop.review);
  assert.equal(calls.length, 0);
  assert.deepEqual(drop.plan.apply(), { ok: false, reason: 'Second leg denied' });
  assert.deepEqual(calls, ['a', 'check']);
  assert.deepEqual(b.graph(), before);
  assert.equal(b.canUndo(), false);
  const p = planConnectorStep(b, 'edge', { existingId: 'check' });
  assert.ok(p.ok);
  const other = new Board(b.snapshot());
  other.update('check', { locked: true });
  b.merge(other.snapshot());
  assert.equal(p.apply().ok, false);
  assert.equal(get(b, 'check').x, 430);
  assert.equal(get(b, 'check').locked, true);
  assert.equal(get(b, 'edge').to, 'b');
});

test('a card moves within its own original footprint and keeps its rotation for all nine step kinds', () => {
  for (const kind of ['note', ...diagramKinds] as const) {
    const b = studio([], { kind, x: 430, y: 36, angle: Math.PI / 6 });
    const p = planConnectorStep(b, 'edge', { existingId: 'check' });
    assert.ok(p.ok);
    assert.equal(p.shifted, false);
    assert.ok(p.apply().ok);
    assert.equal(get(b, 'check').angle, Math.PI / 6);
    assert.equal(get(b, 'check').kind, kind);
  }
  const obstacle = shape('rect', 450, 37, { id: 'block', width: 100, height: 135 });
  const b = studio([obstacle], { angle: Math.PI / 4 });
  const d = previewStepDrop(b, { id: 'edge', percent: 50 }, 'check');
  assert.ok(d?.review);
  const bounds = rotatedBounds(d.plan.card);
  assert.ok(bounds.y + bounds.height <= obstacle.y - 8 || bounds.y >= obstacle.y + obstacle.height + 8);
});

test('picking a drop uses the original automatic detour, skips locked and hidden wires and respects zoom', () => {
  const b = studio([shape('rect', 410, 30, { id: 'wall', width: 200, height: 200 })]);
  b.update('edge', { autoRoute: true });
  const w = get(b, 'edge');
  const paths = diagramPaths([w], world(b)),
    p = paths.get(w.id)!;
  assert.ok(p.detour?.length);
  assert.equal(stepDropTarget([w], paths, { x: p.mx, y: p.my }, 9, get(b, 'wall')), undefined);
  assert.ok(stepDropTarget([w], paths, { x: p.mx, y: p.my }, 9, get(b, 'check')));
  assert.ok(planConnectorStep(b, 'edge', { existingId: 'wall' }).ok);

  assert.equal(stepDropTarget([w], paths, { x: 510, y: 100 }, 9), undefined);
  assert.ok(stepDropTarget([w], paths, { x: p.mx, y: p.my + 8 }, 9));
  assert.equal(stepDropTarget([w], paths, { x: p.mx, y: p.my + 8 }, 4.5), undefined);
  assert.equal(stepDropTarget([{ ...w, locked: true }], paths, { x: p.mx, y: p.my }, 9), undefined);
  assert.equal(stepDropTarget([w], paths, { x: p.x, y: p.y }, 9), undefined);
  assert.equal(stepDropTarget([w], new Map(), { x: p.mx, y: p.my }, 9), undefined);
});

test('moving into a free frame changes coordinates only once and a locked source frame prevents reuse', () => {
  const f = shape('frame', 120, 90, { id: 'frame', width: 1240, height: 440, z: 0 });
  const b = studio([f]);
  for (const id of ['a', 'b']) b.update(id, { parent: f.id });
  const before = b.graph();
  const p = planConnectorStep(b, 'edge', { existingId: 'check' });
  assert.ok(p.ok);
  assert.equal(p.card.parent, f.id);
  assert.ok(p.apply().ok);
  const node = world(b).get('check')!;
  assert.equal(node.x, p.card.x + f.x);
  assert.equal(node.y, p.card.y + f.y);
  b.undo();
  assert.deepEqual(b.graph(), before);
  const source = shape('frame', 0, 530, { id: 'source', width: 740, height: 400, locked: true });
  b.edit([source, { ...get(b, 'check'), parent: 'source' }]);
  assert.equal(planConnectorStep(b, 'edge', { existingId: 'check' }).ok, false);
});
