import { useEffect, useState, useSyncExternalStore } from 'react';
import { Timer as TimerIcon, X } from 'kubai-icons-react/line';
import { Btn } from './controls';
export type ClockState = { remaining: number; running: boolean };
export type TimerCommand = 'pause' | 'resume' | 'extend' | 'stop' | number;
export class WorkshopTimer {
  private listeners = new Set<() => void>();
  private clock: ClockState | null = null;
  private received = 0;
  private send?: (command: TimerCommand) => void;
  constructor(readonly shared = false) {}
  get = () => this.clock;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  receive(value: ClockState | null) {
    this.clock = value;
    this.received = performance.now();
    for (const fn of this.listeners) fn();
  }
  remaining() {
    if (!this.clock) return 0;
    return Math.max(0, this.clock.remaining - (this.clock.running ? performance.now() - this.received : 0));
  }
  attach(send?: (command: TimerCommand) => void) {
    this.send = send;
    this.receive(null);
  }
  get connected() {
    return !this.shared || !!this.send;
  }
  command(value: TimerCommand) {
    if (this.shared) {
      this.send?.(value);
      return;
    }
    if (typeof value === 'number') {
      if (!Number.isInteger(value) || value < 1 || value > 7200) throw Error('Choose 1–7200 seconds');
      this.receive({ remaining: value * 1000, running: true });
      return;
    }
    if (!this.clock) return;
    if (value === 'stop') {
      this.receive(null);
      return;
    }
    const remaining = this.remaining();
    this.receive({
      remaining: value === 'extend' ? Math.min(7200000, remaining + 60000) : remaining,
      running: value === 'resume' || (value === 'extend' && (this.clock.running || !remaining)),
    });
  }
}

export function TimerPanel({
  timer,
  open,
  toggle,
}: {
  timer: WorkshopTimer;
  open: boolean;
  toggle: () => void;
}) {
  const clock = useSyncExternalStore(timer.subscribe, timer.get);
  const [duration, set] = useState(300);
  const [, count] = useState(0);
  const seconds = Math.ceil(timer.remaining() / 1000);
  useEffect(() => {
    const tick = () => count(Math.ceil(timer.remaining() / 1000));
    tick();
    if (!clock?.running) return;
    const job = window.setInterval(() => {
      tick();
      if (!timer.remaining()) window.clearInterval(job);
    }, 200);
    return () => window.clearInterval(job);
  }, [timer, clock]);
  const display = seconds
    ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
    : 'Time’s up';
  return (
    <>
      {clock && !open && (
        <button className="pr-countdown" aria-label="Open timer" onClick={toggle}>
          <TimerIcon trigger="auto" size={16} />
          {display}
        </button>
      )}
      {open && (
        <aside className="pr-pop pr-timer" aria-label="Timer">
          <header>
            <b>{timer.shared ? 'Room timer' : 'Timer'}</b>
            <Btn label="Close timer" run={toggle}>
              <X trigger="auto" />
            </Btn>
          </header>
          {!timer.connected ? (
            <small>Reconnect to use the room timer.</small>
          ) : clock ? (
            <>
              <output aria-label="Remaining time">{display}</output>
              <div className="pr-row">
                {seconds > 0 && (
                  <button onClick={() => timer.command(clock.running ? 'pause' : 'resume')}>
                    {clock.running ? 'Pause' : 'Resume'}
                  </button>
                )}
                <button onClick={() => timer.command('extend')}>+1 min</button>
                <button onClick={() => timer.command('stop')}>Stop</button>
              </div>
            </>
          ) : (
            <>
              <label>
                Seconds
                <input
                  aria-label="Timer seconds"
                  type="number"
                  min={1}
                  max={7200}
                  value={duration || ''}
                  onChange={(e) => set(Number(e.target.value))}
                />
              </label>
              <div className="pr-row">
                {[1, 3, 5, 10].map((min) => (
                  <button key={min} onClick={() => set(min * 60)}>
                    {min}m
                  </button>
                ))}
              </div>
              <button
                className="pr-start-timer"
                disabled={!Number.isInteger(duration) || duration < 1 || duration > 7200}
                onClick={() => timer.command(duration)}
              >
                Start timer
              </button>
            </>
          )}
          {timer.shared && <small>Everyone editing this room can control the timer.</small>}
        </aside>
      )}
    </>
  );
}
