import { ancestors } from './contract';
import { useLayoutEffect, useRef, useState } from 'react';
import { Trash2, Undo2, Redo2, ArrowDown, ArrowUp, ArrowUpDown, X } from 'lucide-react';
import {
  deleteBoardTableRows,
  deleteTableColumn,
  tableRows,
  cellKey,
  rowKey,
  setTableCell,
  growTable,
  tableCSV,
  type BoardTable,
  type TableView,
} from './canvas-table';
import type { Shape, Board } from './model';
import { download } from './scene';
export function resizeTable(s: Shape, t: BoardTable) {
  const before = s.table!;
  return {
    table: t,
    width: (s.width * t.columns.length) / before.columns.length,
    height: (s.height * t.rowCount) / before.rowCount,
  };
}
export function TableFocus({ shape, board, close }: { shape: Shape; board: Board; close: () => void }) {
  const t = shape.table!;
  const modal = useRef<HTMLDialogElement>(null);
  const [query, search] = useState('');
  const [column, filter] = useState<number>();
  const [sort, order] = useState<TableView['sort']>();
  const [wrap, toggle] = useState(false);
  const [error, warn] = useState('');
  const [page, go] = useState(0);
  const matches = tableRows(t, { query, column, sort });
  const index = Math.min(page, Math.max(0, Math.ceil(matches.length / 50) - 1));
  const visible = matches.slice(index * 50, index * 50 + 50);
  const title = (i: number) => t.columns[i].title || 'Column ' + (i + 1);
  const heading = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    const d = modal.current!;
    d.showModal();
    heading.current?.focus();
    return () => d.close();
  }, []);
  function update(run: (t: BoardTable) => BoardTable) {
    const shapes = board.get().shapes;
    const s = shapes.find((item) => item.id === shape.id);
    if (!s?.table || s.locked || ancestors(s, new Map(shapes.map((v) => [v.id, v]))).some((f) => f.locked)) {
      warn('Table is locked or unavailable.');
      return;
    }
    const next = run(s.table);
    if (next !== s.table) board.update(s.id, resizeTable(s, next));
  }
  function add(axis: 'row' | 'column') {
    update((current) => growTable(current, axis));
    if (axis === 'row') {
      search('');
      order(undefined);
      go(Math.floor(t.rowCount / 50));
    }
  }
  return (
    <dialog
      className="pr-table-focus"
      ref={modal}
      aria-label="Table view"
      onCancel={close}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <header>
        <strong>Table view</strong>
        <span>
          {matches.length} of {t.rowCount} rows
        </span>
        <button aria-label="Undo board edit" disabled={!board.canUndo()} onClick={() => board.undo()}>
          <Undo2 size={16} />
        </button>
        <button aria-label="Redo board edit" disabled={!board.canRedo()} onClick={() => board.redo()}>
          <Redo2 size={16} />
        </button>
        <button aria-label="Close table view" onClick={close}>
          <X size={18} />
        </button>
      </header>
      <div className="pr-table-actions">
        <input
          ref={heading}
          type="search"
          value={query}
          placeholder="Search table"
          aria-label="Search table"
          onChange={(e) => {
            search(e.target.value);
            go(0);
          }}
        />
        <select
          aria-label="Filter rows"
          value={column ?? ''}
          onChange={(e) => {
            filter(e.target.value === '' ? undefined : Number(e.target.value));
            go(0);
          }}
        >
          <option value="">All columns</option>
          {t.columns.map((c, i) => (
            <option key={c.id} value={i}>
              {title(i)}
            </option>
          ))}
        </select>
        <button aria-pressed={wrap} onClick={() => toggle(!wrap)}>
          Wrap content
        </button>
        <button disabled={t.rowCount >= 1000} onClick={() => add('row')}>
          Add row
        </button>
        <button disabled={t.columns.length >= 100} onClick={() => add('column')}>
          Add column
        </button>
        <button onClick={() => download(new Blob([tableCSV(t)]), 'table.csv')}>Download CSV</button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="pr-grid-scroll">
        <table>
          <thead>
            <tr>
              <th>#</th>
              {t.columns.map((c, j) => {
                const Icon = sort?.column !== j ? ArrowUpDown : sort.descending ? ArrowDown : ArrowUp;
                return (
                  <th
                    key={c.id}
                    aria-sort={sort?.column !== j ? 'none' : sort.descending ? 'descending' : 'ascending'}
                  >
                    <input
                      key={c.title}
                      aria-label={'Column ' + (j + 1)}
                      defaultValue={c.title}
                      maxLength={100}
                      placeholder={title(j)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                      onBlur={(e) => {
                        const value = e.target.value.trim();
                        if (value === c.title) return;
                        update((cur) => ({
                          ...cur,
                          columns: cur.columns.map((v) => (v.id === c.id ? { ...v, title: value } : v)),
                        }));
                      }}
                    />
                    <button
                      aria-label={'Sort ' + title(j)}
                      onClick={() => {
                        go(0);
                        order(
                          sort?.column === j
                            ? sort.descending
                              ? undefined
                              : { column: j, descending: true }
                            : { column: j },
                        );
                      }}
                    >
                      <Icon size={14} />
                    </button>
                    <button
                      disabled={t.columns.length === 1}
                      aria-label={'Delete column ' + (j + 1)}
                      onClick={() => {
                        update((cur) =>
                          cur.columns[j]?.id === c.id && cur.columns.length > 1
                            ? deleteTableColumn(cur, j)
                            : cur,
                        );
                        filter(undefined);
                        order(undefined);
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={rowKey(t, row)}>
                <th>
                  {row + 1}
                  <button
                    disabled={t.rowCount === 1}
                    aria-label={'Delete row ' + (row + 1)}
                    onClick={() => {
                      update((cur) =>
                        cur.rowCount > 1 && rowKey(cur, row) === rowKey(t, row)
                          ? deleteBoardTableRows(cur, row, row)
                          : cur,
                      );
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </th>
                {t.columns.map((c, j) => {
                  const value = t.cells[cellKey(row, c.id)] ?? '';
                  return (
                    <td key={c.id}>
                      <textarea
                        key={value}
                        aria-label={'Row ' + (row + 1) + ' column ' + (j + 1)}
                        rows={wrap ? 3 : 1}
                        wrap={wrap ? 'soft' : 'off'}
                        defaultValue={value}
                        onKeyDown={(e) => {
                          if (e.nativeEvent.isComposing) return;
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            e.currentTarget.value = value;
                            e.currentTarget.blur();
                          }
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            e.currentTarget.blur();
                          }
                        }}
                        onBlur={(e) => {
                          const next = e.target.value;
                          if (next === value) return;
                          update((cur) => {
                            if (
                              rowKey(cur, row) !== rowKey(t, row) ||
                              cur.columns[j]?.id !== c.id ||
                              (cur.cells[cellKey(row, c.id)] ?? '') !== value
                            ) {
                              warn('Cell changed. Reopen it before editing.');
                              return cur;
                            }
                            return setTableCell(cur, row, j, next);
                          });
                        }}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {!matches.length && <p>No matching rows</p>}
      </div>
      {matches.length > 50 && (
        <footer>
          <button disabled={!index} onClick={() => go(index - 1)}>
            Previous
          </button>{' '}
          Page {index + 1}{' '}
          <button disabled={(index + 1) * 50 >= matches.length} onClick={() => go(index + 1)}>
            Next
          </button>
        </footer>
      )}
    </dialog>
  );
}
