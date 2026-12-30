/**
 * Online, a rollback hands an event on late: after newer events the view has already shown. Each event-driven view must
 * still show it, once (`PlayOnce` has already dropped the repeats).
 */
import { describe, expect, it } from 'vitest';
import { SimEventKind, Weather, type SimEvent } from '@core/index';
import { RoundAnnouncer } from '../hud/round-announcer';
import { PlayOnce } from '../net/play-once';
import { ClashFx } from './clash-fx';
import { BREAK_WORD, DefenceFx, PARRY_WORD } from './defence-fx';
import { EventFx } from './event-fx';
import { TerrainFx } from './terrain-fx';
import { WeatherFx } from './weather-fx';

const ev = (kind: number, tick: number, seq: number, payload: Record<string, number> = {}): SimEvent =>
  ({ tick, sourceId: 0, kind: kind as SimEvent['kind'], seq, ...payload });

/** A sink that records one line per call, named after the method. */
function recorder(): { sink: never; log: string[] } {
  const log: string[] = [];
  const sink = new Proxy({}, { get: (_t, name) => (...args: unknown[]) => log.push(`${String(name)} ${JSON.stringify(args)}`) }) as never;
  return { sink, log };
}

const words = (log: readonly string[]): string[] => log.filter((l) => l.startsWith('pop ')).map((l) => String((JSON.parse(l.slice(4)) as unknown[])[1]));

describe('an event a rollback hands on late is still shown, once', () => {
  it('PARRY and GUARD BREAK behind a newer dash', () => {
    const { sink, log } = recorder();
    const fx = new DefenceFx(sink, { reducedMotion: () => false, teamOf: (id) => id });
    fx.consume([ev(SimEventKind.dashed, 104, 0)]);
    const late = [ev(SimEventKind.parried, 101, 0, { target: 1 }), ev(SimEventKind.guardBroken, 102, 1, { target: 1 })];
    fx.consume(late);
    fx.consume(late);
    expect(words(log)).toEqual([PARRY_WORD, BREAK_WORD]);
  });

  it('a clash burst behind a newer one', () => {
    const { sink, log } = recorder();
    const fx = new ClashFx(sink, () => false);
    const clash = (tick: number): SimEvent => ev(SimEventKind.clash, tick, 0, { a: 2, b: 3, winner: 2, x: 1, y: 1, ea: 0, eb: 1 });
    fx.consume([clash(20)]);
    fx.consume([clash(17)]);
    fx.consume([clash(17), clash(20)]);
    expect(log).toHaveLength(2);
  });

  it('a blocked rock behind a newer terrain event', () => {
    const { sink, log } = recorder();
    const fx = new TerrainFx(sink);
    fx.consume([ev(SimEventKind.projectileDiverted, 9, 0, { x: 1, y: 2 })]);
    const late = ev(SimEventKind.projectileBlocked, 6, 0, { x: 3, y: 4 });
    fx.consume([late]);
    fx.consume([late]);
    expect(log.filter((l) => l.startsWith('blocked '))).toEqual(['blocked [3,4]']);
  });

  it('a called weather behind the end of the one it replaced', () => {
    const { sink, log } = recorder();
    const fx = new WeatherFx(sink, () => false);
    fx.consume([ev(SimEventKind.weatherEnded, 30, 0, { weather: Weather.sun })]);
    const late = ev(SimEventKind.weatherChanged, 27, 0, { weather: Weather.rain, prev: Weather.none, team: 0 });
    fx.consume([late]);
    fx.consume([late]);
    expect(log.filter((l) => l.startsWith('start '))).toEqual([`start [${String(Weather.rain)}]`]);
  });

  it('a corrected winner of the same round replaces the banner', () => {
    const banners: string[] = [];
    const round = new RoundAnnouncer({ banner: (_main, sub) => banners.push(sub), say: () => undefined });
    const ended = (winner: number): SimEvent => ev(SimEventKind.roundEnded, 500, 3, { winner, won0: winner === 0 ? 1 : 0, won1: winner === 1 ? 1 : 0 });
    round.consume([ev(SimEventKind.roundStarted, 1, 0, { round: 1 })]);
    round.consume([ended(0)]);
    round.consume([ended(1)]);
    round.consume([ended(1)]);
    expect(banners.slice(1)).toEqual(['YOU WIN ROUND 1', 'YOU LOSE ROUND 1']);
  });
});

describe('a correction that gives the same hit to another hero', () => {
  // Under rollback a tag or a trade can change who was hit while the event keeps its id; `PlayOnce` passes that on.
  const hit = (attacker: number, target: number): SimEvent => ev(SimEventKind.hitConfirmed, 104, 0, { attacker, target, strength: 1, amount: 7 });
  const flashed = (log: readonly string[]): number[] => log.filter((l) => l.startsWith('flash ')).map((l) => (JSON.parse(l.slice(6)) as number[])[0] as number);

  it('shows the hit on the hero it landed on, once', () => {
    const { sink, log } = recorder();
    const fx = new EventFx(sink, { reducedMotion: () => false, arcade: true });
    const playOnce = new PlayOnce();
    fx.consume(playOnce.fresh([hit(0, 1)]));
    fx.consume(playOnce.fresh([hit(0, 2)]));
    fx.consume(playOnce.fresh([hit(0, 2)]));
    expect(flashed(log)).toEqual([1, 2]);
  });

  it('PARRY given to another hero', () => {
    const { sink, log } = recorder();
    const fx = new DefenceFx(sink, { reducedMotion: () => false, teamOf: (id) => id });
    fx.consume([ev(SimEventKind.parried, 101, 0, { target: 1 })]);
    fx.consume([ev(SimEventKind.parried, 101, 0, { target: 2 })]);
    expect(words(log)).toEqual([PARRY_WORD, PARRY_WORD]);
  });
});

describe('a hit stop that a rollback hands on before its hit', () => {
  // A predicted guarded hit that turns out clean keeps its stop (same id and content, not sent again); `hitConfirmed` follows.
  const stop = (tick: number, seq = 2): SimEvent => ev(SimEventKind.hitStop, tick, seq, { ticks: 8, cause: 0 });
  const hit = (tick: number): SimEvent => ev(SimEventKind.hitConfirmed, tick, 1, { attacker: 0, target: 1, strength: 2, amount: 30 });
  const felt = (log: readonly string[]): string[] => log.filter((l) => l.startsWith('shake ') || l.startsWith('jitter ')).map((l) => l.split(' ')[0] as string);
  const view = () => {
    const { sink, log } = recorder();
    return { log, fx: new EventFx(sink, { reducedMotion: () => false, arcade: true }), playOnce: new PlayOnce() };
  };

  it('shakes and jitters once the hit arrives', () => {
    const { fx, log, playOnce } = view();
    fx.consume(playOnce.fresh([stop(104)]));
    fx.consume(playOnce.fresh([hit(104)]));
    fx.consume(playOnce.fresh([hit(104), stop(104)]));
    expect(felt(log)).toEqual(['jitter', 'shake']);
  });

  it('does so when the hit moved a few ticks and its own stop was taken for the one already passed on', () => {
    const { fx, log, playOnce } = view();
    fx.consume(playOnce.fresh([stop(101)]));
    fx.consume(playOnce.fresh([hit(104), stop(104, 3)], [stop(101)]));
    expect(felt(log)).toEqual(['jitter', 'shake']);
  });

  it('does nothing for a stop whose hit is long past', () => {
    const { fx, log } = view();
    fx.consume([stop(40)]);
    fx.consume([hit(104)]);
    expect(felt(log)).toEqual([]);
  });
});
