import { useRef, useState, useEffect } from 'react';
import { cropImage, type Shape, type ImageCrop } from './contract';
const full = { x: 0, y: 0, zoom: 1 };
export function Photo({ image }: { image: Shape }) {
  const { x, y, zoom } = image.crop ?? full;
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
          width: zoom * 100 + '%',
          height: zoom * 100 + '%',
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
  apply: (crop?: ImageCrop) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; start: ImageCrop } | null>(null);
  const [c, update] = useState(image.crop ?? full);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  function move(x: number, y: number, zoom = c.zoom) {
    const clamp = (v: number) => Math.min(1 - 1 / zoom, Math.max(0, v));
    update({ x: clamp(x), y: clamp(y), zoom });
  }
  const save = () => apply(cropImage(image, c).crop);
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
      <div
        className="pr-crop-window"
        tabIndex={0}
        aria-label="Drag or use arrow keys to reposition"
        style={{
          aspectRatio: image.width / image.height,
          width: 'min(100%, ' + (46 * image.width) / image.height + 'dvh)',
        }}
        onKeyDown={(e) => {
          if (!e.key.startsWith('Arrow')) return;
          e.preventDefault();
          const step = (e.shiftKey ? 0.1 : 0.01) / c.zoom;
          move(
            c.x + (e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0),
            c.y + (e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0),
          );
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: c };
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const r = e.currentTarget.getBoundingClientRect();
          move(
            d.start.x - (e.clientX - d.x) / r.width / c.zoom,
            d.start.y - (e.clientY - d.y) / r.height / c.zoom,
          );
        }}
      >
        <Photo image={{ ...image, crop: c }} />
      </div>
      <label>
        Zoom{' '}
        <input
          aria-label="Crop zoom"
          type="range"
          min="1"
          max="10"
          step=".01"
          value={c.zoom}
          onChange={(e) => {
            const z = Number(e.target.value),
              shift = 0.5 / c.zoom - 0.5 / z;
            move(c.x + shift, c.y + shift, z);
          }}
        />
        {Math.round(c.zoom * 100)}%
      </label>
      <footer>
        <button onClick={() => update(full)}>Reset</button>
        <button onClick={close}>Cancel</button>
        <button onClick={save}>Apply</button>
      </footer>
    </dialog>
  );
}
