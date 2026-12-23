import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, fromGraph, toGraph, type Shape } from '../src/model';
import { prototypeFromNotes, reviewPrototype } from '../src/storyboard';
import { screenDesign, linkedScreenDesign, editScreenAppearance } from '../src/screen-design';
import { projectScene } from '../src/projection';
import { prototypeFlow, presentationDocument } from '../src/presentation';
import { copyFragment, pasteFragment } from '../src/fragment';
import { duplicatePage, deletePage } from '../src/pages';
function sample() {
  const notes = ['Find a trail', 'Choose a date', 'Pay now', 'View receipt'].map((text, i) =>
    shape('note', i * 240, 0, {
      id: 'idea-' + i,
      text,
      fill: ['#aeeace', '#c9ddff', '#ffc098', '#ddcafa'][i],
    }),
  );
  const frame = shape('frame', 240, 130, {
    page: 'source',
    width: 384,
    height: 540,
    radius: 14,
    flowName: 'Template',
    text: 'Poster',
  });
  const child = { page: 'source', parent: frame.id };
  const title = shape('text', 40, 196, {
    ...child,
    width: 290,
    text: 'Title here',
    font: 'Georgia',
    size: 32,
    marks: [{ format: 'bold', start: 0, end: 5 }],
  });
  const button = shape('button', 28, 460, {
    ...child,
    text: 'Click',
    to: frame.id,
    name: 'CTA',
    width: 328,
    height: 52,
    fill: '#165a42',
    radius: 26,
  });
  const band = shape('rect', 12, 12, { ...child, width: 360, height: 160, fill: '#dd3344' });
  const count = shape('text', 24, 32, { ...child, width: 80, text: '01', size: 17 });
  const small = shape('frame', 260, 55, { ...child, width: 90, height: 60 });
  const sun = shape('ellipse', 8, 6, {
    page: 'source',
    parent: small.id,
    width: 27,
    height: 27,
    fill: '#ff8448',
  });
  const badge = shape('text', 31, 255, { ...child, text: 'Ridge Club', size: 13 });
  const secondary = shape('button', 12, 300, { ...child, text: 'Do not copy this control' });
  const labels = shape('text', 0, 0, { ...child, text: 'Private draft', hidden: true });
  const source = [frame, title, button, band, count, small, sun, badge, secondary, labels];
  const items = [...notes, ...source];
  const design = { frame: frame.id, title: title.id, action: button.id, accent: band.id, index: count.id };
  const board = new Board({
    version: 1,
    title: 'Trips',
    pages: [
      { id: 'first', name: 'Workshop' },
      { id: 'source', name: 'Design' },
    ],
    shapes: items,
  });
  return { board, items, notes, frame, title, button, band, count, small, sun, source, design, secondary };
}
const top = (shapes: Shape[]) => shapes.filter((s) => s.kind === 'frame' && !s.parent);
test('screen design maps selected fields on a different page and remaps children, navigation and groups', () => {
  const { board, notes, items, frame, title, button, design } = sample();
  const before = board.graph();
  assert.deepEqual(screenDesign(items, frame.id), { frame: frame.id, title: title.id, action: button.id });
  const generated = prototypeFromNotes(notes, items, design);
  assert.deepEqual(board.graph(), before);
  const frames = top(generated);
  assert.equal(frames.length, 4);
  assert.equal(new Set(generated.map((s) => s.id)).size, generated.length);
  assert.ok(generated.every((s) => !s.page));
  assert.doesNotMatch(
    JSON.stringify(generated),
    /Private draft|Do not copy this control|Title here|Template/,
  );
  for (const [i, f] of frames.entries()) {
    assert.equal(f.width, 384);
    assert.equal(f.height, 540);
    assert.equal(f.radius, 14);
    assert.equal(f.sourceNote, notes[i].id);
    if (i) assert.equal(f.x - frames[i - 1].x, 472);
    const kids = generated.filter((s) => s.parent === f.id);
    const slot = (role: string) => kids.find((s) => s.storySlot?.role === role)!;
    assert.equal(slot('title').text, notes[i].text);
    assert.equal(slot('title').font, 'Georgia');
    assert.equal(slot('title').marks, undefined);
    assert.equal(slot('action').fill, button.fill);
    assert.equal(slot('action').to, frames[(i + 1) % 4].id);
    assert.equal(slot('accent').fill, notes[i].fill);
    assert.equal(slot('index').text, '0' + (i + 1));
    const nested = kids.find((s) => s.kind === 'frame')!;
    const sun = generated.find((s) => s.parent === nested.id)!;
    assert.equal(sun.x, 8);
    assert.equal(projectScene(generated).find((s) => s.id === sun.id)!.x, f.x + nested.x + 8);
  }
  board.edit(generated);
  const flow = presentationDocument(board.get(), 'first', frames[0].id, 'flow');
  assert.doesNotMatch(
    JSON.stringify(toGraph(flow.data)),
    /Private draft|Title here|storySlot|sourceNote|Template|Click/,
  );
  assert.equal(top(flow.data.shapes).length, 4);
  assert.equal(reviewPrototype(board, frames[0].id).count, 0);
  const after = board.graph();
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
  const reopened = new Board(fromGraph(after));
  assert.deepEqual(reopened.graph(), after);
  reopened.destroy();
  board.destroy();
});
test('designed actions survive additional notes, keep identity and follow future edits after undo and reload', () => {
  const { board, notes, items, design } = sample();
  const generated = prototypeFromNotes(notes.slice(0, 3), items, design);
  board.edit(generated);
  const frames = top(generated),
    entry = frames[0].id;
  const restart = generated.find((s) => s.kind === 'button' && s.parent === frames[2].id)!;
  const before = board.graph();
  const update = reviewPrototype(board, entry, [notes[3].id], design);
  assert.deepEqual(board.graph(), before);
  assert.equal(update.frames.length, 4);
  assert.equal(top(update.additions).length, 1);
  assert.equal(top(update.additions)[0].width, 384);
  update.additions[0].text = 'Changed the preview';
  update.apply();
  const saved = board.get().shapes.find((s) => s.id === restart.id)!;
  assert.equal(saved.to, update.frames[3]);
  assert.equal(saved.fill, restart.fill);
  assert.equal(saved.storySlot?.value, notes[3].text);
  assert.equal(prototypeFlow(board.get().shapes, entry)?.screens.length, 4);
  assert.doesNotMatch(JSON.stringify(board.graph()), /Changed the preview/);
  assert.equal(reviewPrototype(board, entry).count, 0);
  const after = board.graph();
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
  const copy = new Board(board.snapshot());
  copy.update(notes[3].id, { text: 'Show my receipt' });
  const next = reviewPrototype(copy, entry);
  assert.equal(next.count, 2);
  next.apply();
  assert.equal(copy.get().shapes.find((s) => s.id === restart.id)?.text, 'Show my receipt');
  copy.update(restart.id, { to: frames[0].id });
  assert.equal(copy.get().shapes.find((s) => s.id === restart.id)?.storySlot, undefined);
  copy.destroy();
  board.destroy();
});
test('templates keep static layers, preserve manual changes and do not require accent or number roles', () => {
  const { board, notes, items, frame } = sample();
  const generated = prototypeFromNotes(notes, items, screenDesign(items, frame.id));
  board.edit(generated);
  const entry = generated[0].id,
    first = generated.find((s) => s.storySlot?.role === 'title')!;
  assert.deepEqual(reviewPrototype(board, entry).changes, []);
  board.update(first.id, { text: 'Edited by hand' });
  board.update(notes[0].id, { text: 'New workshop title', fill: '#ff0033' });
  const preview = reviewPrototype(board, entry);
  assert.equal(preview.count, 0);
  assert.equal(preview.changes.length, 1);
  preview.apply();
  assert.equal(board.get().shapes.find((s) => s.id === first.id)?.text, 'Edited by hand');
  const pasted = pasteFragment(copyFragment(board.get().shapes, [entry]));
  assert.ok(pasted.every((s) => !s.sourceNote && !s.storyRoot && !s.storySlot));
  const duplicate = duplicatePage(board, 'first');
  const copy = board.query({ page: duplicate.id });
  const root = copy.find((s) => s.flowName)!;
  assert.equal(reviewPrototype(board, root.id).count, 0);
  board.destroy();
});
test('branch placement respects space and refuses a conflicting or invisible design before writing', () => {
  const { board, notes, items, design, title, button, frame, small } = sample();
  const before = board.graph();
  const flow = [...items, wire(notes[0], notes[1]), wire(notes[0], notes[2])];
  const result = prototypeFromNotes(notes, flow, design);
  const actions = result.filter((s) => s.parent === result[0].id && s.kind === 'button');
  assert.equal(actions.length, 2);
  assert.equal(actions[1].y - actions[0].y, button.height + 10);
  assert.equal(actions[0].to, result[1].id);
  assert.equal(actions[1].to, result[2].id);
  for (const bad of [
    { ...design, title: button.id },
    { ...design, index: title.id },
    { ...design, frame: small.id },
    { ...design, action: 'other' },
    { ...design, accent: title.id },
  ]) {
    assert.throws(() => prototypeFromNotes(notes, items, bad));
  }
  const blocked = [
    ...flow,
    shape('text', 30, 400, { parent: frame.id, page: 'source', text: 'Other content' }),
  ];
  assert.throws(() => prototypeFromNotes(notes, blocked, design), /space/);
  assert.throws(() =>
    prototypeFromNotes(
      notes,
      flow.map((s) => (s.id === frame.id ? { ...s, hidden: true } : s)),
      design,
    ),
  );
  assert.deepEqual(board.graph(), before);
  board.destroy();
});

test('screen design keeps internal wires relative and drops hidden, external and secondary endpoints', () => {
  const { board, notes, items, design, title, band, small, sun, secondary } = sample();
  const inside = { ...wire(title, band), waypoints: [[15, -20] as [number, number]] };
  const outside = shape('text', 800, 240, { page: 'source', text: 'Outside' });
  const generated = prototypeFromNotes(
    notes,
    [
      ...items.map((s) => (s.id === small.id ? { ...s, hidden: true } : s)),
      outside,
      inside,
      wire(title, outside),
      wire(title, sun),
      wire(secondary, title),
    ],
    design,
  );
  const links = generated.filter((s) => s.kind === 'wire');
  assert.equal(links.length, notes.length);
  for (const line of links) {
    const source = generated.find((s) => s.id === line.from)!;
    const target = generated.find((s) => s.id === line.to)!;
    assert.equal(source.storySlot?.role, 'title');
    assert.equal(target.storySlot?.role, 'accent');
    assert.equal(source.parent, target.parent);
    assert.deepEqual(line.waypoints, inside.waypoints);
    assert.equal(line.page, notes[0].page);
  }
  assert.ok(!generated.some((s) => s.kind === 'ellipse' || s.text === 'Outside'));
  board.edit(generated);
  assert.deepEqual(toGraph(fromGraph(board.graph())), board.graph());
  board.destroy();
});

test('screen design respects the custom headline size, existing navigation and a manually edited action', () => {
  const { board, items, notes, design, title } = sample();
  const generated = prototypeFromNotes(
    notes.slice(0, 3),
    items.map((s) => (s.id === title.id ? { ...s, size: 26 } : s)),
    design,
  );
  board.edit(generated);
  const frames = top(generated);
  const action = generated.find((s) => s.parent === frames[2].id && s.kind === 'button')!;
  const heading = generated.find((s) => s.parent === frames[0].id && s.storySlot?.role === 'title')!;
  board.update(action.id, { text: 'Return to trip planner' });
  board.update(notes[0].id, { text: 'Choose a trail in the mountains with your guide' });
  const plan = reviewPrototype(board, frames[0].id, [notes[3].id], design);
  assert.ok(plan.changes.some((c) => c.field === 'Navigation' && c.kept));
  plan.apply();
  const saved = board.get().shapes;
  assert.equal(saved.find((s) => s.id === heading.id)?.size, 26);
  assert.equal(saved.find((s) => s.id === action.id)?.text, 'Return to trip planner');
  assert.equal(saved.find((s) => s.id === action.id)?.to, frames[0].id);
  board.destroy();
});

function linkedSample() {
  const data = sample();
  const linked = { ...data.design, linked: true };
  const screens = prototypeFromNotes(data.notes.slice(0, 3), data.items, linked);
  data.board.edit(screens);
  const frames = top(screens);
  const layer = (i: number, original: Shape) =>
    data.board.get().shapes.find((s) => s.parent === frames[i].id && s.instanceOf === original.id)!;
  const find = (id: string) => data.board.get().shapes.find((s) => s.id === id)!;
  return { ...data, linked, frames, layer, find };
}

test('linked screen appearance follows original artwork while preserving each note, label, position and destination', () => {
  const { board, notes, frame, frames, title, button, band, count, layer, find, linked } = linkedSample();
  assert.deepEqual(linkedScreenDesign(board.get().shapes, frames[1].id), linked);
  const changedHeading = layer(0, title);
  board.update(changedHeading.id, { size: 41, x: 44, text: 'A custom trip' });
  const before = board.graph();
  board.edit([
    { ...find(frame.id), fill: '#edfafa', radius: 24, text: 'New design' },
    {
      ...find(title.id),
      text: 'Example only',
      marks: undefined,
      size: 30,
      font: 'Helvetica',
      ink: '#23559d',
      x: 200,
    },
    { ...find(button.id), text: 'Example button', fill: '#923dde', radius: 8 },
    { ...find(band.id), fill: '#ffaacc', radius: 18 },
    { ...find(count.id), ink: '#aa1345', size: 24 },
  ]);
  assert.equal(layer(0, title).size, 41);
  assert.equal(layer(0, title).x, 44);
  assert.equal(layer(0, title).text, 'A custom trip');
  assert.equal(layer(0, title).font, 'Helvetica');
  for (const [i, f] of frames.entries()) {
    assert.equal(find(f.id).radius, 24);
    assert.equal(find(f.id).text, f.text);
    assert.equal(layer(i, button).fill, '#923dde');
    assert.equal(layer(i, button).radius, 8);
    assert.equal(layer(i, button).to, frames[(i + 1) % 3].id);
    assert.equal(layer(i, count).ink, notes[i].ink);
    assert.equal(layer(i, count).size, 24);
    assert.equal(layer(i, band).fill, notes[i].fill);
    assert.equal(layer(i, band).radius, 18);
    assert.equal(layer(i, title).ink, '#23559d');
    if (i) {
      assert.equal(layer(i, title).size, 30);
      assert.equal(layer(i, title).x, title.x);
      assert.equal(layer(i, title).text, notes[i].text);
    }
  }
  const after = board.graph();
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
  const saved = new Board(fromGraph(after));
  assert.deepEqual(saved.graph(), after);
  saved.update(button.id, { fill: '#09675a' });
  assert.equal(saved.get().shapes.find((s) => s.id === layer(0, button).id)?.fill, '#09675a');
  const playback = presentationDocument(saved.get(), 'first', frames[0].id, 'flow');
  assert.doesNotMatch(
    JSON.stringify(toGraph(playback.data)),
    /instanceOf|storySlot|Example only|New design|Example button|overrides/,
  );
  saved.destroy();
  board.destroy();
});

test('linked screen resets or detaches in one undo step without touching custom text or other screens', () => {
  const { board, notes, frames, frame, title, button, layer, band, find } = linkedSample();
  const f = frames[0].id;
  board.update(layer(0, title).id, { size: 48, text: 'My trip' });
  board.update(layer(0, button).id, { radius: 3, text: 'Custom CTA' });
  board.update(f, { fill: '#bb44ee' });
  const before = board.graph();
  assert.equal(editScreenAppearance(board, f, 'reset'), 3);
  assert.equal(layer(0, title).text, 'My trip');
  assert.equal(layer(0, title).size, title.size);
  assert.equal(layer(0, button).text, 'Custom CTA');
  assert.equal(layer(0, button).radius, button.radius);
  assert.equal(layer(0, band).fill, notes[0].fill);
  assert.equal(find(f).text, 'Screen 01');
  assert.equal(find(f).fill, frame.fill);
  const cleared = board.graph();
  assert.equal(editScreenAppearance(board, f, 'reset'), 0);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), cleared);
  const saved = layer(0, button);
  assert.ok(editScreenAppearance(board, f, 'detach') >= 6);
  assert.equal(find(saved.id).instanceOf, undefined);
  assert.equal(find(saved.id).fill, button.fill);
  assert.equal(find(f).instanceOf, undefined);
  assert.equal(find(f).sourceNote, notes[0].id);
  assert.equal(linkedScreenDesign(board.get().shapes, f), undefined);
  board.undo();
  assert.deepEqual(board.graph(), cleared);
  board.redo();
  board.update(button.id, { radius: 17 });
  assert.equal(find(saved.id).radius, button.radius);
  assert.equal(layer(1, button).radius, 17);
  board.destroy();
});

test('linked screen updates local note fields and extends a flow while retaining links through a snapshot', () => {
  const { board, frames, button, title, band, count, notes, find, layer, linked } = linkedSample();
  board.update(notes[1].id, { text: 'Select a month', fill: '#66dd33', ink: '#123456' });
  const old = layer(2, button);
  const plan = reviewPrototype(board, frames[0].id, [notes[3].id], linked);
  assert.ok(plan.count >= 4);
  plan.apply();
  assert.equal(layer(1, title).text, 'Select a month');
  assert.equal(layer(1, band).fill, '#66dd33');
  assert.equal(layer(1, count).ink, '#123456');
  assert.equal(find(band.id).fill, band.fill);
  assert.equal(find(old.id).to, plan.frames[3]);
  assert.equal(find(old.id).text, notes[3].text);
  assert.equal(find(old.id).instanceOf, button.id);
  assert.deepEqual(linkedScreenDesign(board.get().shapes, plan.frames[3]), linked);
  const copy = new Board(board.snapshot());
  assert.equal(reviewPrototype(copy, plan.frames[3]).count, 0);
  assert.equal(prototypeFlow(copy.get().shapes, frames[0].id)?.screens.length, 4);
  copy.update(button.id, { radius: 4 });
  assert.equal(copy.get().shapes.filter((s) => s.instanceOf === button.id && s.radius === 4).length, 4);
  assert.throws(
    () =>
      prototypeFromNotes(notes, board.get().shapes, {
        ...screenDesign(board.get().shapes, frames[0].id)!,
        linked: true,
      }),
    /original/,
  );
  copy.destroy();
  board.destroy();
});

test('linked screen handles source removal, page duplication, protected layers and portable clipboard snapshots', () => {
  const { board, frames, title, button, frame, find, layer } = linkedSample();
  const first = frames[0].id;
  board.update(layer(0, title).id, { locked: true });
  const locked = board.graph();
  assert.throws(() => editScreenAppearance(board, first, 'detach'), /unlock/);
  assert.deepEqual(board.graph(), locked);
  board.undo();
  const page = duplicatePage(board, 'first');
  assert.equal(board.query({ page: page.id }).filter((s) => s.instanceOf === frame.id).length, 3);
  const detached = pasteFragment(copyFragment(board.get().shapes, [first]));
  assert.ok(detached.every((s) => !s.instanceOf && !s.storySlot));
  board.update(button.id, { radius: 7 });
  const frozen = layer(0, button);
  const before = board.graph();
  deletePage(board, 'source');
  assert.equal(find(frozen.id).radius, 7);
  assert.equal(find(frozen.id).instanceOf, undefined);
  assert.equal(find(first).instanceOf, undefined);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.destroy();
});

test('linked appearance merges a concurrent override with a source change and does not transmit a source label', () => {
  const { board, frames, title, button, layer, find } = linkedSample();
  const peer = new Board(board.snapshot());
  const local = layer(0, title).id;
  board.update(local, { size: 35 });
  peer.update(title.id, { size: 22, ink: '#123456', text: 'Private draft', marks: undefined });
  peer.update(button.id, { text: 'Draft action' });
  board.merge(peer.snapshot());
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.equal(find(local).size, 35);
  assert.equal(find(local).ink, '#123456');
  assert.equal(layer(1, title).size, 22);
  const payload = presentationDocument(board.get(), 'first', frames[0].id, 'flow');
  assert.doesNotMatch(
    JSON.stringify(toGraph(payload.data)),
    /Private draft|Draft action|instanceOf|storySlot|overrides/,
  );
  board.undo();
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.equal(find(local).size, 22);
  board.destroy();
  peer.destroy();
});
