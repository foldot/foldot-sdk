import { rotatedBounds } from './viewport';
import type { Shape } from './contract';
import { arrangeBoxes } from './arrange';
export type Alignment = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom' | 'horizontal' | 'vertical';
export function alignSelection(items: readonly Shape[], mode: Alignment) {
  if (
    items.length < 2 ||
    items.some((s) => s.locked || s.parent !== items[0].parent || s.kind === 'wire' || s.kind === 'comment')
  )
    return [];
  const boxes = items.map((s) => ({ ...rotatedBounds(s), id: s.id }));
  const horizontal = ['left', 'center', 'right', 'horizontal'].includes(mode);
  const axis = horizontal ? 'x' : 'y',
    dimension = horizontal ? 'width' : 'height';
  if (mode === 'horizontal' || mode === 'vertical') {
    const edits = arrangeBoxes(boxes, mode, 0, 0);
    return items.flatMap((s, i) => {
      const next = edits.get(s.id);
      return !next ? [] : [{ ...s, [axis]: s[axis] + next[axis] - boxes[i][axis] }];
    });
  }
  const low = Math.min(...boxes.map((b) => b[axis]));
  const high = Math.max(...boxes.map((b) => b[axis] + b[dimension]));
  const ratio = mode === 'left' || mode === 'top' ? 0 : mode === 'right' || mode === 'bottom' ? 1 : 0.5;
  return items.map((s, i) => ({
    ...s,
    [axis]: s[axis] + low + (high - low - boxes[i][dimension]) * ratio - boxes[i][axis],
  }));
}
