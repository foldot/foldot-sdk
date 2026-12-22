import { ancestors } from './contract';
import { useRef } from 'react';
import {
  tableHeaderRows,
  cellKey,
  rowKey,
  setTableCell,
  pasteBoardTableRange,
  type BoardTable,
} from './canvas-table';
import type { Board } from './model';
export type Cell = { id: string; row: number; column: number };
export function CellEditor({
  board,
  cell,
  table,
  focus,
  notify,
}: {
  board: Board;
  cell: Cell;
  table: BoardTable;
  focus: (next?: Cell) => void;
  notify: (message: string) => void;
}) {
  const { id, row, column } = cell;
  const start = useRef(table).current;
  const header = tableHeaderRows(table);
  const first = start.cells[cellKey(row, start.columns[column].id)] ?? '';
  const finished = useRef(false);
  function finish(value: string, next?: Cell, paste = false) {
    if (finished.current) return;
    finished.current = true;
    const shapes = board.get().shapes;
    const s = shapes.find((item) => item.id === id),
      t = s?.table;
    if (
      !s ||
      !t ||
      s.locked ||
      ancestors(s, new Map(shapes.map((v) => [v.id, v]))).some((f) => f.locked) ||
      row >= t.rowCount ||
      rowKey(start, row) !== rowKey(t, row) ||
      t.columns[column]?.id !== start.columns[column].id
    ) {
      notify('Table changed. Reopen the cell.');
      focus();
      return;
    }
    if (value !== first || paste) {
      if ((t.cells[cellKey(row, t.columns[column].id)] ?? '') !== first) {
        notify('Cell changed by another editor. Your edit was not applied.');
        focus();
        return;
      }
      const updated = paste
        ? pasteBoardTableRange(t, { row, column, endRow: row, endColumn: column }, value)
        : setTableCell(t, row, column, value);
      board.edit([
        {
          ...s,
          table: updated,
          width: (s.width * updated.columns.length) / t.columns.length,
          height:
            (s.height * (updated.rowCount + tableHeaderRows(updated))) / (t.rowCount + tableHeaderRows(t)),
        },
      ]);
    }
    focus(next);
  }
  return (
    <textarea
      aria-label="Edit content"
      autoFocus
      defaultValue={first}
      className="pr-cell-input"
      style={{
        left: (100 * column) / table.columns.length + '%',
        top: (100 * (row + header)) / (table.rowCount + header) + '%',
        width: 100 / table.columns.length + '%',
        height: 100 / (table.rowCount + header) + '%',
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={(e) => finish(e.currentTarget.value)}
      onPaste={(e) => {
        e.stopPropagation();
        const text = e.clipboardData.getData('text/plain');
        if (/[\t\n\r]/.test(text)) {
          e.preventDefault();
          finish(text, undefined, true);
        }
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          finished.current = true;
          focus();
          return;
        }
        if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
          e.preventDefault();
          const n = table.columns.length;
          const index = row * n + column + (e.key === 'Enter' ? n : e.shiftKey ? -1 : 1);
          finish(
            e.currentTarget.value,
            index < 0 || index >= table.rowCount * n
              ? undefined
              : { id, row: Math.floor(index / n), column: index % n },
          );
        }
      }}
    />
  );
}
