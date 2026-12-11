import { describe, expect, it } from 'vitest';
import { BOARD_FIGHT_MAX_TICKS, attackerWinsFrom, boardFightSetup, runBoardFight } from './board-fight-runner';
import type { FightRequest } from '../app/board-run';
import { BOARD_ROSTER } from '../../core';

const req = (seed: number): FightRequest => ({
  stage: 'fire',
  attackerHero: BOARD_ROSTER[0]?.id ?? '',
  defenderHero: BOARD_ROSTER[1]?.id ?? '',
  matchSeed: seed,
});

describe('board fight runner', () => {
  it('reads the result from the match winner, then health, and a tie holds for the defender', () => {
    expect(attackerWinsFrom(0, 0, 100)).toBe(true);
    expect(attackerWinsFrom(1, 100, 0)).toBe(false);
    expect(attackerWinsFrom(undefined, 50, 40)).toBe(true);
    expect(attackerWinsFrom(undefined, 40, 50)).toBe(false);
    expect(attackerWinsFrom(-1, 40, 40)).toBe(false);
  });

  it('puts the attacker on team 0 and seeds the match from the request', () => {
    const s = boardFightSetup(req(77));
    expect(s.seed).toBe(77);
    expect(s.p1.map((m) => m.character)).toEqual([req(77).attackerHero]);
    expect(s.p2.map((m) => m.character)).toEqual([req(77).defenderHero]);
    expect(BOARD_FIGHT_MAX_TICKS).toBeGreaterThan(0);
  });

  it('is deterministic for one request and returns the result with health', async () => {
    const a = await runBoardFight(req(5));
    const b = await runBoardFight(req(5));
    expect(typeof a.attackerWins).toBe('boolean');
    expect(a.attackerHp).toBeGreaterThanOrEqual(0);
    expect(b).toEqual(a);
  });
});
