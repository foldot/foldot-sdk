import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Presence } from '../src/presence';
test('presence bounds a session name without cutting surrogate pairs and allows returning to Guest', () => {
  const peer = new Presence('  Kai\n\u202e文 ');
  assert.equal(peer.name, 'Kai文');
  peer.setName('a'.repeat(31) + '🌊');
  assert.equal(peer.name, 'a'.repeat(31));
  peer.setName('');
  assert.equal(peer.name, '');
});
test('muting cancels queued pointer data and sends only explicit viewport updates', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true });
  const sent: unknown[] = [];
  const peer = new Presence('Kai');
  const flush = () => new Promise((resolve) => setTimeout(resolve, 75));
  try {
    peer.attach((c) => sent.push(c));
    const pt = { page: 'first', x: 330, y: 111 };
    peer.move(pt);
    peer.sharePointer(false);
    await flush();
    peer.move(pt);
    await flush();
    assert.deepEqual(sent, [null]);
    const view = { x: 1, y: 2, width: 800, height: 600 };
    peer.shareView({ ...view, page: 'first' });
    await flush();
    assert.deepEqual(sent[1], { page: 'first', name: 'Kai', x: 1, y: 2, quiet: true, view });
    peer.move(pt);
    await flush();
    assert.equal(sent.length, 2);
    peer.shareView();
    peer.sharePointer(true);
    await flush();
    assert.deepEqual(sent[2], { ...pt, name: 'Kai' });
  } finally {
    peer.attach();
    if (descriptor) Object.defineProperty(globalThis, 'window', descriptor);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
