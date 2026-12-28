import { useState, useSyncExternalStore } from 'react';
import { X } from 'kubai-icons-react/line';
import { Btn } from './controls';
import { shape } from './model';
import type { EditorContext } from './inspector';
import { cellKey, normalizeBoardTable } from './canvas-table';
export type Ballot = {
  id: string;
  page: string;
  limit: number;
  ended: boolean;
  mine: string[];
  options: { id: string; label: string; count?: number }[];
};
type VoteAction =
  | { action: 'start'; page: string; limit: number }
  | { action: 'finish' | 'clear'; id: string }
  | { action: 'choose'; id: string; item: string };
export class Voting {
  private listeners = new Set<() => void>();
  private state: { round: Ballot | null; error?: string; online: boolean } = { round: null, online: false };
  private send?: (action: VoteAction) => void;
  constructor(readonly participant = crypto.randomUUID() as string) {}
  get = () => this.state;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  receive(round: Ballot | null, error?: string) {
    this.state = { round, error, online: !!this.send };
    for (const fn of this.listeners) fn();
  }
  attach(send?: (action: VoteAction) => void) {
    this.send = send;
    this.receive(null);
  }
  act(action: VoteAction) {
    this.send?.(action);
  }
}
export function VotePanel({
  votes,
  ctx,
  open,
  toggle,
}: {
  votes: Voting;
  ctx: EditorContext;
  open: boolean;
  toggle: () => void;
}) {
  const { round, error, online } = useSyncExternalStore(votes.subscribe, votes.get);
  const [limit, change] = useState(3);
  if (!open)
    return round ? (
      <button className="pr-vote-badge" onClick={toggle}>
        {round.ended ? 'Voting results' : 'Vote on notes'}
      </button>
    ) : null;
  const options = round?.ended
    ? [...round.options].sort((a, b) => (b.count ?? 0) - (a.count ?? 0))
    : (round?.options ?? []);
  function save() {
    if (!round?.ended) return;
    const table = normalizeBoardTable({ rowCount: options.length + 1 });
    for (const [i, [title, count]] of [
      ['Idea', 'Votes'],
      ...options.map((item) => [item.label, String(item.count ?? 0)]),
    ].entries()) {
      table.cells[cellKey(i, table.columns[0].id)] = title;
      table.cells[cellKey(i, table.columns[1].id)] = count;
    }
    const height = table.rowCount * 40;
    ctx.insert([
      shape('table', ctx.center.x - 220, ctx.center.y - height / 2, {
        width: 440,
        height,
        table,
        name: 'Voting results',
      }),
    ]);
  }
  return (
    <aside className="pr-pop pr-votes" aria-label="Voting">
      <header>
        <b>{round?.ended ? 'Results' : 'Vote on notes'}</b>
        <Btn label="Close voting" run={toggle}>
          <X trigger="auto" />
        </Btn>
      </header>
      {!online ? (
        <p>Reconnect to vote.</p>
      ) : !round ? (
        <>
          <p>
            Use 2–200 visible sticky notes on this page. Each editor can pick each note once. Totals appear
            when voting ends.
          </p>
          <label>
            Votes per participant
            <input
              type="number"
              min={1}
              max={20}
              value={limit || ''}
              onChange={(e) => change(Number(e.target.value))}
            />
          </label>
          <button
            disabled={!Number.isInteger(limit) || limit < 1 || limit > 20}
            onClick={() => votes.act({ action: 'start', limit, page: ctx.page })}
          >
            Start voting
          </button>
          {error && <p role="alert">{error}</p>}
        </>
      ) : (
        <>
          <small>
            {round.ended
              ? 'Save results before closing the round.'
              : round.limit - round.mine.length + ' votes remaining'}
          </small>
          {options.map((o) =>
            round.ended ? (
              <div className="pr-vote-row" key={o.id}>
                <span>{o.label}</span>
                <b>{o.count}</b>
              </div>
            ) : (
              <button
                className="pr-vote-option"
                key={o.id}
                aria-pressed={round.mine.includes(o.id)}
                disabled={round.mine.length >= round.limit && !round.mine.includes(o.id)}
                onClick={() => votes.act({ action: 'choose', item: o.id, id: round.id })}
              >
                {o.label}
              </button>
            ),
          )}
          {round.ended ? (
            <>
              <button onClick={save}>Insert results table</button>
              <button onClick={() => votes.act({ action: 'clear', id: round.id })}>
                Clear results for everyone
              </button>
            </>
          ) : (
            <button onClick={() => votes.act({ action: 'finish', id: round.id })}>End voting</button>
          )}
        </>
      )}
    </aside>
  );
}
