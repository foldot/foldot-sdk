import { firstSheet, uid, type Board } from './model';
import { copyShapes } from './scene';
function pageIndex(board: Board, id: string) {
  const pages = board.get().pages ?? [firstSheet];
  const index = pages.findIndex((p) => p.id === id);
  if (index === -1) throw Error('Unknown page');
  return { pages, index };
}
export function duplicatePage(board: Board, id: string) {
  const { pages, index } = pageIndex(board, id);
  const guides = pages[index].guides?.map((g) => ({ ...g, id: uid() }));
  const page = { id: uid(), name: pages[index].name + ' copy', ...(guides?.length ? { guides } : {}) };
  const next = [...pages];
  next.splice(index + 1, 0, page);
  const originals = board.query({ page: id });
  const copies = copyShapes(originals, 0, 0).map((item) => ({ ...item, page: page.id }));
  board.edit(copies, [], undefined, next);
  return page;
}
export function movePage(board: Board, id: string, position: number) {
  const { pages, index } = pageIndex(board, id);
  if (!Number.isInteger(position) || position < 0 || position >= pages.length)
    throw Error('Invalid page position');
  if (position === index) return;
  const next = [...pages];
  next.splice(position, 0, ...next.splice(index, 1));
  board.edit([], [], undefined, next);
}
export function deletePage(board: Board, id: string) {
  const { pages, index } = pageIndex(board, id);
  if (pages.length === 1) throw Error('Keep at least one page');
  const next = pages.filter((p) => p.id !== id);
  board.edit(
    [],
    board.query({ page: id }).map((s) => s.id),
    undefined,
    next,
  );
  return next[Math.min(index, next.length - 1)];
}
