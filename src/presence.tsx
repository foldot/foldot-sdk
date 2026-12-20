import { useEffect, useState } from 'react';
export type Cursor = { page: string; x: number; y: number };
type Peer = Cursor & { id: string };
/** One instance per editor. No presence data enters the board. */
export class Presence {
  private listeners = new Set<(value: Peer[]) => void>();
  private peers = new Map<string, Peer>();
  private publish?: (cursor: Cursor | null) => void;
  private timer?: number;
  private pending: Cursor | null = null;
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
    this.peers.clear();
    this.notify();
  }
  move(cursor: Cursor | null) {
    if (!this.publish) return;
    this.pending = cursor;
    if (this.timer !== undefined) return;
    this.timer = window.setTimeout(() => {
      this.timer = undefined;
      this.publish?.(this.pending);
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
        .filter((p) => p.page === page)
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
