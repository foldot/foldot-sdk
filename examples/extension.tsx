import { useRef, useState } from 'react';
import { Board, Foldot, shape, defineWidget, type Command, type EditorHandle } from '@pinraft/react';
import '@pinraft/react/styles.css';

const board = new Board();
const metric = defineWidget<{ count: number; label: string }>({
  id: 'metric',
  label: 'Insert metric',
  drawLabel: 'Draw metric',
  initial: () => ({ count: 42, label: 'Orders' }),
  parse(input) {
    const v = input as { count: number; label: string };
    if (!Number.isSafeInteger(v?.count) || typeof v.label !== 'string') throw Error('Invalid metric');
    return v;
  },
  fallback: () => 'Order metric',
  render: ({ value }) => (
    <strong>
      {value.label} · {value.count}
    </strong>
  ),
  inspector: ({ value, set }) => <button onClick={() => set({ count: value.count + 1 })}>Increment</button>,
});
const { components, extensions } = metric;
const commands: Command[] = [
  {
    id: 'highlight',
    label: 'Highlight selection',
    enabled: (ctx) => ctx.selection.length > 0,
    run: ({ board, selection }) =>
      board.transaction((draft) => {
        for (const s of selection) draft.set(s.id, { ...s, fill: '#acf3dc' });
      }),
  },
];
export default function Example() {
  const editor = useRef<EditorHandle | null>(null);
  const [scale, zoom] = useState(1);
  return (
    <div style={{ height: '100dvh' }}>
      <Foldot
        board={board}
        editorRef={editor}
        onViewportChange={(view) => zoom(view.zoom)}
        components={components}
        extensions={extensions}
        commands={commands}
        importers={{
          metric: async (file) => {
            const value = JSON.parse(await file.text());
            return { version: 1, title: 'Imported metric', shapes: [metric.create(0, 0, value)] };
          },
        }}
        renderToolbar={({ selection }) => (
          <output style={{ position: 'absolute', bottom: 16, left: 16 }}>{selection.length} selected</output>
        )}
      />
      <nav
        style={{
          position: 'absolute',
          bottom: 20,
          left: 200,
          background: 'white',
          padding: 10,
          borderRadius: 10,
        }}
      >
        <button onClick={() => editor.current?.startDrawing('metric')}>Place metric</button>
        <button onClick={() => editor.current?.setViewport({ x: 25, y: -10 }, 2)}>Inspect at 200%</button>
        <button
          onClick={() => {
            const api = editor.current;
            if (!api) return;
            const point = api.clientToBoard(api.boardToClient({ x: 30, y: 40 }));
            api.insert([shape('note', point.x, point.y, { text: 'Round trip' })]);
          }}
        >
          Insert at point
        </button>
        <button onClick={() => editor.current?.runCommand('highlight')}>Highlight</button>
        <button onClick={() => editor.current?.focusSelection()}>Fit selected</button>
        <output aria-label="Host zoom">{Math.round(scale * 100)}%</output>
      </nav>
    </div>
  );
}
