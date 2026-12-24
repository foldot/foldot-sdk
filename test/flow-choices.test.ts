import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, type Shape } from '../src/model';
import { planFlowChoices, type FlowChoice } from '../src/flow-choices';
import { planFlowPrototype, reviewPrototype } from '../src/storyboard';
import { createsCycle } from '../src/connections';

const [decision, a, b, finish] = ['decision', 'proof', 'rush', 'ship'].map((id, i) =>
  shape(i === 0 ? 'diamond' : 'rect', 100 + i * 350, 80 + (i % 2) * 160, { id, text: id, z: i + 1 }),
);
const west = {
  ...wire(decision, a, 'elbow'),
  id: 'west',
  z: 14,
  stroke: '#173D4C',
  weight: 4,
  text: 'Standard',
  fromPort: 'right' as const,
  toPort: 'top' as const,
};
const east = { ...wire(decision, b), id: 'east', z: 15, text: 'Today' };
const after = [
  { ...wire(a, finish), id: 'after-a', z: 17 },
  { ...wire(b, finish), id: 'after-b', z: 18 },
];
function fixture(extra: Shape[] = []) {
  return new Board({
    version: 1,
    title: 'Review',
    shapes: [decision, a, b, finish, west, east, ...after, ...extra],
  });
}
function snapshot(board: Board, choices?: FlowChoice[]) {
  const p = planFlowChoices(board, 'decision', { choices });
  assert.ok(p.ok, p.ok ? '' : p.reason);
  return p;
}
const stack = (board: Board, id: string) => board.query({ parent: id }).filter((s) => s.kind === 'button');
test('flow choice order is reviewed separately and preserves each button ID through reload and undo', () => {
  const board = fixture();
  const [first] = planFlowPrototype(board, decision.id).apply();
  const original = stack(board, first);
  const before = board.graph();
  const p = snapshot(board, snapshot(board).choices.reverse());
  assert.ok(p.previewSVG().includes('Standard'));
  assert.deepEqual(board.graph(), before);
  assert.ok(p.apply().ok);
  const sourceOnly = board.graph();
  assert.deepEqual(stack(board, first), original);
  const plan = reviewPrototype(board, first);
  assert.equal(
    plan.changes.some((c) => c.field === 'Number'),
    false,
  );
  assert.ok(plan.changes.some((c) => c.field === 'Navigation' && c.after === 'Today → Standard'));
  plan.apply();
  const ordered = stack(board, first);
  assert.deepEqual(
    ordered.map((s) => s.id),
    original.map((s) => s.id).reverse(),
  );
  assert.deepEqual(
    ordered.map((s) => s.to),
    original.map((s) => s.to).reverse(),
  );
  assert.deepEqual(
    ordered.map((s) => s.y),
    original.map((s) => s.y),
  );
  assert.deepEqual(
    ordered.map((s) => s.fill),
    original.map((s) => s.fill),
  );
  const copy = new Board(board.graph());
  assert.deepEqual(reviewPrototype(copy, first).changes, []);
  assert.deepEqual(stack(copy, first), ordered);
  board.undo();
  assert.deepEqual(board.graph(), sourceOnly);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  board.redo();
  assert.deepEqual(board.graph(), copy.graph());
  board.destroy();
  copy.destroy();
});
test('flow choices rename, retarget and add a route without losing the original wire appearance', () => {
  const board = fixture(),
    before = board.graph();
  const original = board.query().find((s) => s.id === west.id)!;
  const [start, end] = snapshot(board).choices;
  const p = snapshot(board, [
    { ...start, target: 'ship', label: '  Pickup  now ' },
    end,
    { target: 'proof', label: 'Regular' },
  ]);
  p.choices[0].label = 'Not saved';
  assert.ok(p.apply().ok);
  const w = board.query().find((s) => s.id === 'west')!;
  const { toPort, ...keep } = original;
  assert.deepEqual(w, { ...keep, to: 'ship', text: 'Pickup now' });
  assert.equal(w.toPort, undefined);
  const choices = snapshot(board);
  assert.deepEqual(
    choices.choices.map((r) => r.label),
    ['Pickup now', 'Today', 'Regular'],
  );
  assert.equal(choices.changed, 0);
  assert.equal(choices.choices.length, 3);
  assert.equal(board.query().filter((s) => s.kind === 'wire').length, 5);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.destroy();
});
test('flow choices require explicit removal and reject invalid and duplicate replacements', () => {
  const board = fixture();
  const original = board.graph();
  const [first, second] = snapshot(board).choices;
  for (const rows of [
    [first, first],
    [{ ...first, wireId: 'after-a' }],
    [{ ...first, target: 'decision' }],
    [{ ...first, target: 'gone' }],
    [{ ...first, label: 'a'.repeat(26) }],
    [{ ...first, target: 'rush', label: ' Today ' }, second],
    [first, { target: 'proof', label: '' }],
  ]) {
    assert.equal(planFlowChoices(board, 'decision', { choices: rows }).ok, false);
  }
  const p = snapshot(board, [second]);
  assert.deepEqual(p.removed, ['west']);
  p.removed.length = 0;
  assert.equal(p.apply().ok, false);
  assert.deepEqual(board.graph(), original);
  assert.ok(p.apply({ allowRemoval: true }).ok);
  assert.equal(snapshot(board).choices.length, 1);
  assert.ok(board.query().some((s) => s.id === 'proof'));
  board.undo();
  assert.deepEqual(board.graph(), original);
  board.destroy();
});
test('flow choice preview ignores protected links and cannot edit hidden endpoints', () => {
  const board = fixture();
  board.update('west', { locked: true });
  board.update('east', { hidden: true });
  const start = snapshot(board);
  assert.deepEqual(start.choices, []);
  assert.equal(start.protectedCount, 1);
  assert.ok(
    !planFlowChoices(board, 'decision', { choices: [{ wireId: 'west', target: 'ship', label: 'Skip' }] }).ok,
  );
  assert.ok(!planFlowChoices(board, 'decision', { choices: [{ target: 'rush', label: 'Skip' }] }).ok);
  assert.ok(snapshot(board, [{ target: 'ship', label: 'Delivery' }]).apply().ok);
  assert.equal(board.query().find((s) => s.id === 'west')!.text, 'Standard');
  assert.equal(board.query().find((s) => s.id === 'east')!.hidden, true);
  board.update('decision', { locked: true });
  assert.equal(planFlowChoices(board, 'decision').ok, false);
  board.destroy();
});
test('review preserves designed button positions and paint when the source order changes', () => {
  const board = fixture();
  const [first] = planFlowPrototype(board, decision.id).apply();
  const buttons = stack(board, first);
  board.update(buttons[0].id, { fill: '#CFAB31', text: 'Personal' });
  const custom = stack(board, first);
  assert.ok(snapshot(board, snapshot(board).choices.reverse()).apply().ok);
  const plan = reviewPrototype(board, first);
  assert.ok(plan.changes.some((c) => c.field === 'Navigation' && c.kept));
  plan.apply();
  assert.deepEqual(stack(board, first), custom);
  board.destroy();
});
test('flow choice rules see the proposed page, reject atomically and discard stale choices', () => {
  const board = fixture([{ ...wire(finish, decision), id: 'restart' }]);
  const proposal = [...snapshot(board).choices, { target: 'ship', label: 'Skip' }];
  const first = board.graph();
  let called = 0;
  const p = planFlowChoices(board, 'decision', {
    choices: proposal,
    rule: (c) => {
      called++;
      assert.equal(c.wires.length, 5);
      return createsCycle(c) ? 'Loop' : undefined;
    },
  });
  assert.ok(p.ok);
  assert.deepEqual(p.apply(), { ok: false, reason: 'Loop' });
  assert.equal(called, 1);
  assert.deepEqual(board.graph(), first);
  board.update('east', { text: 'Peer' });
  assert.ok(!p.apply().ok);
  assert.equal(called, 1);
  const reentered = planFlowChoices(board, 'decision', {
    choices: proposal,
    rule: () => {
      board.update('rush', { text: 'Updated' });
      return undefined;
    },
  });
  assert.ok(reentered.ok);
  assert.ok(!reentered.apply().ok);
  assert.equal(snapshot(board).choices[1].label, 'Peer');
  board.destroy();
});
test('parallel choice reorder has stable visual and keyboard ordering and no repeated update', () => {
  const board = fixture([{ ...wire(decision, a), text: 'Collect', id: 'collect', z: 16 }]);
  const [first] = planFlowPrototype(board, 'decision').apply();
  const prior = stack(board, first),
    rows = snapshot(board).choices;
  const p = snapshot(board, [rows[2], rows[0], rows[1]]);
  assert.ok(p.apply().ok);
  const change = reviewPrototype(board, first);
  assert.ok(change.count > 0);
  change.apply();
  const ordered = stack(board, first);
  assert.deepEqual(
    ordered.map((s) => s.id),
    [prior[2].id, prior[0].id, prior[1].id],
  );
  assert.deepEqual(
    ordered.map((s) => s.text),
    ['Collect', 'Standard', 'Today'],
  );
  assert.equal(reviewPrototype(board, first).count, 0);
  board.destroy();
});
test('an immediate review keeps a renamed button ID when a new parallel path goes first', () => {
  const board = fixture();
  const [first] = planFlowPrototype(board, decision.id).apply();
  const original = stack(board, first);
  const [primary, other] = snapshot(board).choices;
  const proposal = snapshot(board, [
    { target: primary.target, label: 'Added' },
    other,
    { ...primary, label: 'Revised' },
  ]);
  const result = proposal.apply();
  assert.ok(result.ok);
  const review = reviewPrototype(board, first, [], undefined, result.renames);
  review.apply();
  const buttons = stack(board, first);
  assert.deepEqual(
    buttons.map((s) => s.text),
    ['Added', 'Today', 'Revised'],
  );
  assert.equal(buttons[2].id, original[0].id);
  assert.equal(buttons[1].id, original[1].id);
  assert.equal(reviewPrototype(board, first).count, 0);
  board.destroy();
});
