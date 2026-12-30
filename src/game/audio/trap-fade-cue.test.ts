import { describe, expect, it } from 'vitest';
import { DEVIL_OWNER, GNARL_OWNER, LAVA_OWNER, SHELL_OWNER, SimEventKind, TrapKind, TrapReason, type SimEvent } from '@core/index';
import { pickCues, type CueName } from './arcade-cues';

const ev = (kind: number, payload: Record<string, number>): SimEvent => ({ kind, tick: 1, seq: 0, sourceId: 0, ...payload }) as unknown as SimEvent;
const end = (trap: number, reason: number): SimEvent => ev(SimEventKind.trapTriggered, { trap, reason, slot: 0 });

function player(hero: string): (e: SimEvent) => CueName[] {
  const pools = new Set<number>();
  return (e) => {
    const out: CueName[] = [];
    pickCues(e, (n) => out.push(n), undefined, undefined, undefined, false, () => hero, false, false, false, pools);
    return out;
  };
}

describe('a trap that only fades away sounds no blast', () => {
  it.each([
    ['Stone Husk', SHELL_OWNER, TrapKind.spike],
    ['Gnarlroot', GNARL_OWNER, TrapKind.spike],
    ['Dust Devil', DEVIL_OWNER, TrapKind.gust],
    ['Mote Swarm', 'wispera', TrapKind.minion],
  ])('%s running out is silent, being broken still pops', (_name, hero, trap) => {
    const play = player(hero);
    expect(play(end(trap, TrapReason.timeout))).toEqual([]);
    expect(play(end(trap, TrapReason.broken))).toEqual(['trapPop']);
  });

  it('Lava Crack: the crack bursting sounds, its pool cooling does not, and the next crack sounds again', () => {
    for (const first of [TrapReason.overlap, TrapReason.timeout]) {
      const play = player(LAVA_OWNER);
      expect(play(end(TrapKind.fireBomb, first))).toEqual(['trapPop']);
      expect(play(end(TrapKind.fireBomb, TrapReason.timeout))).toEqual([]);
      expect(play(end(TrapKind.fireBomb, TrapReason.timeout))).toEqual(['trapPop']);
    }
  });

  it('a new plant or round forgets a pool, so a timed-out bomb in that slot still sounds', () => {
    for (const reset of [ev(SimEventKind.trapPlaced, { trap: TrapKind.fireBomb, slot: 0 }), ev(SimEventKind.roundStarted, { round: 2 })]) {
      const play = player(LAVA_OWNER);
      play(end(TrapKind.fireBomb, TrapReason.overlap));
      play(reset);
      expect(play(end(TrapKind.fireBomb, TrapReason.timeout))).toEqual(['trapPop']);
    }
  });
});
