import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  Board,
  firstSheet,
  fromGraph,
  reviewDocument,
  shape,
  toGraph,
  wire,
  type DocumentData,
} from '../src/model';
import { presentationDocument, prototypeFlow } from '../src/presentation';
import { projectScene } from '../src/projection';

test('presentation keeps nested geometry, hotspots, in-frame wires and the selected start', () => {
  const a = shape('frame', 0, 0, { text: 'First', id: 'private-frame' });
  const b = shape('frame', 400, 0, { text: 'Second' });
  const sub = shape('frame', 8, 8, { parent: b.id, layout: 'vertical' });
  const label = shape('text', 20, 8, { parent: sub.id, text: 'Ticket' });
  const done = shape('button', 0, 0, { parent: sub.id, text: 'Done', interaction: { action: 'close' } });
  const go = shape('button', 0, 0, {
    parent: a.id,
    text: 'Open',
    to: label.id,
    interaction: { action: 'overlay', position: 'bottom' },
  });
  const all = [a, b, sub, label, done, go, wire(label, done), wire(go, done)];
  const data = new Board({ version: 1, title: 'Private board', shapes: all }).get();
  const result = presentationDocument(data, 'first', sub.id);
  const items = fromGraph(JSON.parse(JSON.stringify(toGraph(result.data)))).shapes;
  assert.equal(items.find((s) => s.id === result.initial)?.text, 'Second');
  assert.equal(items.find((s) => s.text === 'Open')?.to, items.find((s) => s.text === 'Ticket')?.id);
  assert.equal(items.find((s) => s.text === 'Open')?.interaction?.action, 'overlay');
  assert.equal(items.find((s) => s.text === 'Done')?.interaction?.action, 'close');
  assert.equal(items.filter((s) => s.kind === 'wire').length, 1);
  assert.equal(
    projectScene(items).find((s) => s.text === 'Ticket')?.x,
    projectScene(data.shapes).find((s) => s.text === 'Ticket')?.x,
  );
  assert.doesNotMatch(JSON.stringify(result), /private/i);
});

test('presentation removes hidden subtrees, outside notes, widget details, source names and unused pages', () => {
  const page = 'secret-page';
  const frame = shape('frame', 0, 0, { page, name: 'secret name', text: 'Start' });
  const hidden = shape('frame', 0, 0, { page, parent: frame.id, text: 'secret hidden', hidden: true });
  const child = shape('text', 0, 0, { page, parent: hidden.id, text: 'secret child' });
  const sticky = shape('note', 0, 0, { page, text: 'secret sticky' });
  const button = shape('button', 10, 10, { page, parent: frame.id, to: sticky.id, text: 'Next' });
  const embed = shape('embed', 12, 12, {
    page,
    parent: frame.id,
    text: 'Fallback',
    props: { note: 'secret metadata' },
    component: 'secret-widget',
    group: 'secret-group',
  });
  const data: DocumentData = {
    version: 1,
    title: 'secret title',
    pages: [firstSheet, { id: page, name: 'secret details' }],
    styles: [{ id: 'secret-style', name: 'secret palette', fill: '#abcdef' }],
    shapes: [
      frame,
      hidden,
      child,
      sticky,
      button,
      embed,
      wire(child, button),
      shape('frame', 0, 0, { text: 'secret other page' }),
      shape('comment', 0, 0, { page, text: 'secret comment' }),
    ],
  };
  const before = JSON.stringify(toGraph(data));
  const result = presentationDocument(data, page);
  assert.deepEqual(
    result.data.shapes.map((s) => s.text),
    ['Start', 'Next', 'Fallback'],
  );
  assert.doesNotMatch(JSON.stringify(toGraph(result.data)), /secret|instanceOf|props|component/);
  assert.equal(result.data.shapes[1].to, undefined);
  assert.ok(JSON.stringify(toGraph(reviewDocument(data))).includes('secret sticky'));
  assert.equal(JSON.stringify(toGraph(data)), before);
  assert.throws(() => presentationDocument(data, 'missing'), /visible frames/);
});

test('a presentation keeps resolved colors without sending alternate palette values', () => {
  const frame = shape('frame', 0, 0);
  const label = shape('text', 20, 20, { text: 'Sky', parent: frame.id });
  const board = new Board({ version: 1, title: 'Themes', shapes: [frame, label] });
  const style = board.saveColor('secret palette', '#123789', [label.id]);
  const night = board.createColorMode('secret mode', [frame.id]);
  board.setModeColor(night, style, '#aabbcc');
  const graph = toGraph(presentationDocument(board.get()).data);
  assert.equal(fromGraph(graph).shapes.find((s) => s.text === 'Sky')?.ink, '#aabbcc');
  assert.doesNotMatch(JSON.stringify(graph), /secret|123789|colorMode/);
});

test('traversal follows nested hotspots, overlay swaps and cycles but ignores wires, hidden descendants and other frames', () => {
  const page = 'tickets';
  const frame = (id: string) => shape('frame', 0, 0, { id, page, text: id });
  const nested = shape('frame', 10, 20, { page, id: 'nested', parent: 'first' });
  const data: DocumentData = {
    version: 1,
    title: 'Studio',
    pages: [firstSheet, { id: page, name: 'Tickets' }],
    shapes: [
      { ...frame('first'), flowName: 'Passenger route' },
      nested,
      frame('ticket'),
      frame('sheet'),
      frame('info'),
      { ...frame('crew'), flowName: 'Private route' },
      { ...frame('hidden'), hidden: true, parent: 'first' },
      shape('button', 0, 0, { page, parent: 'nested', to: 'sheet', interaction: { action: 'overlay' } }),
      shape('button', 0, 0, { page, parent: 'sheet', to: 'info', interaction: { action: 'swap' } }),
      shape('button', 0, 0, { page, parent: 'info', to: 'row' }),
      shape('text', 0, 0, { page, parent: 'ticket', id: 'row', text: 'Row 1' }),
      shape('button', 0, 0, { page, parent: 'ticket', to: 'first' }),
      shape('button', 0, 0, { page, parent: 'hidden', to: 'crew', text: 'Do not export' }),
      shape('button', 0, 0, { page, parent: 'first', hidden: true, to: 'crew' }),
      shape('button', 0, 0, { page, parent: 'first', to: 'note' }),
      shape('note', 0, 0, { page, id: 'note', text: 'Off-stage', to: 'crew' }),
      wire(frame('first'), frame('crew')),
    ],
  };
  const before = JSON.stringify(toGraph(data));
  const flow = prototypeFlow(data.shapes, 'first')!;
  assert.deepEqual(
    flow.frames.map((f) => f.id),
    ['first', 'sheet', 'info', 'ticket'],
  );
  assert.deepEqual(
    flow.screens.map((f) => f.id),
    ['first', 'ticket'],
  );
  const part = presentationDocument(data, page, 'first', 'flow');
  assert.equal(part.flowOnly, true);
  const graph = toGraph(part.data);
  assert.doesNotMatch(JSON.stringify(graph), /crew|Private|Passenger|Do not export|Off-stage|flowName/);
  const copy = fromGraph(JSON.parse(JSON.stringify(graph)));
  assert.deepEqual(
    prototypeFlow(copy.shapes, part.initial!)?.screens.map((f) => f.text),
    ['first', 'ticket'],
  );
  assert.equal(JSON.stringify(toGraph(data)), before);
  for (const id of ['hidden', 'nested', 'note', 'missing', undefined]) {
    assert.throws(() => presentationDocument(data, page, id, 'flow'), /starting frame/);
  }
  assert.throws(() => presentationDocument(data, 'first', 'first', 'flow'), /starting frame/);
  const full = presentationDocument(data, page, 'first');
  assert.ok(full.data.shapes.some((s) => s.text === 'crew'));
  assert.equal(full.flowOnly, undefined);
});

test('named starts are typed, merge with remote edits and can be undone without losing the frame', () => {
  const frame = shape('frame', 0, 0);
  const note = shape('note', 0, 0);
  const a = new Board({ version: 1, title: 'Test', shapes: [frame, note] }),
    b = new Board(a.snapshot());
  const before = a.graph();
  for (const flowName of [' ', 'x'.repeat(81), 'line\nbreak', ' Untrimmed'])
    assert.throws(() => a.update(frame.id, { flowName }));
  assert.throws(() => a.update(note.id, { flowName: 'Wrong type' }));
  assert.deepEqual(a.graph(), before);
  a.update(frame.id, { flowName: '航线' });
  b.update(frame.id, { x: 84 });
  const left = a.snapshot(),
    right = b.snapshot();
  a.merge(right);
  b.merge(left);
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(b.query({ kind: 'frame' })[0].flowName, '航线');
  assert.equal(new Board(a.graph()).query({ kind: 'frame' })[0].flowName, '航线');
  a.undo();
  b.merge(a.snapshot());
  assert.equal(b.query({ kind: 'frame' })[0].flowName, undefined);
  assert.equal(b.query({ kind: 'frame' })[0].x, 84);
});

test('a screen reached both through a link and as a sheet stays keyboard navigable', () => {
  const source = shape('frame', 0, 0),
    target = shape('frame', 400, 0);
  const open = shape('button', 0, 0, {
    parent: source.id,
    to: target.id,
    interaction: { action: 'overlay' },
  });
  const nav = shape('button', 0, 80, { parent: source.id, to: target.id });
  const flow = prototypeFlow([source, target, open, nav], source.id)!;
  assert.equal(flow.frames.length, 2);
  assert.equal(flow.screens.length, 2);
});
