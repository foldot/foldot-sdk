import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { incomingConnectorStyle, type FlowLineStyle } from '../src/wire-style';
import { planBulkCreate } from '../src/bulk-create';
import { planSequence } from '../src/sequence';
import { planFlowPrototype } from '../src/storyboard';
import { projectScene, vector } from '../src/scene';
import { patterns } from '../src/connector';

const [a, b, c, d] = ['Draft', 'Review', 'Publish', 'Archive'].map((text, i) =>
  shape('rect', i * 300, 40, { id: text, text, width: 144, height: 112, z: i + 1 }),
);
const style = {
  routing: 'elbow',
  stroke: '#007668',
  weight: 4,
  dash: 'dash-dot',
  startTip: 'circle',
  endTip: 'triangle',
} as const;
const incoming = {
  ...wire(a, b),
  ...style,
  fromPort: 'right' as const,
  toPort: 'left' as const,
  text: 'Approved',
  locked: true,
  z: 5,
};
const init = (shapes: Shape[]) => new Board({ version: 1, title: 'Press', shapes });

test('flow line style follows agreeing visible inputs only and resolves old arrow presets', () => {
  const previous = {
    ...wire(c, b),
    ...style,
    stroke: '#007668',
    arrowheads: 'both' as const,
    startTip: undefined,
    endTip: undefined,
  };
  const items = [a, b, c, d, incoming, wire(b, d)];
  assert.deepEqual(incomingConnectorStyle(items, b.id), style);
  assert.equal(incomingConnectorStyle(items, a.id), undefined);
  assert.equal(incomingConnectorStyle(items, 'missing'), undefined);
  assert.equal(incomingConnectorStyle([...items, previous], b.id), undefined);
  assert.deepEqual(incomingConnectorStyle([...items, { ...previous, hidden: true }], b.id), style);
  assert.deepEqual(
    incomingConnectorStyle(
      [...items.map((s) => (s.id === c.id ? { ...s, hidden: true } : s)), previous],
      b.id,
    ),
    style,
  );
  assert.deepEqual(
    incomingConnectorStyle([a, b, c, { ...incoming, startTip: 'open', endTip: 'open' }, previous], b.id),
    { ...style, startTip: 'open', endTip: 'open' },
  );
  for (const patch of [
    { routing: 'straight' },
    { startTip: 'open' },
    { endTip: 'bar' },
    { weight: 1 },
    { dash: 'dotted' },
    { stroke: '#eeffee' },
  ] as FlowLineStyle[])
    assert.equal(incomingConnectorStyle([...items, { ...wire(c, b), ...style, ...patch }], b.id), undefined);
});

test('flow line style plans preserve the original edge and apply all six patterns to new edges only', () => {
  for (const dash of Object.keys(patterns) as NonNullable<Shape['dash']>[]) {
    const board = init([a, b, c, d, incoming]);
    const before = board.graph();
    const opts = { ...style, dash, startTip: 'bar' as const };
    const p = planSequence(board, [a.id, b.id, c.id, d.id], opts);
    assert.ok(p.ok);
    assert.equal(p.reused, 1);
    assert.equal(p.added.length, 2);
    const svg = p.previewSVG();
    assert.match(svg, /#007668/);
    assert.deepEqual(board.graph(), before);
    p.added[0].dash = 'dotted';
    assert.ok(p.apply().ok);
    assert.equal(vector(projectScene(board.query())).svg, svg);
    assert.deepEqual(
      board.query().find((s) => s.id === incoming.id),
      new Board(before).query().find((s) => s.id === incoming.id),
    );
    for (const s of board.query().filter((s) => s.kind === 'wire' && s.id !== incoming.id)) {
      assert.equal(s.dash, dash);
      assert.equal(s.startTip, 'bar');
      assert.equal(s.stroke, style.stroke);
      assert.equal(s.weight, style.weight);
      assert.equal(s.endTip, style.endTip);
      assert.equal(s.routing, style.routing);
    }
    assert.deepEqual(planFlowPrototype(board, a.id).sources, [a.id, b.id, c.id, d.id]);
    board.undo();
    assert.deepEqual(board.graph(), before);
  }
});

test('flow line style extends the selected card with a detached preview, no copied anchors and a single undo', () => {
  const board = init([a, b, incoming]);
  const before = board.graph();
  const line = incomingConnectorStyle(board.query(), b.id)!;
  const plan = planBulkCreate(board, 'Yes | Ship\nNo | Hold\nArchive', {
    ...line,
    fromId: b.id,
    layout: 'split-join',
    labelBranches: true,
    direction: 'down',
  });
  assert.ok(plan.ok);
  line.weight = 8;
  assert.equal(plan.wires.length, 4);
  assert.deepEqual(
    plan.wires.map((w) => w.text),
    ['Yes', 'No', '', ''],
  );
  for (const w of plan.wires) {
    for (const k of Object.keys(style) as (keyof typeof style)[]) assert.equal(w[k], style[k]);
    for (const k of ['locked', 'fromPort', 'toPort', 'bend', 'waypoints', 'labelPercent'] as const)
      assert.equal(w[k], undefined);
  }
  const svg = plan.previewSVG();
  assert.match(svg, /stroke-dasharray/);
  assert.match(svg, /marker-start/);
  assert.match(svg, /marker-end/);
  assert.doesNotMatch(svg, /Approved/);
  assert.ok(plan.apply().ok);
  const saved = board.graph();
  assert.deepEqual(new Board(saved).graph(), saved);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), saved);
});

test('flow line style rejects invalid inputs before rendering and checks every proposal at confirmation', () => {
  const board = init([a, b, c]);
  const original = board.graph();
  for (const patch of [
    { weight: 0 },
    { weight: Infinity },
    { weight: 41 },
    { stroke: 'white' },
    { startTip: 'unknown' },
    { endTip: 42 },
    { dash: 'toString' },
    { dash: null },
  ] as unknown as FlowLineStyle[]) {
    assert.equal(planSequence(board, [a.id, b.id], patch).ok, false);
    assert.equal(planBulkCreate(board, 'First\nSecond', { ...patch, layout: 'chain' }).ok, false);
  }
  const seen: string[] = [];
  const plan = planBulkCreate(board, 'Ship\nDone', {
    ...style,
    fromId: c.id,
    rule: (ctx) => {
      for (const k of Object.keys(style) as (keyof typeof style)[]) assert.equal(ctx[k], style[k]);
      seen.push(ctx.target.text);
      return ctx.target.text === 'Done' ? 'Choose another end tip' : undefined;
    },
  });
  assert.ok(plan.ok);
  plan.previewSVG();
  assert.deepEqual(seen, []);
  assert.deepEqual(plan.apply(), { ok: false, reason: 'Choose another end tip' });
  assert.deepEqual(seen, ['Ship', 'Done']);
  assert.deepEqual(board.graph(), original);
  assert.equal(board.canUndo(), false);
});
