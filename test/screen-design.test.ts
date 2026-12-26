import { reviewScreenStyles } from '../src/screen-styles';
import { reviewDesignLayers } from '../src/design-changes';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, wire, fromGraph, toGraph, type Shape } from '../src/model';
import { prototypeFromNotes, reviewPrototype } from '../src/storyboard';
import {
  screenDesign,
  linkedScreenDesign,
  editScreenLayout,
  editScreenAppearance,
  appearanceOverrides,
} from '../src/screen-design';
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

function linkedSample(layout = false) {
  const data = sample();
  const linked = { ...data.design, linked: true, ...(layout && { followLayout: true }) };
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

test('linked layout follows relative geometry across pages, keeps root placement and resets individual fields', () => {
  const { board, frame, frames, title, notes, find, layer, linked } = linkedSample(true);
  const f = frames[0],
    local = layer(0, title);
  assert.deepEqual(linkedScreenDesign(board.get().shapes, f.id), linked);
  const position = [f.x, f.y];
  board.update(local.id, { x: 92, height: 53, size: 35 });
  board.update(title.id, { x: 72, y: 151, width: 241, height: 65, angle: 0.18 });
  board.update(frame.id, { x: 714, y: 278, width: 415, height: 570 });
  assert.deepEqual([find(f.id).x, find(f.id).y], position);
  assert.deepEqual([find(f.id).width, find(f.id).height], [415, 570]);
  const copy = find(local.id);
  assert.deepEqual([copy.x, copy.y, copy.width, copy.height, copy.angle], [92, 151, 241, 53, 0.18]);
  assert.deepEqual(copy.layoutLink, { x: 92, height: 53 });
  assert.equal(copy.size, 35);
  assert.equal(copy.text, notes[0].text);
  assert.equal(layer(1, title).x, 72);
  const before = board.graph();
  assert.equal(editScreenLayout(board, f.id, 'reset', { layer: local.id, field: 'x' }), 1);
  assert.equal(find(local.id).x, 72);
  assert.equal(find(local.id).height, 53);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.equal(editScreenLayout(board, f.id, 'reset'), 1);
  assert.deepEqual(find(local.id).layoutLink, {});
  assert.equal(find(local.id).size, 35);
  assert.equal(find(local.id).height, 65);
  board.update(title.id, { y: 172 });
  assert.equal(find(local.id).y, 172);
  board.undo();
  assert.equal(find(local.id).y, 151);
  board.redo();
  assert.equal(find(local.id).y, 172);
  const saved = new Board(board.graph());
  assert.deepEqual(saved.graph(), board.graph());
  saved.destroy();
  board.destroy();
});
test('linked layout preserves pre-existing differences and freezes geometry independently of appearance', () => {
  const { board, frames, title, layer, find } = linkedSample();
  const f = frames[0],
    local = layer(0, title);
  board.update(local.id, { x: 18, width: 190 });
  assert.ok(editScreenLayout(board, f.id, 'link') > 0);
  assert.deepEqual(find(local.id).layoutLink, { x: 18, width: 190 });
  board.update(title.id, { x: 86, y: 110, width: 240, ink: '#256bb2' });
  assert.equal(find(local.id).x, 18);
  assert.equal(find(local.id).y, 110);
  assert.equal(layer(1, title).y, title.y);
  const before = board.graph();
  editScreenLayout(board, f.id, 'freeze');
  assert.equal(find(local.id).layoutLink, undefined);
  assert.equal(find(local.id).y, 110);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  board.update(title.id, { y: 177, ink: '#ff3344' });
  assert.equal(find(local.id).y, 110);
  assert.equal(find(local.id).ink, '#ff3344');
  assert.ok(editScreenLayout(board, f.id, 'link') > 0);
  assert.equal(find(local.id).y, 110);
  editScreenLayout(board, f.id, 'reset');
  assert.equal(find(local.id).y, 177);
  editScreenAppearance(board, f.id, 'detach');
  assert.equal(find(local.id).instanceOf, undefined);
  assert.equal(find(local.id).layoutLink, undefined);
  assert.equal(find(local.id).y, 177);
  board.destroy();
});
test('linked layout merges independent coordinates on two clients with a source resize on a third', () => {
  const { board, frames, title, layer, find } = linkedSample(true);
  const local = layer(0, title).id;
  const second = new Board(board.snapshot()),
    third = new Board(board.snapshot());
  board.update(local, { x: 57 });
  second.update(local, { y: 109 });
  third.update(title.id, { x: 68, y: 114, width: 216 });
  board.merge(second.snapshot());
  board.merge(third.snapshot());
  second.merge(board.snapshot());
  third.merge(board.snapshot());
  assert.deepEqual(board.graph(), second.graph());
  assert.deepEqual(board.graph(), third.graph());
  assert.deepEqual([find(local).x, find(local).y, find(local).width], [57, 109, 216]);
  board.undo();
  assert.deepEqual([find(local).x, find(local).y, find(local).width], [68, 109, 216]);
  board.redo();
  assert.equal(find(local).x, 57);
  const peer = new Board(board.snapshot());
  editScreenLayout(peer, frames[0].id, 'reset', { layer: local, field: 'x' });
  board.update(local, { angle: 0.1 });
  board.merge(peer.snapshot());
  peer.merge(board.snapshot());
  assert.deepEqual(peer.graph(), board.graph());
  assert.deepEqual(find(local).layoutLink, { y: 109, angle: 0.1 });
  board.destroy();
  second.destroy();
  third.destroy();
  peer.destroy();
});
test('linked layout resolves nested auto layout and preserves separate branch button positions', () => {
  const { board, items, frame, notes, design, title, button, small, sun } = sample();
  const edges = [wire(notes[0], notes[1]), wire(notes[0], notes[2])];
  const screens = prototypeFromNotes(notes, [...items, ...edges], {
    ...design,
    linked: true,
    followLayout: true,
  });
  board.edit([...edges, ...screens]);
  const entry = screens[0];
  const get = () => board.get().shapes;
  const buttons = () =>
    get()
      .filter((s) => s.parent === entry.id && s.kind === 'button')
      .sort((a, b) => a.y - b.y);
  board.update(button.id, { height: 41, y: 450 });
  assert.deepEqual(
    buttons().map((s) => s.y),
    [399, 450],
  );
  assert.equal(reviewPrototype(board, entry.id).count, 0);
  board.update(small.id, { layout: 'vertical', padding: 12 });
  const child = () => get().find((s) => s.instanceOf === sun.id)!;
  assert.equal(child().x, 12);
  assert.equal(child().y, 12);
  board.update(small.id, { padding: 18 });
  assert.equal(child().x, 18);
  assert.equal(child().y, 18);
  board.update(child().id, { x: 27 });
  board.update(small.id, { padding: 8 });
  assert.equal(child().x, 27);
  assert.equal(child().y, 8);
  board.update(frame.id, { x: 15 });
  assert.equal(child().x, 27);
  const saved = board.graph();
  const copy = new Board(board.snapshot());
  assert.deepEqual(copy.graph(), saved);
  copy.destroy();
  board.destroy();
});
test('linked layout strips authoring data for review, clipboard and playback and preserves it on page duplication', () => {
  const { board, frames, title, layer, find } = linkedSample(true);
  const id = layer(0, title).id;
  board.update(title.id, { x: 71 });
  board.update(id, { width: 234 });
  const playback = presentationDocument(board.get(), 'first', frames[0].id, 'flow');
  assert.doesNotMatch(JSON.stringify(toGraph(playback.data)), /layoutLink|instanceOf|storySlot/);
  assert.equal(playback.data.shapes.find((s) => s.kind === 'text' && s.text === 'Find a trail')?.x, 71);
  const pasted = pasteFragment(copyFragment(board.get().shapes, [frames[0].id]));
  assert.ok(pasted.every((s) => !s.instanceOf && !s.layoutLink));
  const page = duplicatePage(board, 'first');
  assert.equal(
    board.query({ page: page.id }).filter((s) => s.layoutLink && s.instanceOf === title.id).length,
    3,
  );
  const old = board.graph();
  deletePage(board, 'source');
  assert.equal(find(id).x, 71);
  assert.equal(find(id).width, 234);
  assert.equal(find(id).layoutLink, undefined);
  board.undo();
  assert.deepEqual(board.graph(), old);
  board.destroy();
});

test('linked layout survives a design detach racing with a peer adjusting one field', () => {
  const { board, frames, layer, title } = linkedSample(true);
  const second = new Board(board.snapshot());
  const id = layer(0, title).id;
  editScreenAppearance(board, frames[0].id, 'detach');
  second.update(id, { y: 333 });
  board.merge(second.snapshot());
  second.merge(board.snapshot());
  assert.deepEqual(board.graph(), second.graph());
  const saved = board.get().shapes.find((s) => s.id === id)!;
  assert.equal(saved.instanceOf, undefined);
  assert.equal(saved.layoutLink, undefined);
  const restored = new Board(board.snapshot());
  assert.deepEqual(restored.graph(), board.graph());
  restored.destroy();
  second.destroy();
  board.destroy();
});

test('design layer review previews additions across pages, strips behavior and applies once', () => {
  const { board, frame, frames, find } = linkedSample(true);
  const tag = shape('text', 40, 355, {
    name: 'Footer',
    text: 'Local group',
    width: 170,
    height: 28,
    parent: frame.id,
    page: 'source',
    to: frame.id,
  });
  const secret = shape('rect', 60, 345, { name: 'Offstage', parent: frame.id, page: 'source', hidden: true });
  board.edit([tag, secret]);
  const before = board.graph();
  const choose = frames.slice(0, 2).map((s) => s.id);
  const plan = reviewDesignLayers(board, choose);
  assert.equal(plan.selected.length, 2);
  assert.deepEqual(board.graph(), before);
  const preview = plan.preview(choose[0]);
  assert.equal(preview.after.length, preview.before.length + 1);
  const copy = preview.after.find((s) => s.instanceOf === tag.id)!;
  assert.equal(copy.text, tag.text);
  assert.equal(copy.to, undefined);
  assert.ok(copy.layoutLink);
  assert.doesNotMatch(JSON.stringify(preview), /Offstage/);
  copy.text = 'Changed externally';
  assert.equal(plan.apply(), 2);
  assert.equal(find(copy.id).text, tag.text);
  assert.equal(reviewDesignLayers(board, choose).changes.length, 0);
  assert.equal(reviewDesignLayers(board, [frames[2].id]).selected.length, 1);
  board.update(tag.id, { x: 22, size: 17 });
  assert.equal(find(copy.id).x, 22);
  assert.equal(find(copy.id).size, 17);
  board.undo();
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.equal(find(copy.id).text, tag.text);
  board.destroy();
});
test('design layer review preserves the displayed placement until a move into a nested frame is accepted', () => {
  const { board, frame, frames, small, sun, find } = linkedSample(true);
  const existing = board.get().shapes.filter((s) => s.instanceOf === sun.id);
  const before = existing.map((s) => s.id);
  board.update(sun.id, { x: 12, y: 15 });
  board.update(sun.id, { parent: frame.id, x: 140, y: 338 });
  assert.deepEqual(
    existing.map((s) => [find(s.id).x, find(s.id).y, find(s.id).parent]),
    existing.map((s) => [12, 15, s.parent]),
  );
  const snapshot = board.graph();
  const copy = new Board(snapshot);
  assert.deepEqual(copy.graph(), snapshot);
  const plan = reviewDesignLayers(copy, [frames[0].id, frames[1].id]);
  assert.equal(plan.changes.length, 2);
  assert.ok(plan.changes.every((c) => c.kind === 'move'));
  const shown = plan
    .preview(
      frames[0].id,
      plan.changes.map((c) => c.id),
    )
    .after.find((s) => s.id === before[0])!;
  assert.equal(shown.x, 140);
  assert.equal(shown.parent, frames[0].id);
  plan.apply(plan.changes.map((c) => c.id));
  const saved = copy.get().shapes.find((s) => s.id === before[0])!;
  assert.equal(saved.parent, frames[0].id);
  assert.deepEqual(saved.layoutLink, {});
  copy.update(sun.id, { x: 156 });
  assert.equal(copy.get().shapes.find((s) => s.id === before[0])?.x, 156);
  copy.undo();
  copy.undo();
  assert.deepEqual(copy.graph(), snapshot);
  copy.destroy();
  board.destroy();
});
test('design layer review requires explicit removal, allows keeping a local copy and protects referenced children', () => {
  const { board, frames, small, sun, find } = linkedSample(true);
  const copies = board.get().shapes.filter((s) => s.instanceOf === sun.id);
  const guarded = copies[2];
  const line = wire(guarded, frames[2]);
  board.edit([line]);
  board.edit([], [sun.id]);
  assert.ok(copies.every((c) => find(c.id).designChange === 'removed'));
  const before = board.graph();
  const ids = frames.map((s) => s.id);
  const plan = reviewDesignLayers(board, ids);
  assert.equal(plan.changes.length, 3);
  assert.equal(plan.selected.length, 0);
  assert.ok(plan.changes[2].blocked);
  assert.equal(plan.apply(), 0);
  assert.equal(plan.apply([plan.changes[0].id, plan.changes[2].id], [plan.changes[1].id]), 2);
  assert.equal(find(copies[0].id), undefined);
  assert.equal(find(copies[1].id).designChange, undefined);
  assert.equal(find(guarded.id).designChange, 'removed');
  assert.ok(find(line.id));
  assert.equal(reviewDesignLayers(board, ids).changes.length, 1);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.undo();
  assert.ok(find(sun.id));
  assert.equal(find(copies[0].id).instanceOf, sun.id);
  board.destroy();
});
test('design layer review marks potential overlap and overflow and blocks orphan children and stale commits', () => {
  const { board, frames, frame, title } = linkedSample(true);
  const section = shape('frame', 40, 202, {
    name: 'Details',
    page: 'source',
    parent: frame.id,
    width: 180,
    height: 88,
  });
  const label = shape('text', 5, 4, {
    name: 'Inside',
    text: 'Within',
    page: 'source',
    parent: section.id,
    width: 100,
    height: 32,
  });
  const outside = shape('ellipse', 360, 55, {
    name: 'Outside',
    page: 'source',
    parent: frame.id,
    width: 78,
    height: 40,
  });
  board.edit([section, label, outside]);
  const first = frames[0].id;
  const plan = reviewDesignLayers(board, [first]);
  const changes = plan.changes;
  const parent = changes.find((c) => c.label === 'Details')!;
  assert.match(parent.warning!, /Overlaps/);
  assert.equal(plan.selected.length, 0);
  const child = changes.find((c) => c.label === 'Inside')!;
  assert.equal(child.requires, parent.id);
  assert.match(changes.find((c) => c.label === 'Outside')!.warning!, /outside/);
  const original = board.graph();
  assert.throws(() => plan.apply([child.id]), /parent frame/);
  assert.deepEqual(board.graph(), original);
  const other = new Board(board.snapshot());
  other.update(title.id, { size: 35 });
  board.merge(other.snapshot());
  assert.throws(() => plan.apply([parent.id, child.id]), /board changed/);
  const refreshed = reviewDesignLayers(board, [first]);
  assert.equal(refreshed.apply(refreshed.changes.filter((s) => s.label !== 'Outside').map((s) => s.id)), 2);
  const copied = board.get().shapes.find((s) => s.instanceOf === label.id)!;
  assert.equal(board.get().shapes.find((s) => s.id === copied.parent)?.instanceOf, section.id);
  other.destroy();
  board.destroy();
});
test('design layer review never infers deletion from local artwork, protected roles or hidden layers', () => {
  const { board, frames, frame, title, button, find } = linkedSample(true);
  const local = shape('text', 40, 366, { text: 'My label', parent: frames[0].id });
  board.edit([local]);
  const ids = frames.map((s) => s.id);
  assert.equal(reviewDesignLayers(board, ids).changes.length, 0);
  board.edit([], [title.id, button.id]);
  const plan = reviewDesignLayers(board, ids);
  assert.equal(plan.changes.length, 6);
  assert.ok(plan.changes.every((s) => s.blocked));
  assert.equal(plan.apply(plan.changes.map((s) => s.id)), 0);
  assert.ok(find(local.id));
  const playback = presentationDocument(board.get(), 'first', frames[0].id, 'flow');
  assert.doesNotMatch(JSON.stringify(toGraph(playback.data)), /designChange|instanceOf|layoutLink/);
  const pasted = pasteFragment(copyFragment(board.get().shapes, [frames[0].id]));
  assert.ok(pasted.every((s) => !s.designChange));
  board.destroy();
});
test('a frame design lays out both actions to one screen and keeps their paint after renaming one', () => {
  const { board, notes, design, button } = sample();
  board.edit(
    ['Card', 'Cash'].map((text, i) => ({ ...wire(notes[0], notes[1]), text, id: 'pay' + i, z: 10 + i })),
  );
  const draft = prototypeFromNotes(notes, board.query(), design);
  board.edit(draft);
  const [first, second] = top(draft);
  const actions = () =>
    board
      .query({ parent: first.id })
      .filter((s) => s.kind === 'button')
      .sort((a, b) => a.y - b.y);
  assert.deepEqual(
    actions().map((s) => [s.text, s.to, s.fill]),
    [
      ['Card', second.id, button.fill],
      ['Cash', second.id, button.fill],
    ],
  );
  const [a, b] = actions();
  assert.ok(a.y + a.height <= b.y);
  board.update('pay1', { text: 'Pay later' });
  reviewPrototype(board, first.id).apply();
  assert.deepEqual(
    actions().map((s) => [s.id, s.text, s.y]),
    [
      [a.id, 'Card', a.y],
      [b.id, 'Pay later', b.y],
    ],
  );
  assert.deepEqual(reviewPrototype(board, first.id).changes, []);
});

test('reset one linked style then resume inheritance without losing content, layout or other local edits', () => {
  const { board, frames, layer, title, button, find } = linkedSample(true);
  const heading = layer(1, title),
    cta = layer(1, button),
    screen = frames[1].id;
  board.update(heading.id, { size: 26, ink: '#8c3450', opacity: 0.85, text: 'Custom trip', x: 64 });
  board.update(cta.id, { radius: 2 });
  const before = board.graph();
  assert.deepEqual(appearanceOverrides(find(heading.id)), ['size', 'ink', 'opacity']);
  assert.equal(editScreenAppearance(board, screen, 'reset', { layer: heading.id, field: 'size' }), 1);
  assert.equal(find(heading.id).size, title.size);
  assert.equal(find(heading.id).ink, '#8c3450');
  assert.equal(find(heading.id).text, 'Custom trip');
  assert.equal(find(heading.id).opacity, 0.85);
  assert.equal(find(heading.id).layoutLink?.x, 64);
  assert.equal(find(cta.id).radius, 2);
  assert.equal(find(cta.id).to, frames[2].id);
  const after = board.graph();
  assert.equal(editScreenAppearance(board, screen, 'reset', { layer: heading.id, field: 'size' }), 0);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
  const copy = new Board(after);
  copy.update(title.id, { size: 30, ink: '#123456' });
  const read = () => copy.get().shapes.find((s) => s.id === heading.id)!;
  assert.equal(read().size, 30);
  assert.equal(read().ink, '#8c3450');
  assert.equal(editScreenAppearance(copy, screen, 'reset', { layer: heading.id }), 1);
  assert.deepEqual(appearanceOverrides(read()), []);
  assert.equal(read().ink, '#123456');
  assert.equal(read().text, 'Custom trip');
  assert.equal(copy.get().shapes.find((s) => s.id === cta.id)?.radius, 2);
  copy.destroy();
  board.destroy();
});

test('appearance reset protects note roles and rejects unrelated, hidden, locked or invalid targets', () => {
  const { board, frames, title, band, count, layer, find } = linkedSample();
  const screen = frames[0].id,
    accent = layer(0, band),
    index = layer(0, count),
    heading = layer(0, title);
  board.update(heading.id, { size: 41 });
  board.update(accent.id, { radius: 8, locked: true });
  const before = board.graph();
  assert.deepEqual(appearanceOverrides(find(accent.id)), ['radius']);
  assert.deepEqual(appearanceOverrides(find(index.id)), []);
  assert.equal(editScreenAppearance(board, screen, 'reset', { layer: index.id, field: 'ink' }), 0);
  assert.throws(() =>
    editScreenAppearance(board, screen, 'reset', { layer: heading.id, field: 'text' as never }),
  );
  assert.throws(() => editScreenAppearance(board, screen, 'reset', { layer: layer(1, title).id }));
  assert.throws(() => editScreenAppearance(board, screen, 'reset', { layer: accent.id, field: 'radius' }));
  assert.throws(() => editScreenAppearance(board, screen, 'detach', { layer: heading.id }));
  assert.throws(() => editScreenAppearance(board, screen, 'reset'));
  assert.deepEqual(board.graph(), before);
  assert.equal(editScreenAppearance(board, screen, 'reset', { layer: heading.id, field: 'size' }), 1);
  board.update(accent.id, { locked: false });
  assert.equal(editScreenAppearance(board, screen, 'reset', { layer: accent.id, field: 'fill' }), 0);
  assert.equal(find(accent.id).fill, accent.fill);
  board.update(screen, { hidden: true });
  assert.throws(() => editScreenAppearance(board, screen, 'reset', { layer: accent.id }));
  board.destroy();
});

test('concurrent field reset merges with a remote design edit and a different local style override', () => {
  const { board, frames, title, layer, find } = linkedSample();
  const local = layer(0, title).id;
  board.update(local, { size: 29, bold: true });
  const peer = new Board(board.snapshot());
  editScreenAppearance(board, frames[0].id, 'reset', { layer: local, field: 'size' });
  peer.update(title.id, { size: 24, ink: '#003355' });
  peer.update(local, { opacity: 0.75 });
  board.merge(peer.snapshot());
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.equal(find(local).size, 24);
  assert.equal(find(local).opacity, 0.75);
  assert.equal(find(local).bold, true);
  board.undo();
  assert.equal(find(local).size, 29);
  assert.equal(find(local).opacity, 0.75);
  assert.equal(find(title.id).size, 24);
  board.destroy();
  peer.destroy();
});

test('screen style review compares across the design and commits only checked overrides in one undo', () => {
  const { board, frames, frame, title, button, layer, find } = linkedSample(true);
  const a = layer(0, title).id,
    b = layer(1, title).id,
    c = layer(2, button).id;
  board.update(a, { size: 21, opacity: 0.8, text: 'Local text', x: 85 });
  board.update(b, { size: 24, ink: '#613456' });
  board.update(c, { radius: 8 });
  const before = board.graph();
  const plan = reviewScreenStyles(board, frames[1].id);
  assert.deepEqual(plan.changes, reviewScreenStyles(board, frame.id).changes);
  assert.equal(plan.changes.length, 5);
  const chosen = plan.changes.filter((r) => r.field === 'size' || r.field === 'opacity').map((r) => r.id);
  const preview = plan.preview(frames[0].id, chosen);
  assert.equal(preview.before.find((s) => s.id === a)!.size, 21);
  assert.equal(preview.after.find((s) => s.id === a)!.size, 32);
  assert.equal(preview.after.find((s) => s.id === a)!.opacity, undefined);
  assert.equal(
    preview.after.some((s) => s.id === b),
    false,
  );
  assert.deepEqual(board.graph(), before);
  assert.equal(plan.apply([]), 0);
  assert.equal(plan.apply([...chosen, ...chosen]), 2);
  assert.equal(find(a).text, 'Local text');
  assert.equal(find(a).x, 85);
  assert.equal(find(a).size, 32);
  assert.equal(find(a).opacity, undefined);
  assert.equal(find(b).size, 32);
  assert.equal(find(b).ink, '#613456');
  assert.equal(find(c).radius, 8);
  const after = board.graph();
  assert.deepEqual(before.relations, after.relations);
  assert.throws(() => plan.apply(chosen), /changed/);
  assert.deepEqual(new Board(after).graph(), after);
  board.undo();
  assert.deepEqual(board.graph(), before);
  board.redo();
  assert.deepEqual(board.graph(), after);
  board.update(title.id, { size: 34 });
  assert.equal(find(a).size, 34);
  assert.equal(find(b).size, 34);
  board.destroy();
});

test('style review rejects blocked and forged rows atomically, hides hidden copies and preserves generated colors', () => {
  const { board, frames, frame, title, band, count, layer, find } = linkedSample();
  const a = layer(0, title).id,
    b = layer(1, title).id,
    c = layer(2, title).id;
  board.update(a, { size: 26 });
  board.update(b, { size: 20 });
  board.update(c, { size: 16 });
  board.update(frames[1].id, { locked: true });
  board.update(frames[2].id, { hidden: true });
  const before = board.graph();
  const plan = reviewScreenStyles(board, frame.id);
  assert.equal(plan.screens.length, 2);
  assert.equal(plan.changes.length, 2);
  assert.deepEqual(
    plan.changes.map((c) => c.field),
    ['size', 'size'],
  );
  const blocked = plan.changes.find((r) => r.layer === b)!;
  const open = plan.changes.find((r) => r.layer === a)!;
  assert.equal(blocked.blocked, 'Locked');
  for (const invalid of [
    blocked.id,
    c + ':size',
    a + ':text',
    layer(0, band).id + ':fill',
    layer(0, count).id + ':ink',
  ]) {
    assert.throws(() => plan.apply([open.id, invalid]), /available/);
  }
  assert.throws(() => plan.preview(frame.id, []), /linked screen/);
  assert.throws(() => reviewScreenStyles(board, frames[2].id));
  assert.deepEqual(board.graph(), before);
  assert.equal(plan.apply([open.id]), 1);
  assert.equal(find(b).size, 20);
  assert.equal(find(c).size, 16);
  board.destroy();
});

test('style review resolves named paint in each screen and resets nested copies without changing other fields', () => {
  const { board, frames, frame, title, sun, layer, find } = linkedSample();
  board.saveColor('Text', '#152e35', [title.id], 'headline');
  const mode = board.createColorMode('Gold', [frames[1].id]);
  board.setModeColor(mode, 'headline', '#DE9821');
  const a = layer(0, title).id,
    b = layer(1, title).id;
  board.update(a, { ink: '#555555' });
  board.update(b, { ink: '#555555' });
  const nested = board.get().shapes.find((s) => s.instanceOf === sun.id)!;
  board.update(nested.id, { opacity: 0.4 });
  const plan = reviewScreenStyles(board, frame.id);
  assert.equal(plan.changes.length, 3);
  assert.equal(plan.changes.find((c) => c.layer === b)!.design, '#DE9821');
  const ids = plan.changes.map((c) => c.id);
  assert.equal(plan.preview(frames[1].id, ids).after.find((s) => s.id === b)!.ink, '#DE9821');
  assert.equal(plan.apply(ids), 3);
  assert.equal(find(b).ink, '#DE9821');
  assert.equal(find(a).ink, '#152e35');
  assert.equal(find(nested.id).opacity, undefined);
  assert.deepEqual(reviewScreenStyles(board, frame.id).changes, []);
  board.destroy();
});

test('a peer edit invalidates the style plan and a refreshed reset merges with a separate local field', () => {
  const { board, frames, title, layer, find } = linkedSample();
  const a = layer(0, title).id,
    b = layer(1, title).id;
  board.update(a, { size: 25 });
  board.update(b, { size: 21 });
  const peer = new Board(board.snapshot());
  const stale = reviewScreenStyles(board, frames[0].id);
  peer.update(b, { locked: true });
  peer.update(title.id, { size: 36 });
  board.merge(peer.snapshot());
  assert.throws(() => stale.apply(stale.changes.map((c) => c.id)), /changed/);
  const current = reviewScreenStyles(board, frames[0].id);
  peer.update(a, { opacity: 0.7 });
  assert.equal(current.apply(current.changes.filter((c) => !c.blocked).map((c) => c.id)), 1);
  board.merge(peer.snapshot());
  peer.merge(board.snapshot());
  assert.deepEqual(board.graph(), peer.graph());
  assert.equal(find(a).size, 36);
  assert.equal(find(a).opacity, 0.7);
  assert.equal(find(b).size, 21);
  board.undo();
  assert.equal(find(a).size, 25);
  assert.equal(find(a).opacity, 0.7);
  peer.destroy();
  board.destroy();
});
