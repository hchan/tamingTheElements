import { RoundPhase, SimEventKind, type SimEvent } from '@core/index';
import { describe, expect, it } from 'vitest';
import type { Announcement } from '../a11y/announcer';
import { RoundAnnouncer } from './round-announcer';

const ev = (tick: number, kind: SimEvent['kind'], data: Record<string, number> = {}): SimEvent => ({ tick, sourceId: -1, kind, seq: 0, ...data });

/** The round views are a lazy chunk: on a slow line they can load after the intro, so `roundStarted` was never heard. */
describe('round lines when the view loads after the intro', () => {
  it.each([
    { phase: RoundPhase.fight, round: 1, won: [0, 0] as [number, number] },
    { phase: RoundPhase.ko, round: 2, won: [1, 0] as [number, number] },
  ])('names round $round, not round 0 (phase $phase)', ({ phase, round, won }) => {
    const said: Announcement[] = [];
    const banners: string[] = [];
    const a = new RoundAnnouncer({ banner: (main, sub) => { banners.push(`${main} ${sub}`); }, say: (l) => { said.push(l); } });
    a.sync({ round, phase, roundsWon: won }, 200);
    a.consume([ev(300, SimEventKind.roundEnded, { winner: 0, won0: won[0] + 1, won1: 0 })]);
    expect(said.map((l) => l.text)).toEqual([`You win round ${String(round)}. Rounds ${String(won[0] + 1)} to 0.`]);
    expect(banners.at(-1)).toContain(`YOU WIN ROUND ${String(round)}`);
  });
});
