import { Fragment } from 'react';
import { variantCaption } from './variants';
import { canGroupComponents } from './component-groups';
import { ancestors } from './contract';
import { useState } from 'react';
import { X, LocateFixed } from 'kubai-icons-react/line';
import { uid, type Shape, type Board, firstSheet } from './model';
import { vector } from './scene';
import { Btn } from './controls';

export function instantiate(master: Shape, x: number, y: number, page = firstSheet.id): Shape {
  if (master.instanceOf || ['frame', 'comment', 'wire'].includes(master.kind))
    throw Error('Choose an original object');
  return {
    ...master,
    storySlot: undefined,
    sourceWire: undefined,
    designChange: undefined,
    id: uid(),
    x: x - master.width / 2,
    y: y - master.height / 2,
    instanceOf: master.id,
    overrides: [],
    parent: undefined,
    page: page === firstSheet.id ? undefined : page,
    group: undefined,
    style: undefined,
    textStyle: undefined,
    branchOf: undefined,
    library: undefined,
    variantSet: undefined,
    variantValues: undefined,
    locked: undefined,
    hidden: undefined,
    to: undefined,
    interaction: undefined,
    assignment: undefined,
    condition: undefined,
    displayVariable: undefined,
    z: Date.now(),
  };
}
export function componentLibrary(board: Board) {
  const shapes = board.get().shapes;
  const ids = new Map(shapes.map((s) => [s.id, s]));
  return shapes.filter(
    (s) => s.library && !s.hidden && !s.instanceOf && !ancestors(s, ids).some((f) => f.hidden),
  );
}
export function swapInstance(board: Board, id: string, masterId: string) {
  const items = new Map(board.get().shapes.map((item) => [item.id, item]));
  const s = items.get(id),
    master = items.get(masterId);
  if (
    !s?.instanceOf ||
    !master?.library ||
    master.instanceOf ||
    master.kind !== s.kind ||
    (s.kind === 'embed' && master.component !== s.component) ||
    master.hidden ||
    ancestors(master, items).some((f) => f.hidden) ||
    s.locked ||
    ancestors(s, items).some((f) => f.locked)
  )
    throw Error('Choose a compatible component');
  if (s.instanceOf !== masterId) board.update(id, { instanceOf: masterId, style: undefined });
}
export function ComponentLibrary({
  board,
  insert,
  insertGroup,
  close,
  reveal,
}: {
  board: Board;
  insert: (s: Shape) => void;
  insertGroup: (id: string) => void;
  close: () => void;
  reveal: (id: string) => boolean;
}) {
  const [query, search] = useState('');
  const groups = new Map<string, Shape[]>();
  for (const s of board.get().shapes)
    if (s.group) {
      if (!groups.has(s.group)) groups.set(s.group, []);
      groups.get(s.group)!.push(s);
    }
  for (const [id, items] of groups)
    if (!canGroupComponents(items) || items.some((s) => !s.library)) groups.delete(id);
  const membership = new Map<string, string>();
  const wires = new Map<string, Shape[]>();
  for (const [id, items] of groups) {
    for (const item of items) membership.set(item.id, id);
    wires.set(id, []);
  }
  for (const edge of board.get().shapes) {
    if (edge.kind !== 'wire' || !edge.from || !edge.to) continue;
    const group = membership.get(edge.from);
    if (group && membership.get(edge.to) === group) wires.get(group)!.push(edge);
  }
  const sets = new Map(board.get().variantSets?.map((t) => [t.id, t]));
  const terms = query.trim().toLocaleLowerCase().split(/\s+/);
  const matches = componentLibrary(board).flatMap((s) => {
    const group = s.group ? groups.get(s.group) : undefined;
    if (group && group[0] !== s) return [];
    const items = group ?? [s];
    const family = s.variantSet ? sets.get(s.variantSet) : undefined;
    const words = items
      .flatMap((item) => [
        item.kind,
        item.name,
        item.text,
        family?.name,
        ...(family?.axes ?? []),
        ...(item.variantValues ?? []),
      ])
      .join(' ')
      .toLocaleLowerCase();
    if (!terms.every((term) => words.includes(term))) return [];
    return [{ s, group, family }];
  });
  const familySize = new Map<string, number>();
  for (const { family } of matches)
    if (family) familySize.set(family.id, (familySize.get(family.id) ?? 0) + 1);
  matches.sort((a, b) => (a.family?.id ?? '').localeCompare(b.family?.id ?? ''));
  const [limit, more] = useState(40);
  return (
    <aside className="pr-pop pr-library">
      <header>
        <b>Components</b>
        <Btn label="Close library" run={close}>
          <X trigger="auto" />
        </Btn>
      </header>
      <input
        type="search"
        aria-label="Search components"
        placeholder="Search components"
        value={query}
        onChange={(e) => {
          search(e.target.value);
          more(40);
        }}
      />
      {!matches.length && (
        <p>{query ? 'No matching components' : 'Select an object and choose Properties → Add to library.'}</p>
      )}
      <div className="pr-library-grid">
        {matches.slice(0, limit).map(({ s, group, family }, i) => {
          const name = family
            ? family.name + ' · ' + variantCaption(s)
            : (s.name || s.text || s.kind) + (group ? ' · ' + group.length + ' objects' : '');
          const preview = vector(
            group
              ? [...group.map((item) => ({ ...item, parent: undefined })), ...wires.get(s.group!)!]
              : [{ ...s, x: 0, y: 0, to: undefined, parent: undefined }],
          );
          return (
            <Fragment key={s.id}>
              {family && matches[i - 1]?.family !== family && (
                <header className="pr-set-heading">
                  <strong>{family.name}</strong>
                  <small>
                    {familySize.get(family.id)} · {family.axes.join(' / ')}
                  </small>
                </header>
              )}
              <div>
                <button
                  className="pr-library-card"
                  aria-label={'Insert ' + name}
                  onClick={() => (group ? insertGroup(s.group!) : insert(s))}
                >
                  <img alt="" src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(preview.svg)} />
                  {family ? (
                    <span title={name} className="pr-set-card">
                      <b>{s.name || s.text || s.kind}</b>
                      {variantCaption(s)}
                    </span>
                  ) : (
                    <span>{name}</span>
                  )}
                </button>
                <Btn label={'Go to ' + name} run={() => reveal(s.id)}>
                  <LocateFixed trigger="auto" />
                </Btn>
              </div>
            </Fragment>
          );
        })}
      </div>
      {matches.length > limit && <button onClick={() => more(limit + 40)}>More components</button>}
    </aside>
  );
}
