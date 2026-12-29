import { useMemo, useState, createContext, useContext, useSyncExternalStore } from 'react';
import type { Shape } from './contract';

export type InterfaceTheme = 'light' | 'dark' | 'system';
export const FoldotTheme = createContext<InterfaceTheme>('system');
const query = '(prefers-color-scheme: dark)';
const current = () => typeof matchMedia !== 'undefined' && matchMedia(query).matches;
function subscribe(changed: () => void) {
  if (typeof matchMedia === 'undefined') return () => {};
  const media = matchMedia(query);
  media.addEventListener('change', changed);
  return () => media.removeEventListener('change', changed);
}
/** Resolve UI preference without writing document properties or storage. */
export function useInterfaceTheme(preference?: InterfaceTheme): 'light' | 'dark' {
  const parent = useContext(FoldotTheme);
  const dark = useSyncExternalStore(subscribe, current, () => false);
  const mode = preference ?? parent;
  return mode === 'system' ? (dark ? 'dark' : 'light') : mode;
}

function luminance(fill: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(fill.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Choose the more legible selection color against the surface outside the object. */
export function underlay(fill: string) {
  return luminance(fill) < 0.29 ? 'dark' : 'light';
}

type Tone = 'dark' | 'light';
export type WorkspaceColor = 'auto' | 'theme' | Tone;

// Compare against the two default stage tokens. Count only marks drawn
// directly on the page. A frame's children have their own backing.
const light = luminance('#f5f7f6') + 0.05;
const dark = luminance('#0e1b29') + 0.05;
export function workspaceTone(
  items: readonly Shape[],
  theme: Tone,
  mode: WorkspaceColor,
  paper?: string,
): Tone {
  if (paper) return underlay(paper);
  if (mode === 'theme') return theme;
  if (mode !== 'auto') return mode;
  let balance = 0;
  for (const item of items) {
    if (item.parent || item.hidden || item.opacity === 0) continue;
    const label = (item.kind === 'text' || item.outline) && item.text.trim();
    const color = label
      ? item.ink
      : item.outline
        ? (item.stroke ?? item.ink)
        : item.kind === 'line' ||
            item.kind === 'arrow' ||
            (item.kind === 'path' && !item.noStroke && !item.interior)
          ? item.fill
          : undefined;
    if (!color) continue;
    const ink = luminance(color) + 0.05;
    const onLight = light / ink,
      onDark = ink / dark;
    if (Math.min(onLight, onDark) < (label ? 4.5 : 3)) balance += onLight > onDark ? 1 : -1;
  }
  return balance === 0 ? theme : balance > 0 ? 'light' : 'dark';
}

// A controlled host owns the preference. Read-only and editing sessions
// otherwise manage it locally, independently of the shared document.
export function useWorkspaceColor(
  items: readonly Shape[],
  theme: Tone,
  paper: string | undefined,
  value?: WorkspaceColor,
  onChange?: (mode: WorkspaceColor) => void,
) {
  const [local, setLocal] = useState<WorkspaceColor>('auto');
  const workspace = value ?? local;
  const tone = useMemo(() => workspaceTone(items, theme, workspace, paper), [items, theme, workspace, paper]);
  const changeWorkspace =
    paper || (value !== undefined && !onChange)
      ? undefined
      : (mode: WorkspaceColor) => {
          if (value === undefined) setLocal(mode);
          onChange?.(mode);
        };
  return { workspace, tone, changeWorkspace };
}

/** Sample the outline, not the selected object's fill. Use a halo on mixed or unknown backgrounds. */
export function selectionSurface(
  item: Shape,
  scene: readonly Shape[],
  stage: Tone,
  zoom: number,
  visible: (layer: Shape) => boolean,
) {
  if (item.kind === 'image' || item.gradient) return 'image';
  const cx = item.x + item.width / 2,
    cy = item.y + item.height / 2;
  const cos = Math.cos(item.angle),
    sin = Math.sin(item.angle);
  const w = item.width / 2 + 4 / zoom,
    h = item.height / 2 + 4 / zoom;
  const samples = [
    [-w, -h],
    [w, -h],
    [w, h],
    [-w, h],
    [0, -h],
    [w, 0],
    [0, h],
    [-w, 0],
  ].map(([x, y]) => ({ x: cx + x * cos - y * sin, y: cy + x * sin + y * cos }));
  let tone: Tone | undefined;
  for (let i = scene.indexOf(item) - 1; i >= 0 && samples.length; i--) {
    const layer = scene[i];
    if (
      layer.opacity === 0 ||
      layer.outline ||
      !['frame', 'rect', 'image', 'note', 'button', 'ellipse'].includes(layer.kind) ||
      !visible(layer)
    )
      continue;
    const c = Math.cos(layer.angle),
      s = Math.sin(layer.angle);
    for (let j = samples.length - 1; j >= 0; j--) {
      const dx = samples[j].x - layer.x - layer.width / 2,
        dy = samples[j].y - layer.y - layer.height / 2;
      const u = (dx * c + dy * s) / (layer.width / 2),
        v = (dy * c - dx * s) / (layer.height / 2);
      if (Math.abs(u) > 1 || Math.abs(v) > 1 || (layer.kind === 'ellipse' && u * u + v * v > 1)) continue;
      if (layer.kind === 'image' || layer.gradient || (layer.opacity ?? 1) < 1) return 'image';
      const next = underlay(layer.fill);
      if (tone && tone !== next) return 'image';
      tone = next;
      samples.splice(j, 1);
    }
  }
  return samples.length && tone && tone !== stage ? 'image' : (tone ?? stage);
}
