import type { Shape } from './model';
import { layoutPositions } from './flow-layout';

// Keep the original origin for callers of this low-level helper. Interactive
// arrangement uses planFlowLayout to preserve the selection center.
export function arrangeFlow(nodes: Shape[], connections: { from: string; to: string }[]) {
  return layoutPositions(nodes, connections, 'right', 100, 96).nodes.map((node) => ({
    ...node,
    x: node.x + 80,
    y: node.y + 80,
  }));
}

export type Viewport = {
  x: number;
  y: number;
  zoom: number;
  width: number;
  height: number;
};

export function findSpace(nodes: readonly Shape[], width: number, height: number, viewport: Viewport) {
  const zoom = Math.max(0.1, Number(viewport.zoom) || 1);
  const centerX = viewport.width / 2 / zoom - viewport.x;
  const centerY = viewport.height / 2 / zoom - viewport.y;
  const visibleNodes = nodes;
  const maxRadius = Math.max(4, Math.ceil(Math.sqrt(visibleNodes.length)) + 2);

  const hasSpace = (x: number, y: number) =>
    visibleNodes.every(
      (node) =>
        x + width + 24 <= node.x ||
        node.x + node.width + 24 <= x ||
        y + height + 24 <= node.y ||
        node.y + node.height + 24 <= y,
    );

  for (let radius = 0; radius <= maxRadius; radius += 1) {
    const offsets: Array<[number, number]> = radius === 0 ? [[0, 0]] : [];
    for (let column = -radius; column <= radius; column += 1) {
      offsets.push([column, -radius], [column, radius]);
    }
    for (let row = -radius + 1; row < radius; row += 1) {
      offsets.push([-radius, row], [radius, row]);
    }

    for (const [column, row] of offsets) {
      const position = {
        x: centerX - width / 2 + column * (width + 32),
        y: centerY - height / 2 + row * (height + 40),
      };
      if (hasSpace(position.x, position.y)) return position;
    }
  }

  return { x: centerX - width / 2, y: centerY - height / 2 };
}
// Use rows rather than sorting on y alone: two slightly misaligned frames can share a row.
export function readingOrder(frames: Shape[]) {
  const rows: Shape[][] = [];
  for (const frame of [...frames].sort((a, b) => a.y - b.y)) {
    const row = rows[rows.length - 1];
    if (!row || frame.y >= row[0].y + row[0].height / 2) rows.push([frame]);
    else row.push(frame);
  }
  return rows.flatMap((row) => row.sort((a, b) => a.x - b.x));
}
