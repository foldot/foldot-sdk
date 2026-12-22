import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, fromGraph, toGraph, type Shape } from '../src/model';
import { copyFragment, pasteFragment } from '../src/fragment';
import { reconnect } from '../src/vertices';
function fixture() {
  const screen = shape('frame', 0, 0);
  const panel = shape('frame', 500, 0);
  const trigger = shape('button', 40, 40, {
    parent: screen.id,
    to: panel.id,
    interaction: { action: 'overlay', position: 'right', dismissOutside: false },
  });
  const close = shape('button', 20, 20, { parent: panel.id, interaction: { action: 'close' } });
  const board = new Board({ version: 1, title: 'Demo', shapes: [screen, panel, trigger, close] });
  return { board, screen, panel, trigger, close };
}
test('prototype settings round-trip without duplicating the destination relation', () => {
  const { board, trigger, panel } = fixture();
  const graph = board.graph();
  const entity = graph.entities.find((e) => e.id === 'shape:' + trigger.id)!;
  assert.equal(entity.properties.to, undefined);
  assert.deepEqual(entity.properties.interaction, trigger.interaction);
  assert.equal(graph.relations.find((e) => e.kind === 'to')?.target, 'shape:' + panel.id);
  assert.deepEqual(toGraph(fromGraph(graph)), graph);
  assert.deepEqual(new Board(board.snapshot()).graph(), graph);
  for (const interaction of [
    { action: 'jump' },
    { action: 'close' },
    { action: 'swap', position: 'bad' },
    { action: 'overlay', dismissOutside: 1 },
    { action: 'overlay', custom: true },
    null,
  ]) {
    assert.throws(() => board.update(trigger.id, { interaction: interaction as Shape['interaction'] }));
  }
  assert.throws(() => board.update(trigger.id, { to: undefined, interaction: { action: 'overlay' } }));
  assert.deepEqual(board.graph(), graph);
  board.update(trigger.id, { to: undefined });
  assert.equal(board.query().find((v) => v.id === trigger.id)?.interaction, undefined);
  board.undo();
  assert.deepEqual(board.graph(), graph);
});
test('copy, reconnect and deletion preserve only valid prototype actions', () => {
  const { board, trigger, panel, screen, close } = fixture();
  const all = board.query();
  const single = copyFragment(all, [trigger.id]).shapes[0];
  assert.equal(single.to, undefined);
  assert.equal(single.interaction, undefined);
  const pasted = pasteFragment(copyFragment(all, [screen.id, panel.id]));
  const opener = pasted.find((s) => s.interaction?.action === 'overlay')!;
  assert.ok(opener.to && opener.to !== panel.id && pasted.some((s) => s.id === opener.to));
  assert.equal(pasted.find((s) => s.interaction?.action === 'close')?.parent, opener.to);
  const next = shape('rect', 2, 2, { parent: screen.id });
  const moved = reconnect([...all, next], trigger.id, 'start', next.id);
  assert.equal(moved[0].interaction, undefined);
  assert.deepEqual(moved[1].interaction, trigger.interaction);
  assert.deepEqual(reconnect(all, trigger.id, 'start', close.id), []);
  board.edit([], [panel.id, close.id]);
  assert.equal(board.query().find((s) => s.id === trigger.id)?.interaction, undefined);
  board.undo();
  assert.deepEqual(board.query().find((s) => s.id === trigger.id)?.interaction, trigger.interaction);
});
test('offline destination deletion and simultaneous overlay edits converge, undo restores settings', () => {
  const { board: a, trigger, panel, close } = fixture();
  const b = new Board(a.snapshot());
  a.edit([], [panel.id, close.id]);
  b.update(trigger.id, { interaction: { action: 'swap', position: 'left' } });
  const left = a.snapshot();
  a.merge(b.snapshot());
  b.merge(left);
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(b.query().find((s) => s.id === trigger.id)?.interaction, undefined);
  a.undo();
  b.merge(a.snapshot());
  assert.deepEqual(a.graph(), b.graph());
  assert.equal(b.query().find((s) => s.id === trigger.id)?.interaction?.action, 'swap');
});
test('relinking after a concurrent deletion does not revive a stale overlay', () => {
  const panel = shape('frame', 0, 0),
    trigger = shape('button', 0, 0);
  const a = new Board({ version: 1, title: 'Case', shapes: [panel, trigger] });
  const b = new Board(a.snapshot());
  a.edit([], [panel.id]);
  b.update(trigger.id, { to: panel.id, interaction: { action: 'overlay', position: 'left' } });
  b.merge(a.snapshot());
  const other = shape('frame', 900, 0);
  b.edit([other]);
  b.update(trigger.id, { to: other.id });
  const loaded = new Board(b.snapshot());
  assert.equal(loaded.query().find((s) => s.id === trigger.id)?.interaction, undefined);
  assert.deepEqual(loaded.graph(), b.graph());
});
test('playback sizing clamps the viewport without changing artwork and rejects invalid dimensions', async () => {
  const { playbackSize } = await import('../src/scroll-screen');
  const { board, screen, trigger } = fixture();
  board.update(screen.id, { viewportWidth: 180, viewportHeight: 285 });
  board.update(trigger.id, { fixedOnScroll: true });
  const graph = board.graph(),
    copy = new Board(graph);
  const frame = copy.query().find((s) => s.id === screen.id)!;
  assert.deepEqual(playbackSize(frame), { width: 180, height: 285 });
  assert.deepEqual(playbackSize({ ...frame, width: 75, height: 80 }), { width: 75, height: 80 });
  assert.equal(frame.height, screen.height);
  assert.equal(copy.query().find((s) => s.id === trigger.id)?.fixedOnScroll, true);
  for (const value of [-1, 0, Infinity, 1000001])
    assert.throws(() => board.update(screen.id, { viewportHeight: value }));
  assert.throws(() => board.update(trigger.id, { viewportWidth: 33 }));
  assert.deepEqual(board.graph(), graph);
});

import { presentationDocument, prototypeFlow } from '../src/presentation';
test('animated navigation stays a normal screen in a named flow, and link removal clears the transition', () => {
  const { board, trigger, screen, panel } = fixture();
  const transition = { effect: 'move-left', duration: 280, easing: 'ease-in-out' } as const;
  board.update(trigger.id, { interaction: { action: 'navigate', transition } });
  assert.equal(prototypeFlow(board.query(), screen.id)?.screens.length, 2);
  const cut = presentationDocument(board.get(), 'first', screen.id, 'flow');
  assert.equal(prototypeFlow(cut.data.shapes, cut.initial!)?.screens.length, 2);
  const action = { action: 'navigate', transition };
  assert.deepEqual(cut.data.shapes.find((s) => s.to)?.interaction, action);
  assert.deepEqual(new Board(board.snapshot()).graph(), board.graph());
  const copied = pasteFragment(copyFragment(board.query(), [screen.id, panel.id]));
  assert.deepEqual(copied.find((s) => s.to)?.interaction, action);
  assert.equal(copyFragment(board.query(), [trigger.id]).shapes[0].interaction, undefined);
  board.update(trigger.id, { to: undefined });
  assert.equal(board.query().find((s) => s.id === trigger.id)?.interaction, undefined);
  board.undo();
  assert.deepEqual(board.query().find((s) => s.id === trigger.id)?.interaction, action);
  board.update(trigger.id, { interaction: { action: 'overlay', transition, position: 'bottom' } });
  assert.equal(prototypeFlow(board.query(), screen.id)?.screens.length, 1);
});
test('transition types, easing, duration and field names are validated before commit', () => {
  const { board, trigger } = fixture();
  const original = board.graph();
  const base = { effect: 'zoom', duration: 200, easing: 'ease-out' };
  for (const patch of [
    { duration: 49 },
    { duration: 2001 },
    { duration: 110.5 },
    { easing: 'bounce' },
    { effect: 'raw' },
    { timeout: 1 },
  ]) {
    for (const action of ['overlay', 'navigate', 'swap']) {
      const interaction = { action, transition: { ...base, ...patch } };
      assert.throws(() => board.update(trigger.id, { interaction: interaction as Shape['interaction'] }));
    }
  }
  for (const interaction of [
    { action: 'navigate' },
    { action: 'navigate', transition: null },
    { action: 'navigate', transition: base, position: 'bottom' },
  ]) {
    assert.throws(() => board.update(trigger.id, { interaction: interaction as Shape['interaction'] }));
  }
  assert.deepEqual(board.graph(), original);
});
