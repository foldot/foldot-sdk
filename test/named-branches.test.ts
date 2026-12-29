import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Board, shape, wire, type Shape } from '../src/model';
import { connectShapes, type ConnectionRule } from '../src/connections';
import { quickPosition, siblingBranch } from '../src/quick-create';
import { planFlowPrototype } from '../src/storyboard';
import { planSequence } from '../src/sequence';
import { planFlowChoices } from '../src/flow-choices';
import { planCopies } from '../src/repeat-copies';
import { planConnectorStep } from '../src/insert-step';

const [a, b, c] = ['Ready?', 'Print', 'Revise'].map((text, i) =>
  shape(i ? 'rect' : 'diamond', i ? 400 : 0, i === 2 ? 210 : 0, {
    id: ['a', 'b', 'c'][i],
    width: 180,
    height: 132,
    text,
    z: i + 1,
  }),
);
const fresh = (...shapes: Shape[]) => new Board({ version: 1, title: 'Labels', shapes });
test('a named connection inserts a fresh step, caption and prototype source link without splitting history', () => {
  const board = fresh(a);
  const before = board.graph();
  const edge = connectShapes(board, 'a', b, {
    label: '  Send   to print  ',
    fromPort: 'right',
    autoRoute: true,
  });
  assert.ok(edge.ok);
  assert.equal(edge.edge.text, 'Send to print');
  const after = board.graph();
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
  const peer = new Board(after);
  assert.deepEqual(peer.graph(), after);
  const next = connectShapes(peer, 'a', c, { label: '返工' });
  assert.ok(next.ok);
  const flow = planFlowPrototype(peer, 'a');
  assert.deepEqual(
    flow.preview.filter((s) => s.sourceWire).map((s) => [s.sourceWire, s.text]),
    [
      [edge.edge.id, 'Send to print'],
      [next.edge.id, '返工'],
    ],
  );
});
test('new caption rules can veto insertion and cannot silently replace the text of a rerouted wire', () => {
  const board = fresh(a, b),
    before = board.graph();
  const result = connectShapes(board, 'a', c, {
    label: '  Do   not   send ',
    rule: ({ label }) => (label === 'Do not send' ? 'Review first' : undefined),
  });
  assert.deepEqual(result, { ok: false, reason: 'Review first' });
  for (const label of ['😀'.repeat(26), 42 as never])
    assert.equal(connectShapes(board, 'a', c, { label }).ok, false);
  assert.deepEqual(board.graph(), before);
  const good = connectShapes(board, 'a', 'b', { label: '😀'.repeat(25) });
  assert.ok(good.ok);
  assert.equal(connectShapes(board, 'b', 'a', { edgeId: good.edge.id, label: 'Overwritten' }).ok, false);
  const reverse = connectShapes(board, 'b', 'a', {
    edgeId: good.edge.id,
    rule: ({ label }) => (label === good.edge.text ? undefined : 'Lost label'),
  });
  assert.ok(reverse.ok);
  assert.equal(reverse.edge.text, good.edge.text);
});
test('sequence, choices, insertion and duplication pass the proposed label to connection rules before writing', () => {
  const board = fresh(a, b, c);
  const deny: ConnectionRule = ({ label }) => (label === 'Denied' ? 'No' : undefined);
  const sequence = planSequence(board, ['a', 'b', 'c'], {
    order: 'selection',
    pattern: 'branch',
    labels: new Map([
      ['b', 'Allowed'],
      ['c', 'Denied'],
    ]),
    rule: deny,
  });
  assert.ok(sequence.ok);
  assert.deepEqual(sequence.apply(), { ok: false, reason: 'No' });
  const choice = planFlowChoices(board, 'a', { choices: [{ target: 'b', label: 'Denied' }], rule: deny });
  assert.ok(choice.ok);
  assert.deepEqual(choice.apply(), { ok: false, reason: 'No' });
  assert.equal(board.query({ kind: 'wire' }).length, 0);
  const link = connectShapes(board, 'a', 'b', { label: 'Denied' });
  assert.ok(link.ok);
  const before = board.graph();
  const insert = planConnectorStep(board, link.edge.id, { rule: deny });
  assert.ok(insert.ok);
  assert.deepEqual(insert.apply(), { ok: false, reason: 'No' });
  const p = planCopies(board, ['a', 'b'], { count: 2, dx: 0, dy: 420, rule: deny });
  assert.ok(p.ok);
  assert.deepEqual(p.apply(), { ok: false, reason: 'No' });
  assert.deepEqual(board.graph(), before);
});
test('sibling branches resolve a single incoming port including rotated sources and reject ambiguous merges', () => {
  const link = wire(a, b);
  const by = new Map([a, b, c].map((n) => [n.id, n]));
  assert.equal(siblingBranch(b, [link], by)?.side, 'right');
  assert.equal(siblingBranch(b, [{ ...link, fromPort: 'top' }], by)?.side, 'top');
  assert.equal(siblingBranch(b, [{ ...link, locked: true }], by), undefined);
  assert.equal(siblingBranch(b, [link, wire(c, b)], by), undefined);
  assert.equal(siblingBranch(b, [link, { ...wire(c, b), hidden: true }], by)?.origin.id, 'a');
  assert.equal(siblingBranch({ ...b, locked: true }, [link], by), undefined);
  by.set('a', { ...a, angle: Math.PI / 2 });
  assert.equal(siblingBranch(b, [link], by)?.side, 'top');
  by.set('a', { ...a, locked: true });
  assert.equal(siblingBranch(b, [link], by), undefined);
});
test('quick placement leaves room for long captions and skips occupied lanes without mutating the source', () => {
  const visible = () => true;
  const simple = quickPosition(a, 'right', [a], visible);
  assert.deepEqual(quickPosition(a, 'right', [a], visible, 'Yes'), simple);
  const wide = quickPosition(a, 'right', [a], visible, '需要客户先确认再进行印刷');
  assert.ok(wide.x > simple.x);
  const taken = quickPosition(a, 'right', [a, b], visible, '需要客户先确认再进行印刷');
  assert.ok(taken.y > wide.y);
  assert.equal(taken.x, wide.x);
  assert.equal(
    quickPosition(a, 'bottom', [a], visible, 'Long caption').y,
    quickPosition(a, 'bottom', [a], visible).y,
  );
});
