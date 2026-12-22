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
import { presentationDocument } from '../src/presentation';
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
