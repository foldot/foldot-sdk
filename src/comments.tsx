import type { PinLocation } from './projection';
import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, MessageCircle, Plus, X } from 'kubai-icons-react/line';
import { shape, firstSheet, type Shape, type Board } from './model';

export function comment(x: number, y: number, text: string, page = firstSheet.id, thread?: Shape) {
  if (!text.trim() || text.length > 4000 || (thread && (thread.kind !== 'comment' || thread.replyTo)))
    throw Error('Invalid comment');
  return shape('comment', thread?.x ?? x, thread?.y ?? y, {
    width: 28,
    height: 28,
    text: text.trim(),
    page: thread ? thread.page : page === firstSheet.id ? undefined : page,
    replyTo: thread?.id,
  });
}
export type Discussion = PinLocation & { id?: string };
export function Pins({
  items,
  zoom,
  drop,
  open,
  active,
}: {
  items: Shape[];
  zoom: number;
  drop: (item: Shape, point: { x: number; y: number }) => void;
  open: (thread: Discussion) => void;
  active?: Discussion;
}) {
  const press = useRef<{ pointer: number; x: number; y: number; dx: number; dy: number } | undefined>(
    undefined,
  );
  const layer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Cancel native fling recognition only on the pin layer. Otherwise some
    // touch browsers consume the first toolbar tap after a fast drag.
    const el = layer.current!;
    const handle = (event: TouchEvent) => {
      if (event.cancelable) event.preventDefault();
    };
    el.addEventListener('touchstart', handle, { passive: false });
    return () => el.removeEventListener('touchstart', handle);
  }, []);
  const moved = useRef(false);
  const [offset, preview] = useState<{ id: string; x: number; y: number }>();
  function cancel() {
    press.current = undefined;
    preview(undefined);
  }
  return (
    <div ref={layer} style={{ display: 'contents' }}>
      {items
        .filter((s) => !s.replyTo && !s.resolved)
        .map((s, i) => (
          <button
            key={s.id}
            className="pr-pin"
            aria-label={'Open comment ' + (i + 1)}
            title={s.text}
            style={{
              left: s.x,
              top: s.y,
              transform:
                (offset?.id === s.id
                  ? 'translate(' + offset.x / zoom + 'px,' + offset.y / zoom + 'px) '
                  : '') +
                'scale(' +
                1 / zoom +
                ')',
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (e.button !== 0 || !e.isPrimary) return;
              // WebKit does not focus a pressed button by default. Keep Escape on the pin.
              if (e.pointerType === 'mouse') e.preventDefault();
              e.currentTarget.focus({ preventScroll: true });
              const rect = e.currentTarget.getBoundingClientRect();
              e.currentTarget.setPointerCapture(e.pointerId);
              press.current = {
                pointer: e.pointerId,
                x: e.clientX,
                y: e.clientY,
                dx: e.clientX - rect.left,
                dy: e.clientY - rect.top,
              };
              moved.current = false;
            }}
            onPointerMove={(e) => {
              const start = press.current;
              if (start?.pointer !== e.pointerId) return;
              const x = e.clientX - start.x,
                y = e.clientY - start.y;
              if (!moved.current && Math.hypot(x, y) < 4) return;
              moved.current = true;
              preview({ id: s.id, x, y });
            }}
            onPointerUp={(e) => {
              const start = press.current;
              if (start?.pointer !== e.pointerId) return;
              cancel();
              if (moved.current) drop(s, { x: e.clientX - start.dx, y: e.clientY - start.dy });
              else if (e.pointerType === 'touch') {
                moved.current = true;
                open({ id: s.id, x: s.x, y: s.y });
              }
            }}
            onLostPointerCapture={cancel}
            onPointerCancel={cancel}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && press.current) {
                e.stopPropagation();
                moved.current = true;
                cancel();
              }
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            onClick={(e) => {
              if (!e.detail || !moved.current) open({ id: s.id, x: s.x, y: s.y });
            }}
          >
            {i + 1}
          </button>
        ))}
      {active && !active.id && (
        <div
          className="pr-pin"
          style={{ left: active.x, top: active.y, transform: 'scale(' + 1 / zoom + ')' }}
        >
          <MessageCircle trigger="auto" size={16} />
        </div>
      )}
    </div>
  );
}
function ThreadMessage({ item, board, close }: { item: Shape; board: Board; close: () => void }) {
  const [draft, edit] = useState<{ base: string; text: string }>();
  const [pending, ask] = useState<string>();
  const signature = () =>
    JSON.stringify(
      board
        .get()
        .shapes.filter((s) => s.id === item.id || s.replyTo === item.id)
        .map((s) => [s.id, s.text]),
    );
  const confirm = pending !== undefined && pending === signature();
  const label = item.replyTo ? 'reply' : 'comment';
  const stale = draft && item.text !== draft.base;
  if (draft)
    return (
      <form
        className="pr-comment-edit"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.text.trim() || stale) return;
          if (board.get().shapes.find((s) => s.id === item.id)?.text !== draft.base) return;
          if (draft.text.trim() !== draft.base) board.update(item.id, { text: draft.text.trim() });
          edit(undefined);
        }}
      >
        <textarea
          autoFocus
          aria-label={'Edit ' + label}
          value={draft.text}
          maxLength={4000}
          onChange={(e) => edit({ ...draft, text: e.target.value })}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Escape') edit(undefined);
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        {stale && (
          <div role="status">
            Changed by another editor. Copy your draft before cancelling.<p>{item.text}</p>
          </div>
        )}
        <div>
          <button type="button" onClick={() => edit(undefined)}>
            Cancel
          </button>
          <button disabled={!!stale || !draft.text.trim()}>Save changes</button>
        </div>
      </form>
    );
  return (
    <section className="pr-comment-message">
      <p>{item.text}</p>
      {confirm ? (
        <>
          <small>{item.replyTo ? 'Delete this reply?' : 'Delete this thread and all replies?'}</small>
          <div>
            <button onClick={() => ask(undefined)}>Cancel</button>
            <button
              className="pr-remove"
              onClick={() => {
                if (pending !== signature()) {
                  ask(undefined);
                  return;
                }
                board.edit([], [item.id]);
                if (!item.replyTo) close();
              }}
            >
              Confirm deletion
            </button>
          </div>
        </>
      ) : (
        <div>
          <button aria-label={'Edit ' + label} onClick={() => edit({ base: item.text, text: item.text })}>
            Edit
          </button>
          <button
            aria-label={item.replyTo ? 'Delete reply' : 'Delete thread'}
            onClick={() => ask(signature())}
          >
            Delete
          </button>
        </div>
      )}
    </section>
  );
}

export function DiscussionPanel({
  items,
  active,
  back,
  drafts,
  board,
  close,
  open,
  page,
  add,
  move,
  detach,
  target,
}: {
  items: Shape[];
  active?: Discussion;
  back: () => void;
  drafts: Map<string, string>;
  board: Board;
  close: () => void;
  open: (s: Shape) => void;
  page: string;
  add: () => void;
  move: (thread: Shape) => void;
  detach: () => void;
  target?: Shape;
}) {
  const [text, write] = useState(() => active?.id ? drafts.get(active.id) ?? '' : '');
  const messages = useRef<HTMLDivElement>(null);
  const [posted, setPosted] = useState(0);
  useLayoutEffect(() => {
    if (posted && messages.current) messages.current.scrollTop = messages.current.scrollHeight;
  }, [posted]);
  const [done, filter] = useState(false);
  const root = items.find((s) => s.id === active?.id);
  const threads = items.filter((s) => !s.replyTo && !!s.resolved === done);
  return (
    <aside className="pr-discussion" aria-label="Comments">
      <header>
        {active && (
          <button aria-label="Back to comments" onClick={back} disabled={!root && !!text.trim()}>
            <ArrowLeft trigger="auto" />
          </button>
        )}
        <strong>{active ? 'Thread' : 'Comments'}</strong>
        <button aria-label="Close comments" onClick={close}>
          <X trigger="auto" size={17} />
        </button>
      </header>
      {!active ? (
        <>
          <div className="pr-comment-filter">
            <button aria-label={done ? 'Show open' : 'Show resolved'} onClick={() => filter(!done)}>
              {done ? 'Show open' : 'Show resolved'}
            </button>
            <button onClick={add}><Plus trigger="auto" />Add comment</button>
          </div>
          <div className="pr-comment-list">
            {!threads.length && (
              <div className="pr-comment-empty" role="status">
                <MessageCircle trigger="auto" aria-hidden="true" />
                <strong>{done ? 'No resolved comments' : 'No open comments'}</strong>
                <span>{done ? 'Resolved threads will appear here.' : 'Pin a comment to an object or anywhere on the canvas.'}</span>
              </div>
            )}
            {threads.map((s) => (
              <button className="pr-thread" key={s.id} onClick={() => open(s)}>
                {s.text}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          {target && (
            <div className="pr-anchor">
              <span title={target.name || target.text || target.kind}>
                Pinned to {target.name || target.text || target.kind}
              </span>
              <button onClick={detach}>Detach</button>
            </div>
          )}
          {root && (
            <>
              <div>
                <button disabled={!!text} onClick={() => move(root)}>
                  Move pin
                </button>
                <button onClick={() => board.update(root.id, { resolved: !root.resolved })}>
                  {root.resolved ? 'Reopen' : 'Resolve'}
                </button>
              </div>
              <div className="pr-comment-list" ref={messages}>
                {[root, ...items.filter((s) => s.replyTo === root.id)].map((s) => (
                  <ThreadMessage key={s.id} item={s} board={board} close={close} />
                ))}
              </div>
            </>
          )}
          {active.id && !root ? (
            <p>This thread no longer exists.</p>
          ) : (
            !root?.resolved && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!text.trim()) return;
                  const message = comment(active.x, active.y, text, page, root);
                  if (
                    !root &&
                    active.pin &&
                    active.anchor &&
                    board.get().shapes.some((s) => s.id === active.anchor)
                  )
                    Object.assign(message, { anchor: active.anchor, pin: active.pin });
                  board.edit([message]);
                  write('');
                  if (root) {
                    drafts.delete(root.id);
                    setPosted((n) => n + 1);
                  } else open(message);
                }}
              >
                <textarea
                  autoFocus
                  aria-label={root ? 'Reply' : 'Comment'}
                  placeholder={root ? 'Write a reply…' : 'Leave a comment…'}
                  maxLength={4000}
                  value={text}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (active.id) {
                      if (value) drafts.set(active.id, value);
                      else drafts.delete(active.id);
                    }
                    write(value);
                  }}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.nativeEvent.isComposing) return;
                    if (e.key === 'Escape') close();
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                />
                <button disabled={!text.trim()}>Post</button>
              </form>
            )
          )}
        </>
      )}
    </aside>
  );
}
