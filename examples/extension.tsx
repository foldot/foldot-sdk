import { Board, Pinraft, shape, type Extension, type Command, type Components } from '@pinraft/react';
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
  return (
    <div style={{ height: '100dvh' }}>
      <Pinraft
        board={board}
        components={components}
        extensions={extensions}
        commands={commands}
        renderToolbar={({ selection }) => (
          <output style={{ position: 'absolute', bottom: 16, left: 16 }}>{selection.length} selected</output>
        )}
      />
    </div>
  );
}
