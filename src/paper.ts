type Box = { left: number; top: number; width: number; height: number };
type ElementGeometry = { x: number; y: number; width: number; height: number; angle: number };
type View = { scrollX: number; scrollY: number; zoom: { value: number }; width: number; height: number };

// The rotation handle stays the same size at every zoom level.
const inset = 8;

export function canvasToolbarPosition(
  item: ElementGeometry,
  view: View,
  toolbar: Pick<Box, 'width' | 'height'>,
  obstacles: readonly Box[] = [],
  touch = false,
  keepRow = false,
): { left: number; top: number; maxWidth?: number } | undefined {
  const handleClearance = touch ? 72 : 40;
  const handleRadius = touch ? 22 : 12;
  const scale = view.zoom.value;
  const cx = (item.x + item.width / 2 + view.scrollX) * scale;
  const cy = (item.y + item.height / 2 + view.scrollY) * scale;
  const sin = Math.sin(item.angle);
  const cos = Math.cos(item.angle);
  const dx = ((item.width * Math.abs(cos) + item.height * Math.abs(sin)) * scale) / 2;
  const dy = ((item.height * Math.abs(cos) + item.width * Math.abs(sin)) * scale) / 2;
  const { width, height } = toolbar;
  if (cx + dx < 0 || cy + dy < 0 || cx - dx > view.width || cy - dy > view.height) return;
  const limitX = view.width - width - inset,
    limitY = view.height - height - inset;
  const left = Math.max(inset, Math.min(cx - width / 2, limitX));
  const top = Math.max(inset, Math.min(cy - height / 2, limitY));
  // After rotation a corner may be outside the item even when its
  // axis-aligned bounding box spans the viewport. Test the item axes too.
  const corners = [
    { left: inset, top: inset },
    { left: limitX, top: inset },
    { left: inset, top: limitY },
    { left: limitX, top: limitY },
  ].filter((p) => {
    const x = p.left + width / 2 - cx;
    const y = p.top + height / 2 - cy;
    const gapX =
      Math.abs(x * cos + y * sin) - (item.width * scale + width * Math.abs(cos) + height * Math.abs(sin)) / 2;
    const gapY =
      Math.abs(y * cos - x * sin) -
      (item.height * scale + height * Math.abs(cos) + width * Math.abs(sin)) / 2;
    return Math.max(gapX, gapY) >= handleClearance;
  });
  // Slide a wide toolbar past the tool rail before moving it beside the object.
  const horizontal = (top: number) => [
    { left, top },
    ...obstacles
      .filter((box) => box.left + box.width + inset <= cx && box.left + box.width + inset > left)
      .map((box) => ({ left: box.left + box.width + inset, top })),
    ...obstacles
      .filter((box) => box.left > cx && box.left < left + width + inset)
      .map((box) => ({ left: box.left - width - inset, top })),
  ];
  const outside = [
    ...horizontal(cy - dy - handleClearance - height),
    ...horizontal(cy + dy + handleClearance),
    { left: cx + dx + handleClearance, top },
    { left: cx - dx - handleClearance - width, top },
    ...corners,
  ];
  const fits = (p: Pick<Box, 'top' | 'left'>) =>
    p.left >= inset &&
    p.left <= limitX &&
    p.top >= inset &&
    p.top <= limitY &&
    !obstacles.some(
      (box) =>
        p.left + width + inset > box.left &&
        p.left < box.left + box.width + inset &&
        p.top + height + inset > box.top &&
        p.top < box.top + box.height + inset,
    );
  // While writing a horizontal flow, a side toolbar can hide the previous
  // labels. Use a scrollable gap beside the document or zoom controls.
  if (keepRow && view.height < 480 && view.width > view.height) {
    const edge = touch ? 12 : 16;
    const occupied = [...obstacles, {
      left: cx - dx - handleClearance,
      top: cy - dy - handleClearance,
      width: dx * 2 + handleClearance * 2,
      height: dy * 2 + handleClearance * 2,
    }];
    let best: { left: number; top: number; maxWidth: number } | undefined;
    for (const y of [view.height - height - edge, edge]) {
      if (y < edge || y > limitY || (y + height + inset > cy - dy && y < cy + dy + inset)) continue;
      const row = occupied
        .filter((b) => b.top < y + height + inset && b.top + b.height + inset > y)
        .sort((a, b) => a.left - b.left);
      let start = edge;
      for (const box of [...row, { left: view.width - edge + inset, width: 0 }]) {
        const space = Math.floor(Math.min(width, box.left - inset - start));
        if (space >= Math.min(200, width) && space > (best?.maxWidth ?? 0)) {
          best = { left: start, top: y, maxWidth: space };
        }
        start = Math.max(start, box.left + box.width + inset);
      }
    }
    if (best) return best;
  }
  const preferred = outside.find(fits);
  if (preferred) return preferred;

  // A wide selection bar can cover the entire label in a short landscape
  // window. Try a scrollable strip on either side before docking inside.
  const sides = [
    { start: Math.max(inset, cx + dx + handleClearance), end: view.width - inset },
    { start: inset, end: Math.min(view.width - inset, cx - dx - handleClearance) },
  ];
  for (const box of obstacles) {
    if (box.top >= top + height + inset || box.top + box.height + inset <= top) continue;
    for (const side of sides) {
      const start = box.left - inset,
        end = box.left + box.width + inset;
      if (start >= side.end || end <= side.start) continue;
      if (start - side.start > side.end - end) side.end = start;
      else side.start = end;
    }
  }
  const available = sides.sort((a, b) => b.end - b.start - (a.end - a.start))[0];
  const maxWidth = Math.floor(available.end - available.start);
  // In short landscape windows two full touch targets and the bar insets
  // fit beside a large group. Keep the middle of the artwork available.
  const minimum = touch ? (view.height < 480 && view.width > 680 ? 100 : 200) : 168;
  if (maxWidth >= Math.min(width, minimum) && top <= limitY)
    return { left: available.start, top, maxWidth: Math.min(width, maxWidth) };

  // A zoomed item can fill the viewport. Dock inside it, clear of the
  // rotation handle and the other canvas controls.
  const radius = (item.height * scale) / 2 + (touch ? 48 : 28);
  const handleX = cx + sin * radius;
  const handleY = cy - cos * radius;
  for (const y of [inset, limitY, ...obstacles.map((box) => box.top + box.height + inset), top]) {
    for (const x of [left, inset, limitX]) {
      const p = { left: x, top: y };
      if (
        fits(p) &&
        (handleX < x - handleRadius ||
          handleX > x + width + handleRadius ||
          handleY < y - handleRadius ||
          handleY > y + height + handleRadius)
      )
        return p;
    }
  }
}

export function canvasToolbarObstacles(viewport: HTMLElement) {
  const bounds = viewport.getBoundingClientRect();
  return Array.from(
    viewport.querySelectorAll(
      '.pr-top, .pr-actions, .pr-tools, .pr-zoom, .pr-inspector, .pr-shape-shelf, .pr-label-zoom, [data-add-branch]',
    ),
    (element) => {
      const box = element.getBoundingClientRect();
      return {
        left: box.left - bounds.left,
        top: box.top - bounds.top,
        width: box.width,
        height: box.height,
      };
    },
  ).filter((box) => box.width && box.height);
}
export const framePresets = {
  A4: [794, 1123],
  Letter: [816, 1056],
  '16:9': [896, 504],
  '4:3': [800, 600],
  '1:1': [600, 600],
  mobile: [390, 844],
  tablet: [768, 1024],
  desktop: [1440, 900],
} as const;

export const noteSizes = { S: 128, M: 192, L: 336 } as const;
export function paperGridSize(base: number, zoom: number) {
  const size = base * zoom;
  // Keep each fourth line aligned when a level becomes too dense to read.
  return size > 0 && Number.isFinite(size) ? size * 4 ** Math.ceil(Math.log(16 / size) / Math.log(4)) : 20;
}

export function paperOrigin(
  x: number,
  y: number,
  size: { width: number; height: number },
  state: { gridModeEnabled: boolean; gridSize: number },
) {
  const step = state.gridModeEnabled && state.gridSize;
  const snap = (value: number) => (step ? Math.round(value / step) * step : value);
  return { x: snap(x - size.width / 2), y: snap(y - size.height / 2) };
}

export const noteColors = [
  '#fff1a8',
  '#ffe667',
  '#ffcfa1',
  '#ffb46c',
  '#ffb6b4',
  '#ff8587',
  '#ffbfed',
  '#f98ce0',
  '#cec6ff',
  '#ada0f8',
  '#bad6ff',
  '#97c0ff',
  '#bcedff',
  '#94e2ff',
  '#abefe5',
  '#78e4da',
  '#9cf0b8',
  '#5ddd82',
  '#d3eea1',
  '#b0e454',
  '#ffffff',
  '#dad9d3',
  '#a6a49e',
  '#171717',
] as const;

export const inkColors = ['#1e1e1e', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5', '#ffffff'];
