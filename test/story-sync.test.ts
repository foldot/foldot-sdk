import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, toGraph, fromGraph, reviewDocument, type Shape } from '../src/model';
import { prototypeFromNotes, prototypeUpdates, reviewPrototype, prototypeSources } from '../src/storyboard';
import { copyFragment, pasteFragment } from '../src/fragment';
import { duplicatePage } from '../src/pages';
import { presentationDocument, prototypeFlow } from '../src/presentation';
function setup() {
  const [a, b, c, extra] = ['Choose a route', 'Select the day', 'Pay', 'See the lake'].map((text, i) =>
    shape('note', i * 240, 0, { id: 'idea-' + i, text }),
  );
  const ab = { ...wire(a, b), text: 'Pick a date' },
    bc = wire(b, c);
  const sources = [a, b, c, extra, ab, bc];
  const generated = prototypeFromNotes([a, b, c], sources);
  const board = new Board({ version: 1, title: 'Weekend', shapes: [...sources, ...generated] });
  const [first, second, third] = generated.filter((s) => s.kind === 'frame');
  const get = (id: string) => board.get().shapes.find((s) => s.id === id)!;
  const children = (f: Shape) => board.get().shapes.filter((s) => s.parent === f.id);
  const slot = (f: Shape, key: string) => children(f).find((s) => s.storySlot?.role === key)!;
  return { board, a, b, c, extra, ab, bc, first, second, third, get, children, slot };
}
test('story refresh keeps edited layers and comments, updates untouched fields in a single undo step', () => {
  const { board, first, second, third, a, b, c, ab, get, slot } = setup();
  assert.equal(reviewPrototype(board, second.id).count, 0);
  const title = slot(first, 'title'),
    accent = slot(second, 'accent'),
    ticket = slot(third, 'title');
  board.update(title.id, { text: 'Handcrafted', ink: '#884411', size: 37 });
  board.update(accent.id, { fill: '#123456' });
  board.update(ticket.id, { x: 53, size: 23 });
  board.update(second.id, { x: 911, y: 732, text: 'Designed', fill: '#fafafa' });
  const custom = shape('text', 20, 10, { parent: third.id, text: 'Custom layer' });
  board.edit([
    custom,
    { ...a, text: 'Select a tour', fill: '#394872', ink: '#fefefe' },
    { ...b, text: 'Choose a date', fill: '#112233' },
    { ...c, text: 'Review and pay' },
    { ...ab, text: 'Check availability' },
  ]);
  const before = board.graph(),
    plan = reviewPrototype(board, third.id);
  assert.deepEqual(board.graph(), before);
  assert.equal(plan.changes.filter((c) => c.kept).length, 2);
  assert.equal(plan.count, 6);
  let commits = 0;
  const off = board.subscribe(() => commits++);
  plan.apply();
  off();
  assert.equal(commits, 1);
  assert.equal(get(title.id).text, 'Handcrafted');
  assert.equal(get(title.id).size, 37);
  assert.equal(get(accent.id).fill, '#123456');
  assert.equal(get(ticket.id).text, 'Review and pay');
  assert.equal(get(ticket.id).x, 53);
  assert.equal(get(ticket.id).size, 23);
  assert.equal(slot(first, 'action').text, 'Check availability');
  assert.equal(slot(second, 'action').text, 'Review and pay');
  assert.equal(slot(second, 'title').text, 'Choose a date');
  assert.equal(slot(first, 'accent').fill, '#394872');
  assert.equal(slot(first, 'index').ink, '#fefefe');
  assert.equal(get(second.id).x, 911);
  assert.equal(get(second.id).text, 'Designed');
  assert.equal(get(custom.id).text, 'Custom layer');
  const after = board.graph();
  assert.equal(reviewPrototype(board, first.id).count, 0);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
  board.destroy();
});
test('branches are inserted and removed only in untouched stacks and attached to the right screens', () => {
  const { board, a, c, first, second, third, children, slot } = setup();
  const prev = slot(first, 'action');
  const jump = { ...wire(a, c), text: 'Skip date' };
  board.edit([jump]);
  const before = board.graph();
  const update = reviewPrototype(board, second.id);
  assert.equal(update.count, 1, JSON.stringify(update.changes));
  update.apply();
  const buttons = () => children(first).filter((s) => s.kind === 'button');
  assert.equal(buttons().length, 2);
  assert.equal(buttons().find((s) => s.to === second.id)?.id, prev.id);
  const skip = buttons().find((s) => s.to === third.id)!;
  assert.equal(skip.text, 'Skip date');
  assert.notEqual(skip.y, slot(first, 'action').y);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  board.edit([], [jump.id]);
  reviewPrototype(board, first.id).apply();
  assert.equal(buttons().length, 1);
  assert.equal(buttons()[0].id, prev.id);
  assert.equal(buttons()[0].y, prev.y);
  board.update(prev.id, { text: 'Custom button', fill: '#121212' });
  board.edit([jump]);
  const kept = reviewPrototype(board, first.id);
  assert.ok(kept.changes.some((c) => c.field === 'Navigation' && c.kept));
  kept.apply();
  assert.equal(buttons().length, 1);
  assert.equal(buttons()[0].text, 'Custom button');
  board.destroy();
});
test('add a new note after editing a linked flow and play through the original start', () => {
  const { board, c, extra, first, third, slot, get } = setup();
  board.edit([wire(c, extra)]);
  const before = board.graph(),
    plan = reviewPrototype(board, first.id, [extra.id]);
  assert.equal(plan.frames.length, 4);
  assert.equal(plan.frames[0], first.id);
  plan.apply();
  const added = board.query({ kind: 'frame' }).find((f) => f.sourceNote === extra.id)!;
  assert.equal(added.storyRoot, first.id);
  assert.equal(added.y, get(first.id).y);
  assert.ok(added.x > get(third.id).x + third.width);
  assert.equal(slot(third, 'action').to, added.id);
  assert.equal(slot(added, 'action').to, first.id);
  assert.equal(prototypeFlow(board.get().shapes, first.id)?.screens.length, 4);
  assert.equal(reviewPrototype(board, added.id).count, 0);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.destroy();
});
test('reviewing a stale snapshot cannot overwrite a remote change', () => {
  const { board, b, first, second, slot } = setup();
  const peer = new Board(board.snapshot());
  board.update(b.id, { text: 'Another date' });
  const plan = reviewPrototype(board, first.id);
  assert.ok(plan.count);
  const title = slot(second, 'title');
  peer.update(title.id, { text: 'Live title' });
  board.merge(peer.snapshot());
  assert.throws(() => plan.apply(), /board changed/);
  assert.equal(slot(second, 'title').text, 'Live title');
  const next = reviewPrototype(board, first.id);
  next.apply();
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.equal(slot(second, 'title').text, 'Live title');
  board.destroy();
  peer.destroy();
});
test('author links round-trip as graph edges and disappear in playback, review and standalone fragments', () => {
  const { board, first, second, a, get, slot } = setup();
  board.update(a.id, { text: 'Private note draft' });
  board.update(slot(first, 'title').id, { text: 'Public title' });
  const graph = board.graph();
  assert.equal(graph.relations.filter((r) => r.kind === 'sourceNote').length, 3);
  assert.equal(graph.relations.filter((r) => r.kind === 'storyRoot').length, 2);
  const copy = new Board(fromGraph(graph));
  assert.deepEqual(copy.graph(), graph);
  copy.destroy();
  const raw = JSON.stringify(toGraph(presentationDocument(board.get(), 'first', first.id, 'flow').data));
  assert.doesNotMatch(raw, /sourceNote|storyRoot|storySlot|Private note draft|idea-0|Choose a route/);
  assert.match(raw, /Public title/);
  assert.doesNotMatch(JSON.stringify(toGraph(reviewDocument(board.get()))), /sourceNote|storyRoot|storySlot/);
  assert.doesNotMatch(
    JSON.stringify(toGraph(copyFragment(board.get().shapes, [first.id, second.id]))),
    /sourceNote|storyRoot|storySlot/,
  );
  const sheet = duplicatePage(board, 'first');
  const items = board.query({ page: sheet.id });
  const other = items.find((s) => s.flowName === first.flowName)!;
  assert.ok(other.sourceNote !== a.id && get(other.sourceNote!).text === 'Private note draft');
  assert.equal(prototypeSources(items, other.id)?.length, 3);
  const pasted = pasteFragment(
    copyFragment(
      items,
      items.map((s) => s.id),
    ),
  );
  const root = pasted.find((s) => s.kind === 'frame' && s.flowName)!;
  assert.equal(prototypeSources(pasted, root.id)?.length, 3);
  assert.ok(pasted.some((s) => s.id === root.sourceNote && s.kind === 'note'));
  board.destroy();
});
test('missing and hidden sources cannot be silently replaced or leak across copies', () => {
  const { board, b, first, second, get } = setup();
  const initial = board.graph();
  board.edit([], [b.id]);
  assert.equal(get(second.id).sourceNote, undefined);
  assert.throws(() => reviewPrototype(board, first.id));
  board.undo();
  assert.deepEqual(board.graph(), initial);
  board.update(b.id, { hidden: true });
  assert.throws(() => reviewPrototype(board, first.id));
  board.undo();
  board.update(first.id, { locked: true });
  assert.throws(() => reviewPrototype(board, second.id));
  board.undo();
  for (const patch of [
    { sourceNote: second.id },
    { storyRoot: first.id },
    { storySlot: { role: 'title', value: 'bad' } },
  ]) {
    assert.throws(() => board.update(first.id, patch as never));
    assert.deepEqual(board.graph(), initial);
  }
  assert.throws(() => board.update(b.id, { sourceNote: b.id }));
  board.edit([], [first.id]);
  assert.equal(get(second.id).storyRoot, undefined);
  assert.equal(get(second.id).sourceNote, undefined);
  board.undo();
  assert.deepEqual(board.graph(), initial);
  board.destroy();
});

test('three branches grow an untouched screen without overwriting custom placement', () => {
  const { board, first, a, c, extra, get, children } = setup();
  board.edit([wire(a, c), wire(a, extra)]);
  reviewPrototype(board, first.id, [extra.id]).apply();
  const buttons = children(first).filter((s) => s.kind === 'button');
  assert.equal(buttons.length, 3);
  assert.equal(get(first.id).height, 492);
  assert.deepEqual(
    buttons.map((s) => s.y).sort((a, b) => a - b),
    [298, 358, 418],
  );
  assert.equal(reviewPrototype(board, first.id).count, 0);
  board.undo();
  const mark = shape('rect', 5, first.y + first.height + 4, { width: 800 });
  board.edit([mark]);
  const protectedPlan = reviewPrototype(board, first.id, [extra.id]);
  assert.ok(protectedPlan.changes.some((v) => v.field === 'Navigation' && v.kept));
  protectedPlan.apply();
  assert.equal(get(first.id).height, 432);
  assert.equal(children(first).filter((s) => s.kind === 'button').length, 1);
  board.destroy();
});
test('user actions and annotated buttons are not deleted when the note flow changes', () => {
  const { board, first, a, c, ab, slot, get } = setup();
  const button = slot(first, 'action');
  const reviewed = shape('comment', 120, 90, {
    text: 'Check with team',
    anchor: button.id,
    pin: { u: 0.5, v: 0.5 },
  });
  board.edit([reviewed, wire(a, c)], [ab.id]);
  const plan = reviewPrototype(board, first.id);
  assert.ok(plan.changes.some((c) => c.kept && c.field === 'Navigation'));
  plan.apply();
  assert.equal(get(reviewed.id).anchor, button.id);
  assert.equal(get(button.id).to, button.to);
  board.destroy();
});
test('parallel source deletion and prototype creation retain the screens but discard dangling references', () => {
  const { board, extra } = setup();
  const peer = new Board(board.snapshot());
  const p = shape('note', 1100, 0, { text: 'Go back' });
  const result = prototypeFromNotes([extra, p], [...board.get().shapes, p]);
  board.edit([p, ...result]);
  peer.edit([], [extra.id]);
  board.merge(peer.snapshot());
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.equal(board.get().shapes.find((s) => s.id === result[0].id)?.sourceNote, undefined);
  assert.ok(!board.graph().relations.some((r) => r.target === 'shape:' + extra.id));
  board.destroy();
  peer.destroy();
});

test('export checks a linked group once and keeps comparison private across undo, refresh and protected titles', () => {
  const { board, a, c, extra, first, second, third, slot } = setup();
  const frames = [second.id, first.id, third.id, first.id];
  assert.deepEqual(prototypeUpdates(board, frames), []);
  board.update(slot(first, 'title').id, { text: 'Written by hand' });
  board.update(a.id, { text: 'Published today', fill: '#154469' });
  board.edit([wire(c, extra)]);
  const before = board.graph();
  const peer = new Board(board.snapshot());
  let writes = 0;
  const off = board.subscribe(() => writes++);
  const updates = prototypeUpdates(board, frames);
  assert.equal(updates.length, 1);
  const plan = reviewPrototype(board, first.id);
  assert.deepEqual(updates[0], { frameId: second.id, changes: plan.count, kept: 1, connected: 1 });
  assert.ok(plan.count > 0);
  assert.equal(writes, 0);
  assert.deepEqual(board.graph(), before);
  plan.apply();
  assert.equal(writes, 1);
  assert.deepEqual(prototypeUpdates(board, [first.id]), [
    { frameId: first.id, changes: 0, kept: 1, connected: 1 },
  ]);
  assert.deepEqual(peer.graph(), before);
  board.undo();
  assert.deepEqual(prototypeUpdates(board, frames), updates);
  assert.deepEqual(board.graph(), before);
  off();
  peer.destroy();
  board.destroy();
});

test('export checks isolate named prototypes and surface unavailable screens without revealing source content', () => {
  const { board, a, first, second } = setup();
  const n = shape('note', 1200, 0, { text: 'New start' }),
    m = shape('note', 1500, 0, { text: 'New end' });
  board.edit([n, m]);
  const other = prototypeFromNotes([n, m], board.get().shapes);
  board.edit(other);
  const next = other.find((s) => s.kind === 'frame')!;
  board.update(n.id, { text: 'Private note' });
  board.update(a.id, { locked: true, text: 'Locked title' });
  const scope = [first.id, second.id, next.id];
  const mixed = prototypeUpdates(board, scope);
  assert.equal(mixed.length, 2);
  assert.ok(mixed[0].unavailable);
  assert.ok(mixed[1].changes);
  assert.deepEqual(prototypeUpdates(board, [next.id]), [mixed[1]]);
  assert.deepEqual(prototypeUpdates(board, [a.id, 'absent']), []);
  assert.doesNotMatch(JSON.stringify(mixed), /Private note|Locked title/);
  assert.doesNotMatch(
    JSON.stringify(presentationDocument(board.get(), undefined, next.id, 'flow')),
    /Private note|Locked title|unavailable|storySlot/,
  );
  board.destroy();
});

test('select a title separately from its accent, button and protected layers, then resume after a handoff', () => {
  const { board, first, second, a, b, ab, slot, get } = setup();
  board.update(slot(second, 'title').id, { text: 'Local' });
  board.edit([
    { ...a, text: 'New title', fill: '#DE5777' },
    { ...b, text: 'New date' },
    { ...ab, text: 'Select' },
  ]);
  const original = board.graph(),
    plan = reviewPrototype(board, first.id);
  const title = plan.groups.find((g) => g.indices.some((i) => plan.changes[i].after === 'New title'))!;
  const accent = plan.groups.find((g) => g.indices.some((i) => plan.changes[i].field === 'Accent'))!;
  assert.ok(title && accent);
  assert.equal(plan.groups.flatMap((g) => g.indices).length, plan.count);
  assert.ok(plan.groups.every((g) => g.indices.every((i) => !plan.changes[i].kept)));
  let writes = 0;
  const stop = board.subscribe(() => writes++);
  assert.throws(() => plan.apply({ groups: ['missing', title.id] }), /current review/);
  assert.throws(() => plan.apply({ groups: null as never }), /current review/);
  plan.apply({ groups: [] });
  assert.equal(writes, 0);
  assert.deepEqual(board.graph(), original);
  const accepted = title.id;
  title.id = 'changed';
  title.indices.length = 0;
  const frames = plan.apply({ groups: [accepted, accepted] });
  stop();
  assert.equal(writes, 1);
  assert.ok(frames.includes(first.id));
  assert.equal(slot(first, 'title').text, 'New title');
  assert.notEqual(slot(first, 'accent').fill, '#DE5777');
  assert.equal(slot(second, 'title').text, 'Local');
  assert.equal(slot(first, 'action').text, 'Pick a date');
  assert.throws(() => plan.apply({ groups: [accent.id] }), /board changed/);
  const copy = new Board(board.graph());
  const pending = reviewPrototype(copy, first.id);
  assert.equal(pending.count, plan.count - 1);
  assert.equal(prototypeUpdates(copy, [first.id])[0].changes, pending.count);
  assert.ok(pending.changes.some((c) => c.kept === 'Edited manually'));
  pending.apply();
  assert.equal(reviewPrototype(copy, first.id).count, 0);
  board.undo();
  assert.deepEqual(board.graph(), original);
  board.redo();
  assert.equal(get(first.id).id, first.id);
  board.destroy();
  copy.destroy();
});

test('adding a screen, growing a button stack and its links stay atomic with partial selection', () => {
  const { board, a, c, extra, first, slot, children } = setup();
  board.edit([{ ...a, text: 'Pick a route' }, wire(a, c), wire(a, extra)]);
  const original = board.graph();
  const plan = reviewPrototype(board, first.id, [extra.id]);
  const layout = plan.groups.find((g) => g.indices.some((i) => plan.changes[i].field === 'Screen'))!;
  const title = plan.groups.find((g) => g.indices.some((i) => plan.changes[i].field === 'Title'))!;
  assert.ok(layout.indices.length >= 3);
  const existing = plan.apply({ groups: [title.id] });
  assert.equal(existing.length, 3);
  assert.equal(board.query({ kind: 'frame' }).length, 3);
  assert.equal(slot(first, 'title').text, 'Pick a route');
  assert.equal(children(first).filter((s) => s.kind === 'button').length, 1);
  board.undo();
  assert.deepEqual(board.graph(), original);
  const next = reviewPrototype(board, first.id, [extra.id]);
  const accepted = next.groups.find((g) => g.indices.some((i) => next.changes[i].field === 'Screen'))!;
  assert.equal(next.apply({ groups: [accepted.id] }).length, 4);
  const added = board.query({ kind: 'frame' }).find((f) => f.sourceNote === extra.id)!;
  assert.ok(children(first).some((s) => s.to === added.id));
  assert.equal(children(first).filter((s) => s.kind === 'button').length, 3);
  assert.equal(slot(first, 'title').text, a.text);
  assert.doesNotThrow(() => fromGraph(board.graph()));
  board.undo();
  assert.deepEqual(board.graph(), original);
  board.destroy();
});

test('selecting a removal also reflows the remaining stack without changing an unchecked title', () => {
  const { board, a, c, first, children, slot } = setup();
  const extra = { ...wire(a, c), text: 'Skip' };
  board.edit([extra]);
  reviewPrototype(board, first.id).apply();
  const kept = children(first).find((s) => s.kind === 'button' && s.text === 'Skip')!;
  const original = children(first).find((s) => s.kind === 'button' && s.id !== kept.id)!;
  board.edit([{ ...a, text: 'Only one route' }], [original.sourceWire!]);
  const before = board.graph(),
    plan = reviewPrototype(board, first.id);
  const removal = plan.groups.find((g) => g.indices.some((i) => plan.changes[i].after === undefined))!;
  assert.ok(removal);
  plan.apply({ groups: [removal.id] });
  assert.equal(slot(first, 'action').id, kept.id);
  assert.equal(slot(first, 'title').text, a.text);
  assert.equal(children(first).filter((s) => s.kind === 'button').length, 1);
  assert.equal(reviewPrototype(board, first.id).count, 1);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.destroy();
});

test('find changes by screen identity, visible values and field while isolating duplicate screen names', () => {
  const { board, first, second, a, b, slot } = setup();
  board.update(first.id, { text: 'Route' });
  board.update(second.id, { text: 'Route' });
  board.edit([
    { ...a, text: 'Visitor pass', fill: '#DC3257' },
    { ...b, text: 'Family pass' },
  ]);
  const before = board.graph();
  const plan = reviewPrototype(board, first.id);
  assert.deepEqual(
    plan.screens.map((s) => s.id),
    [first.id, second.id],
  );
  const changes = plan.findChanges({ query: 'ＲＯＵＴＥ   pass', frameId: second.id, field: 'Title' });
  assert.equal(changes.indices.length, 1);
  assert.equal(plan.changes[changes.indices[0]].after, 'Family pass');
  assert.equal(plan.findChanges({ query: 'route pass', field: 'Title' }).groups.length, 2);
  assert.equal(plan.findChanges({ query: 'Choose a route #dc3257' }).matches.length, 1);
  assert.deepEqual(plan.findChanges({ frameId: 'missing' }), { matches: [], indices: [], groups: [] });
  plan.apply({ groups: plan.findChanges({ query: 'missing' }).groups });
  assert.deepEqual(board.graph(), before);
  plan.apply({ groups: changes.groups });
  assert.equal(slot(second, 'title').text, 'Family pass');
  assert.equal(slot(first, 'title').text, a.text);
  assert.equal(slot(first, 'accent').fill, a.fill);
  assert.equal(reviewPrototype(board, first.id).count, 2);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.destroy();
});

test('finding a new screen includes dependent navigation and excludes separate changes', () => {
  const { board, a, c, extra, first, third, slot } = setup();
  board.edit([{ ...a, text: 'New start' }, wire(c, extra)]);
  const plan = reviewPrototype(board, first.id, [extra.id]);
  const added = plan.screens.find((s) => s.title.includes(extra.text))!;
  const result = plan.findChanges({ frameId: added.id, field: 'Screen' });
  assert.equal(result.matches.length, 1);
  assert.ok(result.indices.length > 1);
  assert.ok(result.indices.some((i) => plan.changes[i].field === 'Button'));
  const firstResult = structuredClone(result);
  result.indices.length = 0;
  result.groups.length = 0;
  plan.screens.length = 0;
  assert.deepEqual(plan.findChanges({ frameId: added.id, field: 'Screen' }), firstResult);
  const frames = plan.apply({ groups: firstResult.groups });
  assert.ok(frames.includes(added.id));
  assert.equal(slot(third, 'action').to, added.id);
  assert.equal(slot(first, 'title').text, a.text);
  assert.equal(reviewPrototype(board, first.id).count, 1);
  board.destroy();
});

test('hidden titles cannot match by content and kept results cannot be applied', () => {
  const { board, first, a, slot } = setup();
  board.update(slot(first, 'title').id, { hidden: true, text: 'Internal note' });
  board.update(a.id, { text: 'Replacement' });
  const before = board.graph(),
    plan = reviewPrototype(board, first.id);
  assert.equal(plan.findChanges({ query: 'Internal' }).matches.length, 0);
  assert.equal(plan.findChanges({ query: 'Replacement' }).matches.length, 0);
  const kept = plan.findChanges({ query: 'Hidden layer' });
  assert.equal(kept.matches.length, 1);
  assert.deepEqual(kept.groups, []);
  plan.apply({ groups: kept.groups });
  assert.deepEqual(board.graph(), before);
  board.destroy();
});
