export type BoardTable = {
  columns: Array<{ id: string; title: string }>;
  rowCount: number;
  rowIds?: string[];
  cells: Record<string, string>;
};
export type BoardCellRange = { row: number; column: number; endRow: number; endColumn: number };
export const tableHeaderRows = (table: BoardTable) => (table.columns.some((c) => c.title) ? 1 : 0);
export const cellKey = (row: number, columnId: string) => `${row}:${columnId}`;

// Original rows have deterministic keys, so commenting alone never mutates a legacy table.
export const rowKey = (table: BoardTable, i: number) => table.rowIds?.[i] ?? 'row-' + i;
export function extendTable(table: BoardTable, rowCount: number) {
  if (rowCount <= table.rowCount) return table;
  return {
    ...table,
    rowCount,
    rowIds: Array.from({ length: rowCount }, (_, i) =>
      i < table.rowCount ? rowKey(table, i) : crypto.randomUUID(),
    ),
  };
}

export function normalizeBoardTable(props: Record<string, unknown>): BoardTable {
  const columns = Array.isArray(props.columns)
    ? props.columns
        .filter((column) => column && typeof column.id === 'string')
        .map((column) => ({
          id: String(column.id),
          title: String(column.title || ''),
        }))
    : [];
  const rowCount = Math.max(1, Math.min(1000, Math.floor(Number(props.rowCount)) || 4));
  const ids = props.rowIds;
  return {
    ...(Array.isArray(ids) &&
    ids.length === rowCount &&
    ids.every((id) => typeof id === 'string' && /^[\w.:-]{1,128}$/.test(id)) &&
    new Set(ids).size === rowCount
      ? { rowIds: ids }
      : {}),
    columns: columns.length
      ? columns
      : [
          { id: 'column-1', title: '' },
          { id: 'column-2', title: '' },
        ],
    rowCount,
    cells:
      props.cells && typeof props.cells === 'object' ? { ...(props.cells as Record<string, string>) } : {},
  };
}

export const rangeBounds = (range: BoardCellRange) => ({
  top: Math.min(range.row, range.endRow),
  bottom: Math.max(range.row, range.endRow),
  left: Math.min(range.column, range.endColumn),
  right: Math.max(range.column, range.endColumn),
});

export function copyBoardTableRange(table: BoardTable, range: BoardCellRange): string {
  const { top, bottom, left, right } = rangeBounds(range);
  return Array.from({ length: bottom - top + 1 }, (_, offset) =>
    table.columns
      .slice(left, right + 1)
      .map((column) => {
        const value = String(table.cells[cellKey(top + offset, column.id)] || '');
        return /[\t\n"]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
      })
      .join('\t'),
  ).join('\n');
}

export function parseBoardClipboard(text: string): string[][] {
  const rows: string[][] = [[]];
  let value = '',
    quoted = false;
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (character === '"' && (quoted || !value)) {
      if (quoted && text[index + 1] === '"') {
        value += '"';
        index++;
      } else quoted = !quoted;
    } else if (!quoted && (character === '\t' || character === '\n' || character === '\r')) {
      rows[rows.length - 1].push(value);
      value = '';
      if (character !== '\t') {
        rows.push([]);
        if (character === '\r' && text[index + 1] === '\n') index++;
      }
    } else value += character;
  }
  rows[rows.length - 1].push(value);
  if (rows.length > 1 && rows.at(-1)?.length === 1 && rows.at(-1)?.[0] === '') rows.pop();
  return rows;
}

export function pasteBoardTableRange(table: BoardTable, range: BoardCellRange, text: string): BoardTable {
  const { top, left } = rangeBounds(range);
  return pasteRows(table, top, left, parseBoardClipboard(text));
}
function pasteRows(table: BoardTable, top: number, left: number, rows: string[][]): BoardTable {
  const columns = [...table.columns];
  const width = Math.min(100, left + Math.max(...rows.map((row) => row.length)));
  while (columns.length < width) columns.push({ id: `column-${crypto.randomUUID()}`, title: '' });
  const cells = { ...table.cells };
  rows.slice(0, 1000 - top).forEach((row, y) =>
    row.slice(0, 100 - left).forEach((value, x) => {
      cells[cellKey(top + y, columns[left + x].id)] = value;
    }),
  );
  return extendTable({ ...table, columns, cells }, Math.min(1000, top + rows.length));
}

export function deleteBoardTableRows(table: BoardTable, start: number, end: number): BoardTable {
  const top = Math.min(start, end),
    bottom = Math.max(start, end);
  return reorderTableRows(
    table,
    Array.from({ length: table.rowCount }, (_, i) => i).filter((i) => i < top || i > bottom),
  );
}

export function reorderTableRows(table: BoardTable, order: number[]): BoardTable {
  const cells: BoardTable['cells'] = {};
  order.forEach((source, row) => {
    for (const { id } of table.columns) {
      const value = table.cells[cellKey(source, id)];
      if (value !== undefined) cells[cellKey(row, id)] = value;
    }
  });
  return {
    ...table,
    cells,
    rowIds: order.length ? order.map((i) => rowKey(table, i)) : [crypto.randomUUID()],
    rowCount: Math.max(1, order.length),
  };
}

export function csvLine(values: string[]) {
  return values
    .map((raw) => {
      const safe = /^\s*[=+@-]/.test(raw) ? "'" + raw : raw;
      return '"' + safe.replace(/"/g, '""') + '"';
    })
    .join(',');
}

export function tableCSV({ columns, rowCount, cells }: BoardTable) {
  return [
    csvLine(columns.map((c) => c.title)),
    ...Array.from({ length: rowCount }, (_, i) => csvLine(columns.map((c) => cells[cellKey(i, c.id)] ?? ''))),
  ].join('\r\n');
}

/** Replace a single literal value without interpreting tabs or quotes. */
export function setTableCell(table: BoardTable, row: number, column: number, value: string): BoardTable {
  if (
    !Number.isInteger(row) ||
    row < 0 ||
    row >= table.rowCount ||
    !Number.isInteger(column) ||
    !table.columns[column]
  )
    throw Error('Cell outside table');
  const key = cellKey(row, table.columns[column].id);
  if ((table.cells[key] ?? '') === value) return table;
  const cells = { ...table.cells };
  if (value) cells[key] = value;
  else delete cells[key];
  return { ...table, cells };
}

export type TableView = { query?: string; column?: number; sort?: { column: number; descending?: boolean } };
/** Index-only view. Filtering and sorting never reorder the shared table. */
export function tableRows(t: BoardTable, view: TableView = {}) {
  const query = view.query?.trim().toLocaleLowerCase();
  const get = (r: number, c: number) => t.cells[cellKey(r, t.columns[c].id)] ?? '';
  const rows = Array.from({ length: t.rowCount }, (_, i) => i).filter(
    (r) =>
      !query ||
      t.columns.some(
        (_, c) =>
          (view.column === undefined || view.column === c) && get(r, c).toLocaleLowerCase().includes(query),
      ),
  );
  const order = view.sort;
  if (order && t.columns[order.column]) {
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    rows.sort(
      (a, b) => collator.compare(get(a, order.column), get(b, order.column)) * (order.descending ? -1 : 1),
    );
  }
  return rows;
}
export function growTable(t: BoardTable, axis: 'row' | 'column'): BoardTable {
  if (axis === 'row') return extendTable(t, Math.min(t.rowCount + 1, 1000));
  if (t.columns.length >= 100) return t;
  return { ...t, columns: [...t.columns, { id: 'column-' + crypto.randomUUID(), title: '' }] };
}
export function deleteTableColumn(t: BoardTable, column: number): BoardTable {
  if (t.columns.length < 2 || !Number.isInteger(column) || !t.columns[column])
    throw Error('Keep at least one column');
  const cells = { ...t.cells };
  for (let row = 0; row < t.rowCount; row++) delete cells[cellKey(row, t.columns[column].id)];
  return { ...t, cells, columns: t.columns.filter((_, i) => i !== column) };
}

// Paste into the rows a user can see, preserving the stored order and hidden cells.
export function pasteTableView(
  table: BoardTable,
  view: TableView,
  row: number,
  column: number,
  text: string,
): BoardTable {
  const data = parseBoardClipboard(text);
  const rows = tableRows(table, view);
  const start = rows.indexOf(row);
  if (start < 0 || !Number.isInteger(column) || column < 0 || !table.columns[column])
    throw Error('Cell outside table');
  if (!view.query?.trim() && !view.sort) {
    if (row + data.length > 1000 || data.some((r) => column + r.length > 100))
      throw Error('Paste exceeds the table limit of 1,000 rows or 100 columns.');
    return pasteRows(table, row, column, data);
  }
  if (start + data.length > rows.length || data.some((r) => column + r.length > table.columns.length))
    throw Error('Paste does not fit. Clear sorting and filters or paste a smaller range.');
  const cells = { ...table.cells };
  data.forEach((line, i) =>
    line.forEach((value, j) => {
      const key = cellKey(rows[start + i], table.columns[column + j].id);
      if (value) cells[key] = value;
      else delete cells[key];
    }),
  );
  return { ...table, cells };
}
