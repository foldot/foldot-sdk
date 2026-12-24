import {
  descendants,
  topicBranch,
  portableLinks,
  variableSubset,
  variableBindings,
  type PrototypeVariable,
} from './contract';
import { validate, type Shape, type DocumentData } from './contract';
import { copyShapes, projectScene } from './scene';
import { canvasOverviewBounds } from './viewport';

// Clipboard fragments are portable between pages and unrelated boards.
export function copyFragment(
  shapes: Shape[],
  ids: readonly string[],
  variables?: PrototypeVariable[],
): DocumentData {
  const selected = topicBranch(shapes, descendants(shapes, ids));
  const world = new Map(projectScene(shapes).map((s) => [s.id, s]));
  const inside = (id?: string) => (id && selected.has(id) && world.has(id) ? id : undefined);
  const linked = (s: Shape) => inside(s.sourceNote) && (!s.storyRoot || inside(s.storyRoot));
  const items = shapes.flatMap((s) => {
    if (s.kind === 'wire') return inside(s.from) && inside(s.to) ? [{ ...s, page: undefined }] : [];
    if (s.kind === 'comment' || !selected.has(s.id)) return [];
    const parent = inside(s.parent);
    const item = s.parent && !parent ? world.get(s.id)! : s;
    const master = inside(s.instanceOf);
    const wire = s.sourceWire && world.get(s.sourceWire);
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
        sourceNote: linked(s) ? s.sourceNote : undefined,
        storyRoot: linked(s) ? s.storyRoot : undefined,
        storySlot: parent && linked(world.get(parent)!) ? s.storySlot : undefined,
        sourceWire:
          parent && linked(world.get(parent)!) && wire && inside(wire.from) && inside(wire.to)
            ? wire.id
            : undefined,
        branchOf: inside(s.branchOf),
        page: undefined,
        style: undefined,
        textStyle: undefined,
        colorMode: undefined,
        variantSet: undefined,
        variantValues: undefined,
        ...portableLinks(s, inside),
        instanceOf: master,
        designChange: undefined,
        layoutLink: master ? s.layoutLink : undefined,
        overrides,
      },
    ];
  });
  const definitions = variableSubset(variables, items);
  const available = new Set(definitions?.map((v) => v.id));
  const safe = items.map((s) =>
    s.assignment || s.condition || s.displayVariable
      ? { ...s, ...variableBindings(s, (id) => (available.has(id) ? id : undefined)) }
      : s,
  );
  return validate({
    version: 1,
    title: 'Clipboard',
    shapes: safe,
    ...(definitions?.length && { variables: definitions }),
  });
}
export function pasteFragment(data: DocumentData, center?: { x: number; y: number }) {
  const items = copyFragment(
    validate(data).shapes,
    data.shapes.map((s) => s.id),
    data.variables,
  ).shapes;
  const bounds = canvasOverviewBounds(projectScene(items).filter((s) => s.kind !== 'wire'));
  return copyShapes(
    items,
    center ? center.x - bounds.x - bounds.width / 2 : 28,
    center ? center.y - bounds.y - bounds.height / 2 : 28,
  );
}
