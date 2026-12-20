import type { Board } from './model';
export type SyncStatus = 'Connecting' | 'Live' | 'Saving' | 'Offline' | 'Unavailable';
export function connect(board: Board, endpoint: string, room: string, status: (s: SyncStatus) => void) {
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
        if (data === 'saved') pending = Math.max(0, pending - 1);
        else if (ready) board.merge(new Uint8Array(data));
        else {
          const delta = board.join(new Uint8Array(data));
          ready = true;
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
    clearTimeout(timer);
    ws.close();
  };
}
