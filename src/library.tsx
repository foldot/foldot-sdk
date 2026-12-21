import { ancestors } from './contract';
import { useState } from 'react';
import { X, LocateFixed } from 'lucide-react';
import { uid, type Shape, type Board, firstSheet } from './model';
import { vector } from './scene';
import { Btn } from './controls';

export function instantiate(master: Shape, x: number, y: number, page = firstSheet.id): Shape {
  if (master.instanceOf || ['frame', 'comment', 'wire'].includes(master.kind))
    throw Error('Choose an original object');
  return {
    ...master,
    id: uid(),
    x: x - master.width / 2,
    y: y - master.height / 2,
    instanceOf: master.id,
    overrides: [],
    parent: undefined,
    page: page === firstSheet.id ? undefined : page,
    group: undefined,
    style: undefined,
    branchOf: undefined,
    library: undefined,
    locked: undefined,
    hidden: undefined,
    to: undefined,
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
  close,
  reveal,
}: {
  board: Board;
  insert: (s: Shape) => void;
  close: () => void;
  reveal: (id: string) => boolean;
}) {
  const [query, search] = useState('');
  const matches = componentLibrary(board).filter((s) =>
    [s.kind, s.name, s.text].some((value) =>
      value?.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
    ),
  );
  const [limit, more] = useState(40);
  return (
    <aside className="pr-pop pr-library">
      <header>
        <b>Components</b>
        <Btn label="Close library" run={close}>
          <X />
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
        {matches.slice(0, limit).map((s) => {
          const name = s.name || s.text || s.kind;
          const preview = vector([{ ...s, x: 0, y: 0, to: undefined }]);
          return (
            <div key={s.id}>
              <button className="pr-library-card" aria-label={'Insert ' + name} onClick={() => insert(s)}>
                <img alt="" src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(preview.svg)} />
                <span>{name}</span>
              </button>
              <Btn label={'Go to ' + name} run={() => reveal(s.id)}>
                <LocateFixed />
              </Btn>
            </div>
          );
        })}
      </div>
      {matches.length > limit && <button onClick={() => more(limit + 40)}>More components</button>}
    </aside>
  );
}
