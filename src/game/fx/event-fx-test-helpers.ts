import { expect } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { EventFx, type FxSink } from './event-fx';

export const dmg = (tick: number, seq: number, target = 3): SimEvent =>
  ({ tick, sourceId: 9, kind: SimEventKind.damage, seq, target, attacker: 1, amount: 5 });
export const confirmed = (tick: number, strength: number, extra: Record<string, number> = {}): SimEvent => ({
  tick, sourceId: 9, kind: SimEventKind.hitConfirmed, seq: 1, target: 3, attacker: 1, ability: 0, strength,
  amount: 12, scalePm: 1000, combo: 1, dir: 0, counter: 0, ...extra,
});
export const stop = (tick: number, ticks: number, cause = 0): SimEvent =>
  ({ tick, sourceId: 9, kind: SimEventKind.hitStop, seq: 2, ticks, cause });

/** Fake sink: one log line per call, so tests read like the effect sequence. */
export function recorder(): { sink: FxSink; log: string[]; holds: number[]; supers: string[] } {
  const log: string[] = [];
  const supers: string[] = [];
  const holds: number[] = [];
  return {
    log,
    holds,
    supers,
    sink: {
      flash: (t, tint, hold) => {
        log.push(`flash${String(t)}:${tint.toString(16)}`);
        holds.push(hold ?? 0);
      },
      burst: (t, o, n, c) => {
        for (let i = 0; i < n * 2; i++) expect(Math.abs(o[i] ?? 9)).toBeLessThanOrEqual(1);
        (c === 0xd9b24c ? supers : log).push(`burst${String(t)}x${String(n)}:${c.toString(16)}`);
      },
      spark: (t) => log.push(`spark${String(t)}`),
      shake: (ms, i) => log.push(`shake${String(ms)}@${String(i)}`),
      jitter: (t, until) => log.push(`jitter${String(t)}<${String(until)}`),
      number: (t, a, scaled, counter) => log.push(`number${String(t)}=${String(a)}${scaled ? 's' : ''}${counter ? 'c' : ''}`),
      superHit: (t, a, f, flash, r) => supers.push(`superHit${String(t)}=${String(a)}@${f.toFixed(2)}${flash ? 'F' : ''}${r ? 'r' : ''}`),
      superCut: (c, from, until, reduced) => log.push(`super${String(c)}@${String(from)}<${String(until)}${reduced ? 'r' : ''}`),
    },
  };
}

export const arcadeFx = (sink: FxSink, reduced = false): EventFx =>
  new EventFx(sink, { reducedMotion: () => reduced, arcade: true, elementOf: (id) => (id === 1 ? 'fire' : undefined) });
