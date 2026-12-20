import { validate, type Shape } from './contract';
import type { Extension } from './inspector';

// A widget contributes native vector primitives in its own coordinates.
// Retain its original ID for connectors and never inject custom SVG markup.
export function exportWidgets(scene: Shape[], extensions?: Record<string, Extension>) {
  if (!extensions) return scene;
  const ids = new Set(scene.map((s) => s.id));
  let partId = 0;
  return scene.flatMap((item) => {
    if (item.kind !== 'embed' || !item.component || !Object.hasOwn(extensions, item.component)) return [item];
    const draw = extensions[item.component]?.picture;
    if (!draw) return [item];
    try {
      const parts = draw(item);
      if (!Array.isArray(parts) || !parts.length || parts.length > 1000) return [item];
      validate({ version: 1, title: 'Widget', shapes: parts });
      if (
        parts.some(
          (s) =>
            s.parent ||
            s.to ||
            s.instanceOf ||
            ['frame', 'embed', 'comment', 'wire', 'topic'].includes(s.kind),
        )
      )
        return [item];
      const c = Math.cos(item.angle),
        d = Math.sin(item.angle);
      const children = parts.map((s) => {
        const dx = s.x + s.width / 2 - item.width / 2,
          dy = s.y + s.height / 2 - item.height / 2;
        let id = 'part-' + partId++;
        while (ids.has(id)) id = 'part-' + partId++;
        ids.add(id);
        return {
          ...s,
          id,
          page: item.page,
          parent: item.parent,
          x: item.x + item.width / 2 + c * dx - d * dy - s.width / 2,
          y: item.y + item.height / 2 + d * dx + c * dy - s.height / 2,
          angle: item.angle + s.angle,
          opacity: (s.opacity ?? 1) * (item.opacity ?? 1),
          hidden: item.hidden || s.hidden,
        };
      });
      return [
        {
          ...item,
          kind: 'rect' as const,
          text: '',
          marks: undefined,
          props: undefined,
          component: undefined,
        },
        ...children,
      ];
    } catch {
      return [item];
    }
  });
}
