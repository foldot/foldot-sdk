import { useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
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
export type Discussion = { id?: string; x: number; y: number };
export function Pins({
  items,
  zoom,
  open,
  active,
}: {
  items: Shape[];
  zoom: number;
  open: (thread: Discussion) => void;
  active?: Discussion;
}) {
  return (
    <>
      {items
        .filter((s) => !s.replyTo && !s.resolved)
        .map((s, i) => (
          <button
            key={s.id}
            className="pr-pin"
            aria-label={'Open comment ' + (i + 1)}
            title={s.text}
            style={{ left: s.x, top: s.y, transform: 'scale(' + 1 / zoom + ')' }}
            onPointerDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onClick={() => open({ id: s.id, x: s.x, y: s.y })}
          >
            {i + 1}
          </button>
        ))}
      {active && !active.id && (
        <div
          className="pr-pin"
          style={{ left: active.x, top: active.y, transform: 'scale(' + 1 / zoom + ')' }}
        >
          <MessageCircle size={16} />
        </div>
      )}
    </>
  );
}
export function DiscussionPanel({
  items,
  active,
  board,
  close,
  open,
  page,
  add,
}: {
  items: Shape[];
  active?: Discussion;
  board: Board;
  close: () => void;
  open: (s: Shape) => void;
  page: string;
  add: () => void;
}) {
  const [text, write] = useState('');
  const [done, filter] = useState(false);
  const root = items.find((s) => s.id === active?.id);
  const threads = items.filter((s) => !s.replyTo && !!s.resolved === done);
  return (
    <aside className="pr-discussion" aria-label="Comments">
      <header>
        <strong>{active ? 'Thread' : 'Comments'}</strong>
        <button aria-label="Close comments" onClick={close}>
          <X size={17} />
        </button>
      </header>
      {!active ? (
        <>
          <div>
            <button onClick={() => filter(!done)}>{done ? 'Show open' : 'Show resolved'}</button>
            <button onClick={add}>Add comment</button>
          </div>
          {!threads.length && <p>{done ? 'No resolved comments' : 'No open comments'}</p>}
          {threads.map((s) => (
            <button className="pr-thread" key={s.id} onClick={() => open(s)}>
              {s.text}
            </button>
          ))}
        </>
      ) : (
        <>
          {root && (
            <>
              <div>
                <button onClick={() => board.update(root.id, { resolved: !root.resolved })}>
                  {root.resolved ? 'Reopen' : 'Resolve'}
                </button>
              </div>
              {[root, ...items.filter((s) => s.replyTo === root.id)].map((s) => (
                <p key={s.id}>{s.text}</p>
              ))}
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
                  board.edit([message]);
                  write('');
                  if (!root) open(message);
                }}
              >
                <textarea
                  autoFocus
                  aria-label={root ? 'Reply' : 'Comment'}
                  placeholder={root ? 'Write a reply…' : 'Leave a comment…'}
                  maxLength={4000}
                  value={text}
                  onChange={(e) => write(e.target.value)}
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
