import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, shape, validate } from '../src/model';
import { copyShapes, projectScene } from '../src/scene';
import { arrangeBoxes, noteLines } from '../src/arrange';
import { canvasZoom, canvasNodeWindow } from '../src/viewport';
import {
  parseBoardClipboard,
  normalizeBoardTable,
  pasteBoardTableRange,
  tableCSV,
} from '../src/canvas-table';
import { arrangeFlow, findSpace, readingOrder } from '../src/layout';
test('undo a move after a concurrent label change, then redo', () => {
  const s = shape('note', 10, 20, { text: 'one' });
  const a = new Board({ version: 1, title: 'test', shapes: [s] });
  const b = new Board(a.snapshot());
  a.edit([{ ...s, x: 40 }]);
  b.edit([{ ...s, text: 'two' }]);
  const delta = a.join(b.snapshot())!;
  b.merge(delta);
  assert.deepEqual(a.get(), b.get());
  a.undo();
  assert.equal(a.get().shapes[0].x, 10);
  assert.equal(a.get().shapes[0].text, 'two');
  a.redo();
  assert.equal(a.get().shapes[0].x, 40);
  assert.equal(a.get().shapes[0].text, 'two');
});
test('new items, text, table data, and deletes survive reload', () => {
  const a = new Board(),
    s = shape('note', 1, 2, { text: '世界' });
  a.edit([s, shape('table', 10, 10, { table: normalizeBoardTable({}) })]);
  const b = new Board(a.snapshot());
  assert.deepEqual(a.get(), b.get());
  b.edit([], [s.id]);
  b.undo();
  assert.deepEqual(a.get(), b.get());
});
test('invalid input fails before a transaction', () => {
  const a = new Board();
  for (const field of [
    { x: NaN },
    { source: 'https://example.org/' },
    { fill: 'red' },
    { kind: 'other' },
    { id: 'constructor' },
  ])
    assert.throws(() => a.edit([{ ...shape('note', 0, 0), ...field } as any]));
  const s = shape('text', 0, 0);
  assert.throws(() => validate({ version: 1, title: '', shapes: [s, s] }));
  assert.equal(a.get().shapes.length, 0);
});
test('table paste and CSV quoting', () => {
  assert.deepEqual(parseBoardClipboard('a\t"b\nc"\r\n'), [['a', 'b\nc']]);
  const t = pasteBoardTableRange(
    normalizeBoardTable({}),
    { row: 0, endRow: 0, column: 0, endColumn: 0 },
    '=2\t12',
  );
  assert.ok(tableCSV(t).includes("'=2"));
});
test('arrange, flow and containment', () => {
  const f = shape('frame', 0, 0, { layout: 'vertical' }),
    b = shape('button', 0, 0, { parent: f.id, to: f.id }),
    c = shape('text', 10, 0, { parent: f.id });
  const copies = copyShapes([f, b], 10, 10);
  assert.equal(copies[1].to, copies[0].id);
  assert.equal(copies[1].parent, copies[0].id);
  assert.equal(projectScene([f, b, c])[2].y, 16 + b.height + 12);
  assert.equal(arrangeBoxes([f, c], 'grid', 1, 20).get(c.id)?.y, f.height + 20);
  assert.equal(arrangeFlow([f, c], [{ from: f.id, to: c.id }])[1].x, 80 + f.width + 100);
  assert.equal(readingOrder([c, f])[0].id, f.id);
  assert.equal(findSpace([], 40, 40, { x: 0, y: 0, width: 400, height: 400, zoom: 1 }).x, 180);
  assert.deepEqual(noteLines('one\ntwo'), ['one', 'two']);
});
test('pointer zoom preserves the world point and culling keeps large spanning objects', () => {
  const v = canvasZoom({ width: 800, height: 600, scrollX: 10, scrollY: 10, zoom: { value: 1 } }, 2, 200, 40);
  assert.equal(200 / 2 - v.scrollX, 190);
  const visible = canvasNodeWindow({ x: 0, y: 0, width: 600, height: 400, zoom: 1 });
  assert.ok(visible({ x: -500, y: -500, width: 1000, height: 1000 }));
  assert.ok(!visible({ x: 990, y: 590, width: 20, height: 30 }));
});
test('a fresh replica cannot overwrite the room before joining', () => {
  const board = Board.replica(),
    source = new Board({ version: 1, title: 'Weekend', shapes: [] });
  assert.equal(board.isReady(), false);
  assert.throws(() => board.edit([shape('text', 0, 0)]));
  assert.equal(board.join(source.snapshot()), undefined);
  assert.deepEqual(board.get(), source.get());
  assert.equal(board.isReady(), true);
});
test('concurrent edits converge and a bad import leaves the board intact', () => {
  const a = new Board(),
    s = shape('note', 1, 1, { text: 'one' });
  a.edit([s]);
  const b = new Board(a.snapshot());
  a.edit([{ ...s, text: 'two' }]);
  b.edit([{ ...s, text: 'three' }]);
  const aa = a.snapshot(),
    bb = b.snapshot();
  a.merge(bb);
  b.merge(aa);
  assert.deepEqual(a.get(), b.get());
  assert.throws(() => a.merge(new Uint8Array([0, 1, 2])));
  assert.deepEqual(a.get(), b.get());
});
import { cropImage } from '../src/model';
test('crop preserves pixels and survives synchronization and undo', () => {
  const image = shape('image', 0, 0, { source: 'data:image/png;base64,AA==' });
  const a = new Board({ version: 1, title: 'photo', shapes: [image] });
  const b = new Board(a.snapshot());
  const crop = { x: 0.5, y: 0, zoom: 2 };
  a.edit([cropImage(image, crop)]);
  b.merge(a.snapshot());
  assert.deepEqual(b.get().shapes[0].crop, crop);
  assert.equal(b.get().shapes[0].source, image.source);
  a.undo();
  assert.equal(a.get().shapes[0].crop, undefined);
  a.redo();
  assert.deepEqual(a.get().shapes[0].crop, crop);
  for (const zoom of [0, NaN, Infinity, 1, 11]) assert.throws(() => cropImage(image, { ...crop, zoom }));
});
import { setTableCell } from '../src/canvas-table';
test('offline edits to distinct cells merge and undo independently', () => {
  const table = normalizeBoardTable({});
  const s = shape('table', 0, 0, { table });
  const a = new Board({ version: 1, title: 'grid', shapes: [s] }),
    b = new Board(a.snapshot());
  const edit = (board: Board, column: number, value: string) =>
    board.edit([{ ...s, table: setTableCell(table, 0, column, value) }]);
  edit(a, 0, 'A');
  edit(b, 1, 'B');
  b.merge(a.join(b.snapshot())!);
  assert.deepEqual(a.get(), b.get());
  assert.deepEqual(a.get().shapes[0].table!.cells, { '0:column-1': 'A', '0:column-2': 'B' });
  a.undo();
  assert.deepEqual(a.get().shapes[0].table!.cells, { '0:column-2': 'B' });
  assert.throws(() => setTableCell(table, 4, 0, 'invalid'));
});
test('local projection preserves unedited identity and matches checkpoint across edits', () => {
  const a = shape('note', 1, 3),
    b = shape('frame', 2, 3),
    c = shape('note', 3, 4, { parent: b.id, to: b.id });
  const board = new Board({ title: 'local', version: 1, shapes: [a, b, c] });
  const stable = board.query().find((s) => s.id === a.id);
  function verify() {
    const copy = new Board(board.snapshot());
    assert.deepEqual(board.get(), copy.get());
    assert.deepEqual(board.graph(), copy.graph());
    copy.destroy();
  }
  board.update(c.id, { z: -1, text: '🧡\n中文' });
  assert.equal(
    board.query().find((s) => s.id === a.id),
    stable,
  );
  verify();
  board.edit([], [b.id], 'changed');
  verify();
  board.undo();
  verify();
  assert.throws(() => board.update(b.id, { page: 'missing' }));
  verify();
  board.redo();
  verify();
});
test('mixed history steps match a fresh projection after each operation', () => {
  const shapes = Array.from({ length: 8 }, (_, i) => shape('note', i * 12, 0, { id: 's' + i, z: i }));
  const board = new Board({ version: 1, title: 'test', shapes });
  const check = () => {
    const fresh = new Board(board.snapshot());
    assert.deepEqual(board.get(), fresh.get());
    assert.deepEqual(board.graph(), fresh.graph());
    fresh.destroy();
  };
  for (let i = 0; i < 8; i++) {
    const s = shapes[i];
    board.update(s.id, { x: i + 2, z: 30 - i, text: 'label ' + i });
    board.update(s.id, { bold: true, fill: '#bbeeff' });
    board.edit([shape('rect', 0, i, { id: 'r' + i })]);
    board.edit([], ['r' + i]);
    board.edit([], [], 'test ' + i);
    check();
  }
  for (let i = 0; i < 40; i++) {
    board.undo();
    check();
  }
  for (let i = 0; i < 40; i++) {
    board.redo();
    check();
  }
});
import { comment } from '../src/comments';
import { vector } from '../src/scene';
test('discussion replies merge, survive graph export and remain outside rendered pictures', () => {
  const root = comment(5, 12, 'Question');
  const a = new Board({ title: 'test', version: 1, shapes: [root] });
  const b = new Board(a.snapshot());
  a.edit([comment(0, 0, 'Reply A', undefined, root)]);
  b.edit([comment(0, 0, 'Reply B', undefined, root)]);
  b.merge(a.join(b.snapshot())!);
  assert.deepEqual(a.get(), b.get());
  const graph = a.graph();
  assert.equal(graph.relations.filter((r) => r.kind === 'replyTo').length, 2);
  assert.deepEqual(new Board(graph).graph(), graph);
  assert.ok(!vector(a.get().shapes).svg.includes('Question'));
  a.edit([], [root.id]);
  assert.equal(a.query().length, 0);
  a.undo();
  assert.equal(a.query().length, 3);
  assert.throws(() => a.edit([comment(0, 0, 'bad', 'first', { ...root, id: 'missing' })]));
});
import { tableRows, growTable } from '../src/canvas-table';
test('table view filters, sorts numerically and preserves stored order', () => {
  const t = normalizeBoardTable({
    rowCount: 3,
    cells: { '0:column-1': 'Item 12', '1:column-1': 'item 3', '2:column-2': 'ITEM' },
  });
  assert.deepEqual(tableRows(t, { query: 'item', column: 0, sort: { column: 0 } }), [1, 0]);
  assert.deepEqual(tableRows(t, { query: 'item' }), [0, 1, 2]);
  assert.equal(growTable(t, 'column').columns.length, 3);
  assert.equal(growTable(t, 'row').rowCount, 4);
  assert.equal(t.rowCount, 3);
});
import { deleteTableColumn } from '../src/canvas-table';
test('removing a column drops only the corresponding cells', () => {
  const t = normalizeBoardTable({ cells: { '0:column-1': 'x', '0:column-2': 'y' } });
  const result = deleteTableColumn(t, 0);
  assert.deepEqual(result.cells, { '0:column-2': 'y' });
  assert.equal(t.columns.length, 2);
  assert.throws(() => deleteTableColumn(result, 0));
});
test('inline text marks follow Unicode edits, survive copies and merge distinct formats', () => {
  const s = shape('text', 0, 0, { text: 'A🌱树木' });
  const a = new Board({ version: 1, title: 'test', shapes: [s] });
  const b = new Board(a.snapshot());
  assert.throws(() => a.format(s.id, 2, 4, 'bold'));
  a.format(s.id, 1, 4, 'bold');
  b.format(s.id, 3, 5, 'italic');
  b.merge(a.join(b.snapshot())!);
  assert.deepEqual(a.get(), b.get());
  assert.equal(a.get().shapes[0].marks?.length, 2);
  assert.deepEqual(new Board(a.graph()).graph(), a.graph());
  a.update(s.id, { text: 'xxxA🌱树木' });
  assert.equal(a.get().shapes[0].marks?.[0].start, 4);
  a.undo();
  assert.equal(a.get().shapes[0].marks?.[0].start, 1);
  a.format(s.id, 1, 4, 'bold', false);
  assert.equal(a.get().shapes[0].marks?.length, 1);
  a.update(s.id, { text: '' });
  assert.equal(a.get().shapes[0].marks, undefined);
});
import { mergeDraft } from '../src/runs';
test('separate text changes combine and overlapping drafts remain recoverable', () => {
  assert.equal(mergeDraft('abc', 'abX', 'Abc'), 'AbX');
  assert.equal(mergeDraft('🌱中文', '🌻中文', '🌱中英'), '🌻中英');
  assert.equal(mergeDraft('abc', 'abc', 'remote'), 'remote');
  assert.equal(mergeDraft('abc', 'mine', 'theirs'), undefined);
  assert.equal(mergeDraft('a', 'Xa', 'Ya'), undefined);
});
import { wire } from '../src/model';
test('wire entities support branching, duplication and cleanup', () => {
  const a = shape('note', 10, 20),
    b = shape('note', 300, 200),
    c = shape('note', 600, 300);
  const edges = [wire(a, b), wire(a, c, 'elbow')];
  const items = [a, b, c, ...edges];
  const board = new Board({ version: 1, title: 'map', shapes: items });
  const g = board.graph();
  assert.equal(g.relations.filter((r) => r.kind === 'from' && r.target === 'shape:' + a.id).length, 2);
  assert.deepEqual(new Board(g).graph(), g);
  const copy = copyShapes(items, 20, 20);
  assert.equal(copy[3].from, copy[0].id);
  assert.equal(copy[4].to, copy[2].id);
  assert.throws(() => board.update(edges[0].id, { to: a.id }));
  board.edit([], [a.id]);
  assert.equal(board.query({ kind: 'wire' }).length, 0);
  board.undo();
  assert.equal(board.query({ kind: 'wire' }).length, 2);
});
import { duplicatePage, movePage, deletePage } from '../src/pages';
test('duplicate page isolates diagram and thread references, deleting first page is reversible', () => {
  const a = shape('note', 40, 0),
    b = shape('rect', 300, 0),
    root = comment(2, 3, 'What?');
  const board = new Board({
    version: 1,
    title: 'pages',
    shapes: [a, b, wire(a, b), root, comment(0, 0, 'answer', undefined, root)],
  });
  const page = duplicatePage(board, 'first');
  const copy = board.query({ page: page.id });
  const members = new Set(copy.map((s) => s.id));
  assert.equal(copy.length, 5);
  for (const item of copy)
    for (const key of ['from', 'to', 'replyTo'] as const) if (item[key]) assert.ok(members.has(item[key]!));
  movePage(board, page.id, 0);
  assert.equal(board.get().pages![0].id, page.id);
  deletePage(board, 'first');
  assert.equal(board.get().shapes.length, 5);
  assert.throws(() => deletePage(board, page.id));
  assert.deepEqual(new Board(board.graph()).graph(), board.graph());
  board.undo();
  assert.equal(board.get().shapes.length, 10);
  board.redo();
  assert.equal(board.get().shapes.length, 5);
});
test('culling includes long rotated items that intersect the viewport and allows 1% zoom', () => {
  const visible = canvasNodeWindow({ x: 0, y: 0, width: 100, height: 100, zoom: 1 }, 0);
  assert.equal(visible({ x: -150, y: 180, width: 400, height: 10, angle: Math.PI / 2 }), true);
  assert.equal(visible({ x: -150, y: 180, width: 400, height: 10, angle: 0 }), false);
  assert.equal(
    canvasZoom({ width: 100, height: 100, zoom: { value: 1 }, scrollX: 0, scrollY: 0 }, 0.001).zoom.value,
    0.01,
  );
});
import { searchBoard, replaceBoardText } from '../src/search';
test('search uses literal terms and replaces multiple fields in one reversible edit', () => {
  const note = shape('note', 20, 10, { text: 'Alpha [A]' });
  const locked = shape('text', 80, 20, { locked: true, text: '[A]' });
  const table = shape('table', 0, 0, {
    table: normalizeBoardTable({ cells: { '0:column-1': '[a]', '0:column-2': '[A]' } }),
  });
  const b = new Board({ version: 1, title: 'Board', shapes: [note, locked, table] });
  assert.equal(searchBoard(b.query(), '[A]', { matchCase: true }).length, 3);
  assert.equal(replaceBoardText(b, '[A]', '$&'), 2);
  assert.equal(b.query({ kind: 'note' })[0].text, 'Alpha $&');
  assert.deepEqual(Object.values(b.query({ kind: 'table' })[0].table!.cells), ['$&', '$&']);
  assert.equal(b.query({ kind: 'text' })[0].text, '[A]');
  b.undo();
  assert.equal(searchBoard(b.query(), '[a]').length, 4);
});
import { resizeCrop, refocus, imageWindow } from '../src/image-window';
test('aspect cropping preserves center and area and pans into the original margins', () => {
  const image = shape('image', 100, 80, { width: 400, height: 240, source: 'data:image/png;base64,AA==' });
  const square = refocus(image, 400 / 240, 1, 1, { x: 1, y: 0 });
  assert.equal(square.width, square.height);
  assert.ok(Math.abs(square.width * square.height - 96000) < 1e-6);
  assert.equal(square.x + square.width / 2, 300);
  const view = imageWindow(square);
  assert.ok(Math.abs(view.left + 0.6 - 1) < 1e-6);
  const restored = resizeCrop(square, 400 / 240);
  assert.ok(Math.abs(restored.width - image.width) < 1e-6);
  assert.ok(Math.abs(restored.height - image.height) < 1e-6);
  const board = new Board({ title: 'photo', version: 1, shapes: [square] });
  assert.deepEqual(new Board(board.graph()).query()[0], board.query()[0]);
});
import { pasteTableView } from '../src/canvas-table';
test('view paste maps to stored rows, leaves filtered rows untouched and rejects overflow atomically', () => {
  const t = pasteTableView(normalizeBoardTable({}), {}, 0, 0, 'Task 3\tBob\nOther\tSam\nTask 1\tLee');
  const view = { query: 'Task', sort: { column: 0 } };
  const next = pasteTableView(t, view, 2, 1, 'First\nLast');
  assert.equal(next.cells['2:column-2'], 'First');
  assert.equal(next.cells['0:column-2'], 'Last');
  assert.equal(next.cells['1:column-2'], 'Sam');
  assert.throws(() => pasteTableView(t, view, 2, 1, 'A\nB\nC'), /does not fit/);
  assert.equal(t.cells['2:column-2'], 'Lee');
  assert.equal(pasteTableView(t, {}, 3, 1, 'A\tB\nC\tD').rowCount, 5);
});

test('moving linked objects preserves projection, history, and live inherited fields', () => {
  const master = shape('rect', 12, 22, { id: 'main', text: 'Master', style: 'mint' });
  const instance = shape('rect', 80, 90, { id: 'copy', instanceOf: master.id });
  const sibling = shape('rect', 240, 20, { id: 'sibling', style: 'mint' });
  const board = new Board({
    version: 1,
    title: 'Design',
    shapes: [master, instance, sibling],
    styles: [{ id: 'mint', name: 'Mint', fill: '#abcdee' }],
  });
  const peer = new Board(board.snapshot());
  const unchanged = board.get().shapes.find((s) => s.id === sibling.id);
  const check = () => {
    const fresh = new Board(board.snapshot());
    assert.deepEqual(fresh.graph(), board.graph());
    fresh.destroy();
  };
  board.update(instance.id, { x: 480, width: 90, angle: 0.3 });
  assert.equal(
    unchanged,
    board.get().shapes.find((s) => s.id === sibling.id),
  );
  check();
  board.undo();
  check();
  assert.equal(
    unchanged,
    board.get().shapes.find((s) => s.id === sibling.id),
  );
  board.redo();
  check();
  assert.equal(
    unchanged,
    board.get().shapes.find((s) => s.id === sibling.id),
  );
  peer.update(master.id, { text: 'Remote', fill: '#aabbcc' });
  board.merge(peer.snapshot());
  check();
  const copy = board.get().shapes.find((s) => s.id === instance.id)!;
  assert.equal(copy.x, 480);
  assert.equal(copy.text, 'Remote');
  assert.equal(copy.fill, '#aabbcc');
  board.update(master.id, { x: 220, text: 'Local' });
  check();
  assert.equal(board.get().shapes.find((s) => s.id === instance.id)?.text, 'Local');
  board.destroy();
  peer.destroy();
});
