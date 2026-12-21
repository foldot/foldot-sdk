import { ancestors } from './contract';
import { Component, type ComponentType, type ReactNode } from 'react';
import { shape, type Shape, type Board } from './model';
import type { Extension } from './inspector';

// A renderer or inspector failure must leave the rest of the document usable.
export class WidgetBoundary extends Component<{ item: Shape; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidUpdate(prev: { item: Shape }) {
    if (this.state.failed && prev.item !== this.props.item) this.setState({ failed: false });
  }
  render() {
    return this.state.failed ? <span role="status">Widget unavailable</span> : this.props.children;
  }
}
export type WidgetSpec<T extends object> = {
  id: string;
  label: string;
  initial: () => T;
  parse: (raw: unknown) => T;
  fallback: (value: T) => string;
  width?: number;
  height?: number;
  drawLabel?: string;
  picture?: (value: T, item: Shape) => Shape[];
  render: ComponentType<{ value: T; shape: Shape; playing: boolean; set?: (change: Partial<T>) => void }>;
  inspector?: ComponentType<{ value: T; set: (patch: Partial<T>) => void }>;
};
export function defineWidget<T extends object>(spec: WidgetSpec<T>) {
  if (!/^[\w.-]{1,128}$/.test(spec.id) || ['__proto__', 'prototype', 'constructor'].includes(spec.id))
    throw Error('Invalid widget id');
  function encode(value: T) {
    const entries = Object.entries(value).map(([key, v]) => {
      if (!/^[\w.-]{1,128}$/.test(key) || ['__proto__', 'constructor', 'prototype'].includes(key))
        throw Error('Invalid widget field');
      const json = JSON.stringify(v, (_, item) => {
        if (
          ['undefined', 'function', 'symbol'].includes(typeof item) ||
          (typeof item === 'number' && !Number.isFinite(item))
        )
          throw Error('Use JSON widget fields');
        return item;
      });
      return [key, json];
    });
    return Object.fromEntries(entries) as Record<string, string>;
  }
  function read(item: Shape) {
    if (item.kind !== 'embed' || item.component !== spec.id) throw Error('Unexpected widget type');
    return spec.parse(
      Object.fromEntries(Object.entries(item.props ?? {}).map(([k, v]) => [k, JSON.parse(v)])),
    );
  }
  function patch(item: Shape, change: Partial<T>) {
    const value = spec.parse({ ...read(item), ...change });
    return { props: encode(value) };
  }
  function update(board: Board, id: string, change: Partial<T>) {
    const item = board.get().shapes.find((s) => s.id === id);
    if (
      !item ||
      item.locked ||
      ancestors(item, new Map(board.get().shapes.map((s) => [s.id, s]))).some((f) => f.locked)
    )
      throw Error('Widget unavailable');
    board.update(id, patch(item, change));
  }
  function create(x: number, y: number, initial: T = spec.initial()) {
    const value = spec.parse(initial),
      width = spec.width ?? 180,
      height = spec.height ?? 100;
    return shape('embed', x - width / 2, y - height / 2, {
      width,
      height,
      component: spec.id,
      text: spec.fallback(value),
      props: encode(value),
    });
  }
  const View = spec.render,
    Panel = spec.inspector;
  const component = ({
    shape,
    playing,
    editorBoard,
  }: {
    shape: Shape;
    playing: boolean;
    editorBoard?: Board;
  }) => (
    <View
      shape={shape}
      playing={playing}
      value={read(shape)}
      set={editorBoard && !playing ? (change) => update(editorBoard, shape.id, change) : undefined}
    />
  );
  const extension: Extension = {
    label: spec.label,
    picture: spec.picture ? (item) => spec.picture!(read(item), item) : undefined,
    create,
    draw: spec.drawLabel ? { label: spec.drawLabel } : undefined,
    inspector: Panel
      ? (item, commit) => <Panel value={read(item)} set={(values) => commit(patch(item, values))} />
      : undefined,
  };
  return { create, read, update, components: { [spec.id]: component }, extensions: { [spec.id]: extension } };
}
