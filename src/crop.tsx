import { imageWindow, refocus } from './image-window';
import { useRef, useState, useEffect } from 'react';
import { type Shape } from './contract';

export function Photo({ image }: { image: Shape }) {
  const { left: x, top: y, width, height } = imageWindow(image);
  return (
    <span
      style={{ display: 'block', width: '100%', height: '100%', overflow: 'hidden', borderRadius: 'inherit' }}
    >
      <img
        alt={image.text}
        draggable={false}
        src={image.source}
        style={{
          display: 'block',
          objectFit: 'cover',
          width: width * 100 + '%',
          height: height * 100 + '%',
          maxWidth: 'none',
          transform: 'translate(' + -100 * x + '%,' + -100 * y + '%)',
        }}
      />
    </span>
  );
}
export function CropDialog({
  image,
  close,
  apply,
}: {
  image: Shape;
  close: () => void;
  apply: (result: Shape) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; start: { x: number; y: number } } | null>(null);
  const [aspect, loaded] = useState(image.crop?.aspect ?? image.width / image.height);
  const [ratio, setRatio] = useState(image.width / image.height);
  const [zoom, magnify] = useState(image.crop?.zoom ?? 1);
  const [anchor, pan] = useState<{ x: number; y: number }>();
  const [preset, choose] = useState('Current');
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    const img = new Image();
    img.onload = () => loaded(img.naturalWidth / img.naturalHeight);
    img.src = image.source!;
    return () => {
      img.onload = null;
      d.close();
    };
  }, []);
  const c = image.crop ?? { x: 0, y: 0, zoom: 1 };
  const original = imageWindow(image);
  const start = c.aspect
    ? { x: original.left + 0.5 / original.width, y: original.top + 0.5 / original.height }
    : {
        x: 0.5 + (c.x + 0.5 / c.zoom - 0.5) / Math.max(1, (aspect * image.height) / image.width),
        y: 0.5 + (c.y + 0.5 / c.zoom - 0.5) / Math.max(1, image.width / image.height / aspect),
      };
  const next = refocus(image, aspect, ratio, zoom, anchor ?? start);
  const view = imageWindow(next);
  const center = { x: view.left + 0.5 / view.width, y: view.top + 0.5 / view.height };
  const save = () => apply(next);
  return (
    <dialog
      className="pr-crop"
      ref={dialog}
      aria-label="Crop image"
      onCancel={close}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          save();
        }
      }}
      onKeyUp={(e) => e.stopPropagation()}
      onPaste={(e) => e.stopPropagation()}
    >
      <strong>Crop image</strong>
      <div className="pr-crop-presets">
        {Object.entries({
          Current: image.width / image.height,
          Original: aspect,
          '1:1': 1,
          '4:3': 4 / 3,
          '16:9': 16 / 9,
          '9:16': 9 / 16,
          Custom: ratio,
        }).map(([key, value]) => (
          <button
            key={key}
            aria-pressed={preset === key}
            onClick={() => {
              choose(key);
              setRatio(value);
              pan(center);
            }}
          >
            {key}
          </button>
        ))}
      </div>
      {preset === 'Custom' && (
        <label>
          Aspect ratio
          <input
            aria-label="Custom aspect ratio"
            type="range"
            min=".1"
            max="4"
            step=".01"
            value={ratio}
            onChange={(e) => setRatio(Number(e.target.value))}
          />
          {ratio.toFixed(2)}
        </label>
      )}
      <div
        className="pr-crop-window"
        tabIndex={0}
        aria-label="Drag or use arrow keys to reposition"
        style={{
          aspectRatio: ratio,
          width: 'min(100%, ' + 42 * ratio + 'dvh)',
        }}
        onKeyDown={(e) => {
          if (!e.key.startsWith('Arrow')) return;
          e.preventDefault();
          const step = e.shiftKey ? 0.1 : 0.01;
          pan({
            x: center.x + (e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0) / view.width,
            y: center.y + (e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0) / view.height,
          });
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: center };
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const r = e.currentTarget.getBoundingClientRect();
          pan({
            x: d.start.x - (e.clientX - d.x) / r.width / view.width,
            y: d.start.y - (e.clientY - d.y) / r.height / view.height,
          });
        }}
      >
        <Photo image={next} />
      </div>
      <label>
        Zoom{' '}
        <input
          aria-label="Crop zoom"
          type="range"
          min="1"
          max="10"
          step=".01"
          value={zoom}
          onChange={(e) => {
            pan(center);
            magnify(Number(e.target.value));
          }}
        />
        {Math.round(zoom * 100)}%
      </label>
      <footer>
        <button
          onClick={() => {
            choose('Original');
            setRatio(aspect);
            magnify(1);
            pan({ x: 0.5, y: 0.5 });
          }}
        >
          Reset
        </button>
        <button onClick={close}>Cancel</button>
        <button onClick={save}>Apply</button>
      </footer>
    </dialog>
  );
}
