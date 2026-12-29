import { firstSheet, maxPageGuides, uid, type RulerGuide } from './contract';
import type { Board } from './model';

export type GuideEdit =
  | { type: 'add'; axis: 'x' | 'y'; position: number }
  | { type: 'move'; id: string; position: number }
  | { type: 'lock'; id: string; locked: boolean }
  | { type: 'remove'; id: string }
  | { type: 'clear-unlocked' }
  | { type: 'from-selection'; x: number[]; y: number[] };

const fail = (reason: string) => ({ ok: false as const, reason });
/** Coordinates are in board units. A single edit is one undo step. */
export function editGuides(board: Board, page: string, edit: GuideEdit) {
  const pages = board.get().pages ?? [firstSheet],
    sheet = pages.find((s) => s.id === page);
  if (!sheet) return fail('This page is no longer available.');
  if (!board.isReady()) return fail('Wait for the board to finish loading.');
  const current = sheet.guides ?? [];
  let next = [...current];
  const added: RulerGuide[] = [];
  function add(axis: 'x' | 'y', position: number) {
    if (!next.some((g) => g.axis === axis && g.position === position)) {
      const line = { id: uid(), axis, position };
      next.push(line);
      added.push(line);
    }
  }
  if (edit.type === 'add' || edit.type === 'from-selection') {
    if (edit.type === 'add') add(edit.axis, edit.position);
    else {
      for (const x of edit.x) add('x', x);
      for (const y of edit.y) add('y', y);
    }
    if (!added.length) return fail('There is already a guide here.');
    if (next.length > maxPageGuides)
      return fail('This page has room for up to ' + maxPageGuides + ' guides.');
  } else if (edit.type === 'clear-unlocked') {
    next = next.filter((g) => g.locked);
    if (next.length === current.length) return fail('There are no unlocked guides.');
  } else {
    const i = current.findIndex((g) => g.id === edit.id),
      line = current[i];
    if (!line) return fail('This guide is no longer available.');
    if (edit.type === 'lock') {
      if (!!line.locked === edit.locked) return { ok: true as const, added };
      const updated = { ...line };
      if (edit.locked) updated.locked = true;
      else delete updated.locked;
      next[i] = updated;
    } else if (line.locked) return fail('Unlock the guide before moving or removing it.');
    else if (edit.type === 'move') {
      if (edit.position === line.position) return { ok: true as const, added };
      if (current.some((g) => g.axis === line.axis && g.position === edit.position))
        return fail('There is already a guide here.');
      next[i] = { ...line, position: edit.position };
    } else if (edit.type === 'remove') next.splice(i, 1);
    else return fail('Choose a guide action.');
  }
  if (next.some((g) => !Number.isFinite(g.position) || Math.abs(g.position) >= 1e8))
    return fail('Enter a valid guide position.');
  try {
    board.edit(
      [],
      [],
      undefined,
      pages.map((p) => (p === sheet ? { ...p, guides: next } : p)),
    );
    return { ok: true as const, added };
  } catch {
    return fail('Could not update the guides. Check the page and position.');
  }
}

/** One tick every 12–30 CSS pixels at normal zooms. Scale labels in board units. */
export function rulerTicks(length: number, offset: number, zoom: number) {
  if (
    !Number.isFinite(length) ||
    !Number.isFinite(offset) ||
    !Number.isFinite(zoom) ||
    zoom <= 0 ||
    length <= 0
  )
    return [];
  const target = 72 / zoom;
  const power = 10 ** Math.floor(Math.log10(target));
  const step =
    ((target / power <= 1 ? 1 : target / power <= 2 ? 2 : target / power <= 5 ? 5 : 10) * power) / 5;
  const ticks = [];
  const first = Math.ceil(-offset / step);
  const count = Math.ceil(length / (step * zoom)) + 1;
  for (let i = 0; i < count; i++) {
    const index = first + i;
    const value = index * step;
    const pixel = (value + offset) * zoom;
    if (pixel >= 0 && pixel <= length)
      ticks.push({ pixel, label: index % 5 === 0 ? String(+value.toFixed(6)) : undefined });
  }
  return ticks;
}

export function snapGuide(
  axis: 'x' | 'y',
  edges: readonly number[],
  lines: readonly Pick<RulerGuide, 'axis' | 'position'>[],
  z: number,
) {
  let distance = 5 / z,
    match: { index: number; position: number } | undefined;
  for (const line of lines) {
    if (line.axis !== axis) continue;
    for (const [index, edge] of edges.entries()) {
      const delta = line.position - edge;
      if (Math.abs(delta) < distance) {
        distance = Math.abs(delta);
        match = { index, position: line.position };
      }
    }
  }
  return match;
}
