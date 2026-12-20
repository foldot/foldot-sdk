import type { ImageCrop, Shape } from './contract';
export function imageWindow(image: Pick<Shape, 'width' | 'height' | 'crop'>) {
  const { x, y, zoom, aspect } = image.crop ?? { x: 0, y: 0, zoom: 1 };
  if (!aspect) return { width: zoom, height: zoom, left: x, top: y };
  const ratio = image.width / image.height;
  const width = Math.max(1, aspect / ratio) * zoom,
    height = Math.max(1, ratio / aspect) * zoom;
  const clamp = (offset: number, length: number) => Math.max(0, Math.min(1 - 1 / length, offset));
  return { width, height, left: clamp(x, width), top: clamp(y, height) };
}
export function resizeCrop(image: Shape, ratio: number) {
  if (image.kind !== 'image' || !Number.isFinite(ratio) || ratio <= 0) throw Error('Invalid crop ratio');
  const width = Math.sqrt(image.width * image.height * ratio);
  const height = width / ratio;
  return {
    ...image,
    width,
    height,
    x: image.x + (image.width - width) / 2,
    y: image.y + (image.height - height) / 2,
  };
}
export function refocus(
  image: Shape,
  aspect: number,
  ratio: number,
  zoom: number,
  center: { x: number; y: number },
) {
  const next = resizeCrop(image, ratio);
  const crop: ImageCrop = { aspect, x: 0, y: 0, zoom };
  const { width, height } = imageWindow({ ...next, crop });
  const { left, top } = imageWindow({
    ...next,
    crop: { ...crop, x: center.x - 0.5 / width, y: center.y - 0.5 / height },
  });
  return { ...next, crop: { ...crop, x: left, y: top } };
}
