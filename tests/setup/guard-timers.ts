/** The real timer functions of one global scope. */
export type TimerHost = Pick<typeof globalThis, 'setTimeout' | 'setInterval' | 'clearInterval'>;

/** On a guarded function: the unguarded one, so a reused worker never guards a guard that is already closed. */
const REAL = Symbol.for('tte.realTimer');

type Schedule = ((run: unknown, ms?: number, ...args: unknown[]) => unknown) & { [REAL]?: Schedule };

/**
 * Wraps `setTimeout` and `setInterval` of `host`. Once the returned function is called, no callback scheduled through
 * them runs any more, whether it was pending or started late; a late interval also clears itself.
 */
export function guardTimers(host: TimerHost): () => void {
  let closed = false;
  const clear = host.clearInterval as (id: unknown) => void;
  const guard = (current: Schedule, repeats: boolean): Schedule => {
    const real = current[REAL] ?? current;
    const guarded: Schedule = (run, ms, ...args) => {
      if (typeof run !== 'function') return real(run, ms, ...args);
      const id: unknown = real(function (this: unknown, ...late: unknown[]) {
        if (!closed) run.apply(this, late);
        else if (repeats) clear(id);
      }, ms, ...args);
      return id;
    };
    guarded[REAL] = real;
    return guarded;
  };
  host.setTimeout = guard(host.setTimeout as unknown as Schedule, false) as unknown as TimerHost['setTimeout'];
  host.setInterval = guard(host.setInterval as unknown as Schedule, true) as unknown as TimerHost['setInterval'];
  return () => {
    closed = true;
  };
}
