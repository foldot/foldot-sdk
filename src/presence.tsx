import { Cursor as PeerCursor, X } from 'kubai-icons-react/line';
import { useEffect, useState, useId } from 'react';
export type SharedView = { x: number; y: number; width: number; height: number };
export type Cursor = {
  page: string;
  x: number;
  y: number;
  view?: SharedView;
  quiet?: boolean;
  name?: string;
};
export type Peer = Cursor & { id: string };
/** One instance per editor. No presence data enters the board. */
export class Presence {
  private label = '';
  private sending = true;
  get sharingPointer() {
    return this.sending;
  }
  sharePointer(enabled: boolean) {
    this.sending = enabled;
    this.schedule();
  }
  constructor(name = '') {
    this.setName(name);
  }
  get name() {
    return this.label;
  }
  setName(name: string) {
    this.label = name
      .replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, '')
      .trim()
      .slice(0, 32)
      .replace(/[\uD800-\uDBFF]$/, '');
    if (this.pending || this.viewport) this.schedule();
  }
  private listeners = new Set<(value: Peer[]) => void>();
  private peers = new Map<string, Peer>();
  private publish?: (cursor: Cursor | null) => void;
  private timer?: number;
  private pending: Cursor | null = null;
  private viewport?: SharedView & { page: string };
  shareView(view?: SharedView & { page: string }) {
    this.viewport = view;
    this.schedule();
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
    if (send && this.viewport) this.schedule();
    this.peers.clear();
    this.notify();
  }
  move(cursor: Cursor | null) {
    if (!this.publish) return;
    this.pending = cursor;
    if (this.sending) this.schedule();
  }
  private schedule() {
    if (!this.publish || this.timer !== undefined) return;
    this.timer = window.setTimeout(() => {
      this.timer = undefined;
      const pos = this.sending ? this.pending : null,
        v = this.viewport;
      const name = this.label || undefined;
      if (!v) this.publish?.(pos ? { ...pos, name } : null);
      else {
        const { page, ...view } = v;
        const active = pos?.page === page ? pos : null;
        this.publish?.({ page, name, view, quiet: !active, x: active?.x ?? v.x, y: active?.y ?? v.y });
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
function peerLabel(p: Peer) {
  return (p.name || 'Guest') + ' ' + p.id.slice(0, 4);
}
export function LiveCursors({
  presence,
  zoom,
  page,
  visible,
}: {
  visible: boolean;
  presence: Presence;
  zoom: number;
  page: string;
}) {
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
  if (!visible) return null;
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
              <PeerCursor size={22} variant="fill" trigger="none" style={{ filter: 'drop-shadow(0 0 1px white)' }} />
              <span style={{ background: color }}>{peerLabel(p)}</span>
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
  showPointers,
  setPointers,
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
  showPointers: boolean;
  setPointers: (visible: boolean) => void;
  onView: (view: SharedView, page: string) => void;
  open: boolean;
  close: () => void;
}) {
  const inputId = useId();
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
              <X trigger="auto" size={16} />
            </button>
          </header>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const field = e.currentTarget.elements.namedItem('nickname') as HTMLInputElement;
              presence.setName(field.value);
              field.value = presence.name;
              close();
            }}
          >
            <label htmlFor={inputId}>Display name</label>
            <div>
              <input
                id={inputId}
                name="nickname"
                maxLength={32}
                placeholder="Guest"
                autoComplete="off"
                defaultValue={presence.name}
              />
              <button type="submit">Apply</button>
            </div>
            <small>Visible to editors in this session. Leave blank to use Guest.</small>
          </form>
          <label className="pr-pointer-choice">
            <input
              type="checkbox"
              defaultChecked={presence.sharingPointer}
              onChange={(e) => presence.sharePointer(e.target.checked)}
            />
            Share my cursor
          </label>
          <label className="pr-pointer-choice">
            <input type="checkbox" checked={showPointers} onChange={(e) => setPointers(e.target.checked)} />
            Show others’ cursors
          </label>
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
              Follow {peerLabel(p)}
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
