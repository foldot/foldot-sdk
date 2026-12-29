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

test('swapping branch destinations keeps the right button, design, focus order and source after reopening', () => {
  const board = fixture();
  const [root] = planFlowPrototype(board, decision.id).apply();
  const original = stack(board, root);
  board.update(original[0].id, { fill: '#673C63', x: 29, y: original[0].y - 5 });
  const [first, second] = snapshot(board).choices;
  assert.ok(
    snapshot(board, [
      { ...first, target: second.target },
      { ...second, target: first.target, label: 'Pickup' },
    ]).apply().ok,
  );
  const copy = new Board(board.graph());
  const before = copy.graph();
  const [one, two] = stack(copy, root);
  const update = reviewPrototype(copy, root);
  assert.equal(update.count, 2);
  assert.deepEqual(
    update.changes.map((c) => [
      c.destination?.buttonId,
      c.destination?.wireId,
      c.destination?.from,
      c.destination?.to,
    ]),
    [
      [one.id, west.id, one.to, two.to],
      [two.id, east.id, two.to, one.to],
    ],
  );
  assert.deepEqual(copy.graph(), before);
  update.apply();
  const after = stack(copy, root);
  assert.deepEqual(after[0], { ...one, to: two.to });
  assert.deepEqual(after[1], {
    ...two,
    to: one.to,
    text: 'Pickup',
    storySlot: { role: 'action', value: 'Pickup' },
  });
  assert.deepEqual(reviewPrototype(copy, root).changes, []);
  const saved = copy.graph();
  copy.undo();
  assert.deepEqual(copy.graph(), before);
  copy.redo();
  assert.deepEqual(copy.graph(), saved);
  board.destroy();
  copy.destroy();
});

test('a redirected source keeps its button through a simultaneous reorder and creation of a parallel choice', () => {
  const board = fixture();
  const [root] = planFlowPrototype(board, decision.id).apply();
  const [one, two] = stack(board, root);
  const [first, second] = snapshot(board).choices;
  assert.ok(
    snapshot(board, [
      second,
      { ...first, target: second.target },
      { target: first.target, label: 'New' },
    ]).apply().ok,
  );
  const changes = reviewPrototype(board, root);
  assert.equal(changes.changes.filter((c) => c.destination).length, 1);
  changes.apply();
  const updated = stack(board, root);
  assert.equal(updated.length, 3);
  assert.deepEqual(
    updated.slice(0, 2).map((s) => [s.id, s.sourceWire, s.to]),
    [
      [two.id, east.id, two.to],
      [one.id, west.id, two.to],
    ],
  );
  assert.equal(updated[2].text, 'New');
  assert.equal(updated[2].to, one.to);
  assert.deepEqual(reviewPrototype(board, root).changes, []);
  board.destroy();
});

test('review keeps protected redirects and their comments while updating an independent sibling', () => {
  for (const protect of ['locked', 'hidden', 'comment', 'interaction', 'caption']) {
    const board = fixture();
    const [root] = planFlowPrototype(board, decision.id).apply();
    const [first, second] = snapshot(board).choices;
    const [one, two] = stack(board, root);
    if (protect === 'comment')
      board.edit([
        shape('comment', 100, 100, {
          id: 'annotation',
          text: 'Check this',
          anchor: one.id,
          pin: { u: 0.2, v: 0.7 },
        }),
      ]);
    else if (protect === 'caption') board.update(one.id, { text: 'Hand edited' });
    else if (protect === 'interaction')
      board.update(one.id, { interaction: { action: 'overlay', position: 'center' } });
    else board.update(one.id, { [protect]: true });
    const before = stack(board, root).find((s) => s.id === one.id)!;
    assert.ok(
      snapshot(board, [
        { ...first, target: second.target },
        { ...second, target: first.target },
      ]).apply().ok,
    );
    const plan = reviewPrototype(board, root);
    assert.ok(
      plan.changes.some((c) => c.kept && c.field === 'Navigation'),
      protect,
    );
    assert.equal(plan.count, 1);
    plan.apply();
    assert.deepEqual(
      stack(board, root).find((s) => s.id === one.id),
      before,
    );
    assert.equal(stack(board, root).find((s) => s.id === two.id)!.to, one.to);
    if (protect === 'comment') assert.equal(board.query({ kind: 'comment' })[0].anchor, one.id);
    assert.equal(reviewPrototype(board, root).count, 0);
    board.destroy();
  }
});

test('a pending redirect refuses stale review and survives peer sync and author undo', () => {
  const board = fixture();
  const [root] = planFlowPrototype(board, decision.id).apply();
  const [one, two] = stack(board, root);
  board.update(west.id, { to: b.id });
  const peer = new Board(board.snapshot());
  const draft = reviewPrototype(board, root);
  peer.update(one.id, { fill: '#5A2941' });
  board.merge(peer.snapshot());
  assert.throws(() => draft.apply(), /board changed/);
  const next = reviewPrototype(board, root);
  next.apply();
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.equal(stack(peer, root)[0].to, two.to);
  assert.equal(stack(peer, root)[0].fill, '#5A2941');
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.equal(stack(peer, root)[0].to, one.to);
  assert.equal(stack(peer, root)[0].fill, '#5A2941');
  board.destroy();
  peer.destroy();
});

test('retargeting to a new step defers the stack until that screen is included', () => {
  const board = fixture();
  const [root] = planFlowPrototype(board, decision.id).apply();
  const [one, two] = stack(board, root);
  const missing = shape('rect', 2000, 80, { text: 'Pickup' });
  board.edit([missing, { ...west, to: missing.id }]);
  const before = board.graph();
  const incomplete = reviewPrototype(board, root);
  assert.ok(incomplete.connected.includes(missing.id));
  assert.ok(incomplete.changes.some((c) => c.kept === 'Include the new destination first'));
  incomplete.apply();
  assert.deepEqual(board.graph(), before);
  const ready = reviewPrototype(board, root, [missing.id]);
  const dest = ready.changes.find((c) => c.destination)?.destination;
  assert.equal(dest?.buttonId, one.id);
  ready.apply();
  assert.deepEqual(stack(board, root), [{ ...one, to: dest!.to }, two]);
  assert.equal(board.query({ kind: 'frame' }).find((f) => f.id === dest!.to)?.sourceNote, missing.id);
  assert.deepEqual(reviewPrototype(board, root).changes, []);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.destroy();
});

test('keep parallel caption swaps together while applying independent destination changes separately', () => {
  const board = fixture();
  const [root] = planFlowPrototype(board, decision.id).apply();
  const [one, two] = stack(board, root);
  board.edit([
    { ...west, to: b.id },
    { ...east, to: a.id },
  ]);
  const preview = reviewPrototype(board, root);
  assert.equal(preview.groups.length, 2);
  const group = preview.groups.find((g) =>
    g.indices.some((i) => preview.changes[i].destination?.wireId === west.id),
  )!;
  preview.apply({ groups: [group.id] });
  assert.deepEqual(stack(board, root), [{ ...one, to: two.to }, two]);
  const rest = reviewPrototype(board, root);
  assert.equal(rest.count, 1);
  assert.equal(rest.changes[0].destination?.wireId, east.id);
  rest.apply();
  board.edit([
    { ...west, to: b.id, text: east.text },
    { ...east, to: a.id, text: west.text },
  ]);
  const swap = reviewPrototype(board, root);
  assert.equal(swap.groups.length, 1);
  assert.equal(swap.groups[0].indices.length, 2);
  swap.apply({ groups: [swap.groups[0].id] });
  assert.deepEqual(reviewPrototype(board, root).changes, []);
  board.destroy();
});
