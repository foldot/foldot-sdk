import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readBoardFile, importerFor } from '../src/importers';
import { shape, toGraph } from '../src/contract';
import { vector } from '../src/scene';

const data = {
  version: 1 as const,
  title: 'From an extension',
  shapes: [shape('note', 0, 0, { text: 'Draft' })],
};
test('trusted importer dispatch handles upper-case suffixes, file data and graph results', async () => {
  const file = new File(['Draft'], 'one.task.CARD');
  const readers = {
    card: async (f: File) => {
      assert.equal(await f.text(), 'Draft');
      return data;
    },
  };
  assert.deepEqual(await readBoardFile(file, readers), data);
  const graph = toGraph(data);
  assert.deepEqual(toGraph(await readBoardFile(file, { card: () => graph })), graph);
  for (const name of ['x', 'toString', 'x.CONSTRUCTOR', 'x.foldot', 'file.FOLDOT'])
    assert.equal(importerFor(name, { foldot: () => data }), undefined);
  assert.deepEqual(
    await readBoardFile(new File([JSON.stringify(data)], 'work.foldot'), {
      foldot: () => {
        throw Error();
      },
    }),
    data,
  );
});
test('invalid file sizes, foreign references and failed parsers stop before insertion', async () => {
  const file = new File(['x'], 'bad.card');
  const bad = { ...data, shapes: [{ ...data.shapes[0], to: 'missing' }] };
  await assert.rejects(readBoardFile(file, { card: () => bad }), /Invalid to/);
  await assert.rejects(
    readBoardFile(file, {
      card: async () => {
        throw Error('Unsupported');
      },
    }),
    /Unsupported/,
  );
  await assert.rejects(readBoardFile({ size: 33 * 1024 * 1024 } as File, { card: () => data }), /32 MiB/);
});
test('named headers appear once above cells in vector exports and empty headers keep legacy bounds', () => {
  const table = { columns: [{ id: 'one', title: 'SKU <&>' }], rowCount: 1, cells: { '0:one': 'Book' } };
  const layer = shape('table', 0, 0, { table, height: 84, width: 160 });
  const full = vector([layer]).svg;
  assert.match(full, /SKU &lt;&amp;&gt;/);
  assert.match(full, /y="42" width="160" height="42"/);
  const bare = vector([{ ...layer, table: { ...table, columns: [{ id: 'one', title: '' }] } }]).svg;
  assert.doesNotMatch(bare, /SKU|#e4f2ee/);
  assert.match(bare, /y="0" width="160" height="84"/);
});

test('v1 source files migrate by suffix without accepting arbitrary contract mismatches', async () => {
  const graph = toGraph(data);
  const load = async (name: string, source: unknown) =>
    readBoardFile(new File([JSON.stringify(source)], name));
  const old = { ...graph, contract: 'studio.board/1' };
  const migrated = await load('Welcome.studio', old);
  assert.equal(toGraph(migrated).contract, 'foldot.board/1');
  assert.deepEqual(toGraph(migrated), graph);
  await assert.rejects(load('unknown.foldot', old), /Unsupported/);
  await assert.rejects(load('welcome.studio', { ...old, contract: 'studio.board/2' }));
  await assert.rejects(load('welcome.studio', { ...old, relations: [] }));
});
