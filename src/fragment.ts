import { descendants, topicBranch } from './contract';
import { validate, type Shape, type DocumentData } from './contract';
import { copyShapes, projectScene } from './scene';
import { canvasOverviewBounds } from './viewport';

// Clipboard fragments are portable between pages and unrelated boards.
export function copyFragment(shapes: Shape[], ids: readonly string[]): DocumentData {
  const selected = topicBranch(shapes, descendants(shapes, ids));
  const world = new Map(projectScene(shapes).map((s) => [s.id, s]));
  const inside = (id?: string) => (id && selected.has(id) && world.has(id) ? id : undefined);
  const items = shapes.flatMap((s) => {
    if (s.kind === 'wire') return inside(s.from) && inside(s.to) ? [{ ...s, page: undefined }] : [];
    if (s.kind === 'comment' || !selected.has(s.id)) return [];
    const parent = inside(s.parent);
    const item = s.parent && !parent ? world.get(s.id)! : s;
    const master = inside(s.instanceOf);
    // Without a palette, preserve a difference between two scoped paints as
    // an ordinary instance override. Other fields still follow the original.
    const paint = s.kind === 'text' ? 'ink' : 'fill';
    let overrides = master ? s.overrides : undefined;
    if (master && world.get(master)![paint] !== s[paint] && !overrides?.includes(paint))
      overrides = [...(overrides ?? []), paint];
    return [
      {
        ...item,
        parent,
        branchOf: inside(s.branchOf),
        page: undefined,
        style: undefined,
        textStyle: undefined,
        colorMode: undefined,
        variantSet: undefined,
        variantValues: undefined,
        to: inside(s.to),
        interaction: s.to && !inside(s.to) ? undefined : s.interaction,
        instanceOf: master,
        overrides,
      },
    ];
  });
  return validate({ version: 1, title: 'Clipboard', shapes: items });
}
export function pasteFragment(data: DocumentData, center?: { x: number; y: number }) {
  const items = copyFragment(
    validate(data).shapes,
    data.shapes.map((s) => s.id),
  ).shapes;
  const bounds = canvasOverviewBounds(projectScene(items).filter((s) => s.kind !== 'wire'));
  return copyShapes(
    items,
    center ? center.x - bounds.x - bounds.width / 2 : 28,
    center ? center.y - bounds.y - bounds.height / 2 : 28,
  );
}
