import { test } from 'node:test';
import assert from 'node:assert/strict';
import { project, shape } from '../src/contract';

test('projection releases each borrowed handle on success and invalid rich text', () => {
  for (const fail of [false, true]) {
    const released: string[] = [];
    const source = {
      getMap(name: string) {
        return {
          get(key: string) {
            if (name === 'meta') return key === 'version' ? 1 : key === 'title' ? 'Cards' : undefined;
            if (name === 'shapes')
              return {
                get: () => ({
                  toDelta() {
                    if (fail) throw Error('unreadable text');
                    return [{ insert: 'Hello', attributes: { bold: true } }];
                  },
                  free: () => released.push('text'),
                }),
                free: () => released.push('row'),
              };
          },
          toJSON: () =>
            name === 'shapes' ? { first: { ...shape('note', 0, 0, { text: 'Hello' }), rich: true } } : {},
          free: () => released.push(name),
        };
      },
    };
    if (fail) assert.throws(() => project(source), /unreadable text/);
    else assert.deepEqual(project(source).shapes[0].marks, [{ format: 'bold', start: 0, end: 5 }]);
    assert.deepEqual(released.sort(), [
      'colorModes',
      'guides',
      'meta',
      'pages',
      'row',
      'shapes',
      'styles',
      'text',
      'textStyles',
      'variables',
      'variantSets',
    ]);
  }
});
