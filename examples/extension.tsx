import { useRef, useState } from 'react';
import {
  Board,
  Pinraft,
  shape,
  type Extension,
  type Command,
  type Components,
  type EditorHandle,
} from '@pinraft/react';
import '@pinraft/react/styles.css';

const board = new Board();
const components: Components = {
  metric: ({ shape }) => (
    <strong>
      {shape.text} · {shape.props?.value}
    </strong>
  ),
};
const extensions: Record<string, Extension> = {
  metric: {
    label: 'Insert metric',
    draw: { label: 'Draw metric' },
    create: (x, y) => shape('embed', x - 90, y - 50, { text: 'Orders', props: { value: '42' } }),
    inspector: (item, update) => (
      <button onClick={() => update({ props: { value: String(Number(item.props?.value) + 1) } })}>
        Increment
      </button>
    ),
  },
};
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
      <Pinraft
        board={board}
        editorRef={editor}
        onViewportChange={(view) => zoom(view.zoom)}
        components={components}
        extensions={extensions}
        commands={commands}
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
