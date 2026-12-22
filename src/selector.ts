import { useMemo, useSyncExternalStore } from 'react';
import type { Board, DocumentData } from './model';

type Selector<T> = (doc: DocumentData) => T;
type Equal<T> = (previous: T, next: T) => boolean;

// useSyncExternalStore must get the same value on repeated reads, even if a
// selector builds a fresh array. One cache per subscriber avoids cross-board state.
function selectedSnapshot<T>(board: Board, select: Selector<T>, equal: Equal<T>) {
  let data: DocumentData | undefined;
  let selected: T;
  return () => {
    const current = board.get();
    if (data !== current) {
      const next = select(current);
      if (!data || !equal(selected, next)) selected = next;
      data = current;
    }
    return selected;
  };
}

export function useBoardSelector<T>(board: Board, select: Selector<T>, equal: Equal<T> = Object.is): T {
  const read = useMemo(() => selectedSnapshot(board, select, equal), [board, select, equal]);
  return useSyncExternalStore(board.subscribe, read, read);
}

// Subscribe without a React tree. The initial value establishes the baseline.
export function subscribeSelector<T>(
  board: Board,
  select: Selector<T>,
  changed: (next: T, previous: T) => void,
  equal: Equal<T> = Object.is,
) {
  const read = selectedSnapshot(board, select, equal);
  let previous = read();
  return board.subscribe(() => {
    const next = read();
    if (Object.is(previous, next)) return;
    const old = previous;
    previous = next;
    changed(next, old);
  });
}
