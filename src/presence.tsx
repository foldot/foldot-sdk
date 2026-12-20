import { useEffect, useState } from 'react';
export type SharedView = { x: number; y: number; width: number; height: number };
export type Cursor = { page: string; x: number; y: number; view?: SharedView; quiet?: boolean };
export type Peer = Cursor & { id: string };
/** One instance per editor. No presence data enters the board. */
export class Presence {
  private listeners = new Set<(value: Peer[]) => void>();
  private peers = new Map<string, Peer>();
  private publish?: (cursor: Cursor | null) => void;
  private timer?: number;
  private pending: Cursor | null = null;
  private viewport?: SharedView & { page: string };
  shareView(view?: SharedView & { page: string }) {
    this.viewport = view;
    this.move(this.pending);
  }
  subscribe = (fn: (value: Peer[]) => void) => {
    this.listeners.add(fn);
    fn([...this.peers.values()]);
    return () => {
      this.listeners.delete(fn);
    };
  };
  attach(send?: (cursor: Cursor | null) => void) {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.publish = send;
    this.pending = null;
    if (send && this.viewport) this.move(null);
    this.peers.clear();
    this.notify();
  }
  move(cursor: Cursor | null) {
    if (!this.publish) return;
    this.pending = cursor;
    if (this.timer !== undefined) return;
    this.timer = window.setTimeout(() => {
      this.timer = undefined;
      const pos = this.pending,
        v = this.viewport;
      if (!v) this.publish?.(pos);
      else {
        const { page, ...view } = v;
        const active = pos?.page === page ? pos : null;
        this.publish?.({ page, view, quiet: !active, x: active?.x ?? v.x, y: active?.y ?? v.y });
      }
    }, 50);
  }
  receive({ id, cursor }: { id: string; cursor: Cursor | null }) {
    if (cursor) this.peers.set(id, { ...cursor, id });
    else this.peers.delete(id);
    this.notify();
  }
  private notify() {
    const next = [...this.peers.values()];
    for (const fn of this.listeners) fn(next);
  }
}
export function LiveCursors({ presence, zoom, page }: { presence: Presence; zoom: number; page: string }) {
  const [peers, set] = useState<Peer[]>([]);
  useEffect(() => presence.subscribe(set), [presence]);
  useEffect(() => {
    const clear = () => presence.move(null);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('blur', clear);
      clear();
    };
  }, [presence, page]);
  return (
    <>
      {peers
        .filter((p) => p.page === page && !p.quiet)
        .map((p) => {
          const color = ['#6d43cb', '#036b85', '#b42c68', '#b44810', '#137555'][
            parseInt(p.id.slice(-3), 16) % 5
          ];
          return (
            <div
              className="pr-cursor"
              key={p.id}
              style={{ left: p.x, top: p.y, transform: 'scale(' + 1 / zoom + ')', color }}
            >
              <svg width="20" height="24" viewBox="0 0 20 24">
                <path d="M1 1L18 15L10 16L6 22Z" fill="currentColor" stroke="white" strokeWidth="1.5" />
              </svg>
              <span style={{ background: color }}>Guest {p.id.slice(0, 4)}</span>
            </div>
          );
        })}
    </>
  );
}

export function FollowControls({
  presence,
  view,
  sharing,
  follow,
  share,
  onView,
  following,
  close,
  open,
}: {
  presence: Presence;
  view: SharedView & { page: string };
  sharing: boolean;
  following?: string;
  follow: (id?: string) => void;
  share: (on: boolean) => void;
  onView: (view: SharedView, page: string) => void;
  open: boolean;
  close: () => void;
}) {
  const [people, show] = useState<Peer[]>([]);
  useEffect(() => presence.subscribe((peers) => show(peers.filter((p) => p.view))), [presence]);
  useEffect(() => {
    if (sharing && view.width && view.height) presence.shareView(view);
    else presence.shareView();
  }, [presence, sharing, view.x, view.y, view.width, view.height, view.page]);
  useEffect(() => () => presence.shareView(), [presence]);
  const target = people.find((p) => p.id === following);
  useEffect(() => {
    if (!following) return;
    if (!target?.view) follow(undefined);
    else onView(target.view, target.page);
  }, [
    following,
    target?.page,
    target?.view?.x,
    target?.view?.y,
    target?.view?.width,
    target?.view?.height,
    view.width,
    view.height,
  ]);
  return (
    <>
      {open && (
        <div className="pr-pop pr-follow">
          <header>
            <b>Follow a view</b>
            <button aria-label="Close follow menu" onClick={close}>
              ×
            </button>
          </header>
          <p>Share your page, zoom and canvas position with editors in this room.</p>
          <button
            onClick={() => {
              follow(undefined);
              share(!sharing);
              close();
            }}
          >
            {sharing ? 'Stop sharing view' : 'Share my view'}
          </button>
          {!people.length && <small>No other views shared</small>}
          {people.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                share(false);
                follow(p.id);
                close();
              }}
            >
              Follow Guest {p.id.slice(0, 4)}
            </button>
          ))}
        </div>
      )}
      {!open && (sharing || following) && (
        <button
          className="pr-follow-status"
          onClick={() => {
            follow(undefined);
            share(false);
          }}
        >
          {sharing ? 'Stop sharing view' : 'Stop following'}
        </button>
      )}
    </>
  );
}
