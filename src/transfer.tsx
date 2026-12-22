import { useLayoutEffect, useRef, useState } from 'react';
import { descendants, firstSheet, uid, variableBindings, type Shape, type DocumentData } from './contract';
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
  const copy = copyFragment(visible, selection ?? visible.map((s) => s.id), data.variables);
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
        library: member ? true : undefined,
        variantSet: member ? source.variantSet : undefined,
        variantValues: member ? source.variantValues : undefined,
      };
    }),
  };
}

function uniqueNames<T extends { name: string }>(
  previous: readonly T[] | undefined,
  additions: T[] | undefined,
  max: number,
) {
  const taken = new Set(previous?.map((s) => s.name));
  return additions?.map((item) => {
    let name = item.name;
    for (let i = 2; taken.has(name); i++) {
      const suffix = ' (' + i + ')';
      name = item.name.slice(0, max - suffix.length).trimEnd() + suffix;
    }
    taken.add(name);
    return name === item.name ? item : { ...item, name };
  });
}
export function importedResources(prior: DocumentData, incoming: PageResources): PageResources {
  return {
    styles: uniqueNames(prior.styles, incoming.styles, 100),
    variables: uniqueNames(prior.variables, incoming.variables, 80),
    colorModes: uniqueNames(prior.colorModes, incoming.colorModes, 80),
    variantSets: uniqueNames(prior.variantSets, incoming.variantSets, 80),
  };
}
// Full-page insertion keeps only the palettes bound to visible artwork. A
// plain selection stays portable and never carries the surrounding library.
export type PageResources = Pick<DocumentData, 'variantSets' | 'styles' | 'colorModes' | 'variables'>;
/** Reuse current definitions only for a copy from this editor. Other boards may use the same IDs. */
export function bindPastedVariables(data: DocumentData, shapes: Shape[], local?: DocumentData) {
  if (!data.variables?.length) return { shapes };
  const known = new Map(local?.variables?.map((v) => [v.id, v.initial]));
  const mapping = new Map<string, string>();
  const variables = data.variables.flatMap((v) => {
    const existing = typeof known.get(v.id) === typeof v.initial;
    const id = existing ? v.id : uid();
    mapping.set(v.id, id);
    return existing ? [] : [{ ...v, id }];
  });
  return {
    variables,
    shapes: shapes.map((s) => ({ ...s, ...variableBindings(s, (id) => mapping.get(id)) })),
  };
}
export function placePage(
  data: DocumentData,
  scene: Shape[],
  center: Point,
  at?: Point,
  original?: DocumentData,
): PageResources & { shapes: Shape[] } {
  const { shapes, variables } = bindPastedVariables(data, placeFragment(data, scene, center, at));
  if (!data.variantSets?.length && !original?.colorModes?.length && !data.variables?.length)
    return { shapes };
  if (shapes.length !== data.shapes.length) throw Error('Incomplete page fragment');
  const sets = new Map(data.variantSets?.map((set) => [set.id, uid()]));
  const variantSets = data.variantSets?.map((set) => ({ ...set, id: sets.get(set.id)! }));
  const source = new Map(original?.shapes.map((s) => [s.id, s]));
  const modeIds = new Set(data.shapes.map((s) => source.get(s.id)?.colorMode).filter(Boolean));
  const styleIds = new Set(data.shapes.map((s) => source.get(s.id)?.style).filter(Boolean));
  const colors = new Map<string, string>(),
    modes = new Map<string, string>();
  const styles = modeIds.size
    ? original?.styles
        ?.filter((t) => styleIds.has(t.id))
        .map((t) => {
          const id = uid();
          colors.set(t.id, id);
          return { ...t, id };
        })
    : undefined;
  const colorModes = original?.colorModes
    ?.filter((m) => modeIds.has(m.id))
    .map((m) => {
      const id = uid();
      modes.set(m.id, id);
      const values = Object.fromEntries(
        Object.entries(m.values)
          .filter(([id]) => colors.has(id))
          .map(([id, v]) => [colors.get(id)!, v]),
      );
      return { ...m, id, values };
    });
  return {
    variantSets,
    styles,
    variables,
    colorModes,
    shapes: shapes.map((s, i) => {
      const item = data.shapes[i];
      const raw = source.get(item.id);
      // A full page can restore the original mode binding and drop the
      // fallback paint override that portable fragments need.
      const linked = raw?.instanceOf ? source.get(raw.instanceOf)?.style : undefined;
      return {
        ...s,
        overrides: s.instanceOf && linked && colors.has(linked) ? raw?.overrides : s.overrides,
        style: raw?.style ? colors.get(raw.style) : undefined,
        colorMode: raw?.colorMode ? modes.get(raw.colorMode) : undefined,
        ...(item.variantSet
          ? { library: true, variantSet: sets.get(item.variantSet), variantValues: item.variantValues }
          : {}),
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
