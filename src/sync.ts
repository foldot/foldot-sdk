import type { Voting } from './votes';
import type { WorkshopTimer } from './timer';
import type { Presence } from './presence';
import type { Board } from './model';
export type SyncStatus = 'Connecting' | 'Live' | 'Saving' | 'Offline' | 'Unavailable';
export type RoomOptions = { presence?: Presence; timer?: WorkshopTimer; votes?: Voting };
export function connect(
  board: Board,
  endpoint: string,
  room: string,
  status: (s: SyncStatus) => void,
  options?: Presence | RoomOptions,
  legacyTimer?: WorkshopTimer,
) {
  const settings: RoomOptions =
    options && 'move' in options
      ? { presence: options, timer: legacyTimer }
      : (options ?? { timer: legacyTimer });
  const { presence, timer: workshop, votes } = settings;
  let stopped = false,
    timer: number,
    ws: WebSocket;
  function open() {
    status('Connecting');
    const socket = (ws = new WebSocket(endpoint));
    socket.binaryType = 'arraybuffer';
    let ready = false,
      pending = 0;
    const send = (b: Uint8Array) => {
      if (socket.readyState === 1) {
        pending++;
        status('Saving');
        socket.send(b as Uint8Array<ArrayBuffer>);
      }
    };
    const off = board.onLocal((b) => {
      if (ready) send(b);
    });
    socket.onopen = () => socket.send(room);
    socket.onmessage = ({ data }) => {
      if (stopped) return;
      try {
        if (ready && typeof data === 'string' && data.startsWith('{')) {
          const message = JSON.parse(data);
          if (Object.hasOwn(message, 'ballot') || message.ballotError)
            votes?.receive(message.ballot ?? null, message.ballotError);
          else if (Object.hasOwn(message, 'timer')) workshop?.receive(message.timer);
          else presence?.receive(message);
          return;
        }
        if (data === 'saved') pending = Math.max(0, pending - 1);
        else if (ready) board.merge(new Uint8Array(data));
        else {
          const delta = board.join(new Uint8Array(data));
          ready = true;
          if (presence) {
            socket.send('cursors');
            presence.attach((cursor) => {
              if (socket.readyState === 1 && socket.bufferedAmount < 65536)
                socket.send(JSON.stringify(cursor));
            });
          }
          if (workshop?.shared) {
            socket.send('timers');
            workshop.attach((timer) => {
              if (socket.readyState === 1) socket.send(JSON.stringify({ timer }));
            });
          }
          if (votes) {
            socket.send('votes:' + votes.participant);
            votes.attach((ballot) => {
              if (socket.readyState === 1) socket.send(JSON.stringify({ ballot }));
            });
          }
          if (delta) send(delta);
        }
        if (!pending) status('Live');
      } catch {
        socket.close(4000);
      }
    };
    socket.onclose = (e) => {
      off();
      if (stopped) return;
      presence?.attach();
      workshop?.attach();
      votes?.attach();
      if ([1007, 1008, 1009, 4000].includes(e.code)) {
        status('Unavailable');
        return;
      }
      status('Offline');
      timer = window.setTimeout(open, 1800);
    };
  }
  open();
  return () => {
    stopped = true;
    presence?.attach();
    workshop?.attach();
    votes?.attach();
    clearTimeout(timer);
    ws.close();
  };
}
