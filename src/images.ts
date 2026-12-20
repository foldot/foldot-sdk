import { shape, type Shape } from './contract';
import { importSVG } from './import-svg';
import { canvasOverviewBounds } from './viewport';

async function readImage(file: File) {
  if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
    if (file.size > 1000000) throw Error('Choose an SVG under 1 MB');
    try {
      return importSVG(await file.text(), { x: 0, y: 0 });
    } catch {
      throw Error('Unable to import SVG. Use simple shapes and single paths with solid colors.');
    }
  }
  if (file.size > 3500000 || !/^image\/(png|gif|webp|jpeg)$/.test(file.type))
    throw Error('Choose a PNG, JPEG, GIF or WebP under 3.5 MB');
  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error('Unable to read image'));
    reader.readAsDataURL(file);
  });
  const img = new Image();
  img.src = source;
  try {
    await img.decode();
  } catch {
    throw Error('Unable to read image');
  }
  const scale = Math.min(1, 440 / Math.max(img.naturalWidth, img.naturalHeight));
  const width = img.naturalWidth * scale,
    height = img.naturalHeight * scale;
  return [shape('image', -width / 2, -height / 2, { width, height, source })];
}

/** Parse all files before committing. Keep SVG parts in their source coordinates. */
export async function importImages(files: File[], center: { x: number; y: number }) {
  if (!files.length) return [];
  if (files.length > 50 || files.reduce((n, file) => n + file.size, 0) > 12000000)
    throw Error('Choose up to 50 files totaling 12 MB or less');
  const groups: Shape[][] = [];
  for (const file of files) groups.push(await readImage(file));
  const bounds = groups.map((group) => canvasOverviewBounds(group));
  const columns = Math.ceil(Math.sqrt(groups.length)),
    rows = Math.ceil(groups.length / columns);
  const w = Math.max(...bounds.map((b) => b.width)) + 24,
    h = Math.max(...bounds.map((b) => b.height)) + 24;
  const z = Date.now();
  let order = 0;
  return groups.flatMap((items, i) => {
    const x = center.x + ((i % columns) - (columns - 1) / 2) * w;
    const y = center.y + (Math.floor(i / columns) - (rows - 1) / 2) * h;
    return items.map((s) => ({ ...s, x: s.x + x, y: s.y + y, z: z + order++ / 1000 }));
  });
}
