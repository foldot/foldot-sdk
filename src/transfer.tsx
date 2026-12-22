import { useLayoutEffect, useRef, useState } from 'react';
import { descendants, firstSheet, uid, type Shape, type DocumentData } from './contract';
import { copyFragment, pasteFragment } from './fragment';
import { projectScene } from './scene';
import { canvasOverviewBounds } from './viewport';
type Point = { x: number; y: number };

// Transfer the displayed values. A style ID from another document must not
// join a palette in this one. copyFragment also severs outside master links.
export function pageFragment(data: DocumentData, page: string, selection?: readonly string[]): DocumentData {
  const shapes = data.shapes.filter((s) => (s.page ?? firstSheet.id) === page);
  const hidden = descendants(
    shapes,
    shapes.filter((s) => s.hidden).map((s) => s.id),
  );
  const visible = shapes.filter((s) => !hidden.has(s.id) && s.kind !== 'comment');
  const copy = copyFragment(visible, selection ?? visible.map((s) => s.id));
  const included = new Set(copy.shapes.map((s) => s.id));
  const complete = new Set<string>();
  const originals = new Map(data.shapes.map((s) => [s.id, s]));
  for (const s of copy.shapes) {
    const set = originals.get(s.id)?.variantSet;
    if (set) complete.add(set);
  }
  for (const s of data.shapes) if (s.variantSet && !included.has(s.id)) complete.delete(s.variantSet);
  const sets = data.variantSets?.filter((set) => complete.has(set.id));
  return {
    ...copy,
    title: 'Selection',
    ...(sets?.length ? { variantSets: sets } : {}),
    shapes: copy.shapes.map((s) => {
      const source = originals.get(s.id)!;
      const member = source.variantSet && complete.has(source.variantSet);
      return {
        ...s,
        style: undefined,
        library: member ? true : undefined,
        variantSet: member ? source.variantSet : undefined,
        variantValues: member ? source.variantValues : undefined,
      };
    }),
  };
}

// A portable page fragment already excludes hidden layers and comments. Paste
// assigns new shape IDs in order. Never reuse a definition ID in another board.
export function placePage(data: DocumentData, scene: Shape[], center: Point, at?: Point) {
  const shapes = placeFragment(data, scene, center, at);
  if (!data.variantSets?.length) return { shapes };
  const keys = new Map(data.variantSets.map((set) => [set.id, uid()]));
  const variantSets = data.variantSets.map((set) => ({ ...set, id: keys.get(set.id)! }));
  if (shapes.length !== data.shapes.length) throw Error('Incomplete page fragment');
  return {
    variantSets,
    shapes: shapes.map((s, i) => {
      const source = data.shapes[i];
      if (!source.variantSet) return s;
      return {
        ...s,
        library: true,
        variantSet: keys.get(source.variantSet),
        variantValues: source.variantValues,
      };
    }),
  };
}
function bounds(items: Shape[]) {
  return canvasOverviewBounds(projectScene(items.filter((s) => s.kind !== 'wire' && s.kind !== 'comment')));
}
export function placeFragment(data: DocumentData, scene: Shape[], center: Point, at?: Point) {
  const area = bounds(data.shapes);
  const location = { ...(at ?? center) };
  if (
    !at &&
    scene.some((s) => {
      const b = canvasOverviewBounds([s]);
      return (
        b.x < location.x + area.width / 2 + 48 &&
        b.x + b.width > location.x - area.width / 2 - 48 &&
        b.y < location.y + area.height / 2 + 48 &&
        b.y + b.height > location.y - area.height / 2 - 48
      );
    })
  ) {
    const used = canvasOverviewBounds(scene);
    location.x = used.x + used.width + 80 + area.width / 2;
  }
  return pasteFragment(data, location);
}
export function PageImport({
  data,
  choose,
  close,
}: {
  data: DocumentData;
  choose: (id: string) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pages = data.pages ?? [firstSheet];
  const [id, select] = useState(pages[0].id);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="pr-import-page"
      ref={dialog}
      onCancel={close}
      aria-label="Insert a page"
      onKeyDown={(e) => e.stopPropagation()}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          choose(id);
        }}
      >
        <strong>Insert a page</strong>
        <p>{data.title}</p>
        <label>
          Source page
          <select value={id} onChange={(e) => select(e.target.value)}>
            {pages.map((page, i) => (
              <option key={page.id} value={page.id}>
                {i + 1}. {page.name}
              </option>
            ))}
          </select>
        </label>
        <small>
          Copies editable objects. Hidden layers, comments and outside links stay in the original.
        </small>
        <footer>
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button type="submit">Insert page</button>
        </footer>
      </form>
    </dialog>
  );
}
