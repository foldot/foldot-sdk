import { useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ancestors,
  createsCycle,
  Board,
  Foldot,
  defineWidget,
  shape,
  wire,
  type Shape,
  type EditorHandle,
} from '@foldot/react';
import { Plus, Crosshair, Check, Code as Code2, ArrowUpRight } from 'kubai-icons-react/line';
import '@foldot/react/styles.css';
import './workspace.css';

type Task = { title: string; percent: number; team: string; tint: string };
const task = defineWidget<Task>({
  id: 'work-card',
  label: 'Insert task',
  drawLabel: 'Draw task',
  width: 244,
  height: 148,
  initial: () => ({ title: 'New task', percent: 0, team: 'Design', tint: '#157d68' }),
  parse(input) {
    const v = input as Task;
    if (
      typeof v?.title !== 'string' ||
      typeof v.team !== 'string' ||
      !Number.isInteger(v.percent) ||
      v.percent < 0 ||
      v.percent > 100 ||
      !/^#[0-9a-f]{6}$/i.test(v.tint)
    )
      throw Error('Invalid task');
    return v;
  },
  fallback: (t) => t.title,
  picture: (value, item) => {
    const w = Math.max(item.width - 40, 1);
    return [
      shape('text', 20, 12, {
        width: w,
        height: 24,
        text: value.team,
        ink: value.tint,
        align: 'left',
        bold: true,
        size: 15,
      }),
      shape('text', 20, 44, { width: w, height: 48, text: value.title, align: 'left', bold: true, size: 21 }),
      shape('rect', 20, 111, { width: w * 0.72, height: 6, fill: '#d9e6eb', radius: 3 }),
      ...(value.percent
        ? [
            shape('rect', 20, 111, {
              width: (w * 0.72 * value.percent) / 100,
              height: 6,
              fill: value.tint,
              radius: 3,
            }),
          ]
        : []),
      shape('text', item.width - 77, 101, {
        width: 58,
        height: 26,
        text: value.percent + '%',
        align: 'right',
        size: 15,
      }),
    ];
  },
  render: ({ value: v, set }) => (
    <div className="task-card">
      <div>
        <span style={{ color: v.tint }}>{v.team}</span>
        {set && v.percent < 100 ? (
          <button
            type="button"
            data-foldot-control=""
            className="task-finish"
            aria-label={'Complete ' + v.title}
            onClick={() => set({ percent: 100 })}
          >
            <Check trigger="parent" size={16} /> Done
          </button>
        ) : (
          v.percent === 100 && <Check trigger="parent" size={16} color={v.tint} />
        )}
      </div>
      <strong>{v.title}</strong>
      <div>
        <progress style={{ accentColor: v.tint }} max="100" value={v.percent} />
        <b>{v.percent}%</b>
      </div>
    </div>
  ),
  inspector: ({ value: v, set }) => (
    <>
      <b>Task details</b>
      <label>
        Task title
        <input
          key={v.title}
          aria-label="Task title"
          defaultValue={v.title}
          onBlur={(e) => set({ title: e.target.value.trim() || v.title })}
        />
      </label>
      <button onClick={() => set({ percent: Math.min(100, v.percent + 10) })}>Advance 10%</button>
    </>
  ),
});
const data: Task[] = [
  { title: 'User interviews', percent: 100, team: 'Research', tint: '#167568' },
  { title: 'Flow prototype', percent: 60, team: 'Design', tint: '#6147c4' },
  { title: 'Usability study', percent: 30, team: 'Research', tint: '#167568' },
  { title: 'Accessibility pass', percent: 10, team: 'Engineering', tint: '#b25d18' },
  { title: 'Beta rollout', percent: 0, team: 'Release', tint: '#2a5cb8' },
];
const positions = [
  [0, 180],
  [332, 180],
  [664, 65],
  [664, 295],
  [996, 180],
];
const cards = data.map((v, i) => ({
  ...task.create(positions[i][0], positions[i][1], v),
  fill: '#ffffff',
  text: v.title,
  z: i,
}));
const board = new Board({
  version: 1,
  title: 'Release plan',
  grid: 'dots',
  paper: '#f4f6fa',
  shapes: [
    ...cards,
    ...[
      [0, 1],
      [1, 2],
      [1, 3],
      [2, 4],
      [3, 4],
    ].map(([a, b]) => wire(cards[a], cards[b])),
    shape('text', -120, -160, {
      width: 1180,
      height: 68,
      align: 'left',
      bold: true,
      size: 44,
      text: 'From research to release',
      ink: '#172637',
    }),
    shape('text', -120, -82, {
      width: 1180,
      height: 52,
      align: 'left',
      size: 22,
      text: 'Select a task to update its progress. Every change can be undone.',
      ink: '#52647b',
    }),
  ],
});
const editable = (s: Shape) => {
  const items = new Map(board.get().shapes.map((v) => [v.id, v]));
  return !s.locked && !ancestors(s, items).some((v) => v.locked);
};
const patch = (s: Shape, percent: number) => {
  if (editable(s)) task.update(board, s.id, { percent });
};
function Workspace() {
  const editor = useRef<EditorHandle | null>(null);
  const doc = useSyncExternalStore(board.subscribe, board.get);
  const [selection, select] = useState<string[]>([]);
  const [inspect, toggle] = useState(false);
  const tasks = doc.shapes.filter((s) => {
    if (s.component !== 'work-card' || s.kind !== 'embed') return false;
    try {
      task.read(s);
      return true;
    } catch {
      return false;
    }
  });
  const active = tasks.find((s) => selection.length === 1 && s.id === selection[0]);
  const value = active ? task.read(active) : null;
  const add = () => {
    const api = editor.current;
    if (!api) return;
    const card = task.create(api.center.x, api.center.y + 160, {
      title: 'Task ' + (tasks.length + 1),
      team: 'Design',
      percent: 0,
      tint: '#157d68',
    });
    api.insert([{ ...card, fill: '#ffffff' }]);
  };
  return (
    <div className="workspace">
      <header className="host-bar">
        <strong>
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 32 32" fill="none">
            <path d="M3 11 11 3h19l-8 8H3Z" fill="#12AD95" />
            <path d="M3 11h9v12l-9 7Z" fill="#00665F" />
            <path d="M3 21 11 13h12l-8 8Z" fill="#45CFAC" />
            <circle cx="23.5" cy="24.5" r="4.5" fill="#FC693D" />
          </svg>{' '}
          Foldot <span>React SDK</span>
        </strong>
        <button onClick={() => editor.current?.fit()}>
          <Crosshair trigger="auto" size={16} />
          Fit board
        </button>
        <button onClick={() => toggle(!inspect)} aria-pressed={inspect}>
          <Code2 trigger="auto" size={16} />
          Data
        </button>
        <button className="primary" onClick={add}>
          <Plus trigger="auto" size={16} />
          New task
        </button>
      </header>
      <div className="work">
        <section>
          <Foldot
            density="compact"
            board={board}
            editorRef={editor}
            connectionRule={(proposal) => {
              if (proposal.source.component !== 'work-card' || proposal.target.component !== 'work-card')
                return 'Connect two task cards.';
              if (createsCycle(proposal)) return 'This dependency would create a cycle.';
            }}
            extensions={task.extensions}
            components={task.components}
            onSelectionChange={select}
            commands={[
              {
                id: 'complete',
                contextMenu: true,
                label: 'Complete task',
                enabled: () => !!active && editable(active),
                run: () => {
                  if (active) patch(active, 100);
                },
              },
            ]}
          />
        </section>
        <aside className="task-list">
          <h2>Release plan</h2>
          <p>
            {tasks.filter((s) => task.read(s).percent === 100).length} of {tasks.length} tasks complete
          </p>
          {tasks.map((item) => {
            const v = task.read(item);
            return (
              <button
                key={item.id}
                aria-pressed={item.id === active?.id}
                onClick={() => {
                  const api = editor.current;
                  if (!api) return;
                  const { center, zoom, width, height } = api.viewport;
                  if (
                    !item.parent &&
                    (item.page ?? 'first') === api.page &&
                    (Math.abs(item.x + item.width / 2 - center.x) + item.width / 2) * zoom < width / 2 - 62 &&
                    (Math.abs(item.y + item.height / 2 - center.y) + item.height / 2) * zoom < height / 2 - 78
                  )
                    api.select([item.id]);
                  else api.reveal(item.id);
                }}
              >
                <i style={{ background: v.tint }} />
                {v.title}
                <small>{v.percent}%</small>
                <ArrowUpRight trigger="auto" size={13} />
              </button>
            );
          })}
          {value && active ? (
            <div className="task-editor">
              <strong>{value.title}</strong>
              <label>
                Progress <b>{value.percent}%</b>
              </label>
              <input
                aria-label="Task progress"
                type="range"
                value={value.percent}
                disabled={!editable(active)}
                onChange={(e) => patch(active, Number(e.target.value))}
              />
              <button
                disabled={!editable(active) || value.percent === 100}
                onClick={() => patch(active, 100)}
              >
                Mark complete
              </button>
            </div>
          ) : (
            <p>Choose a task in this list to find it on the canvas.</p>
          )}
          {inspect && (
            <pre>
              {JSON.stringify(
                active ? task.read(active) : { contract: board.graph().contract, objects: doc.shapes.length },
                null,
                2,
              )}
            </pre>
          )}
        </aside>
      </div>
    </div>
  );
}
createRoot(document.querySelector('main')!).render(<Workspace />);
