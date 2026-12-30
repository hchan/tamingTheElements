import { describe, expect, it, vi } from 'vitest';
import { BOARD_FIGHT_MAX_TICKS, attackerWinsFrom, boardArenaLaunch, boardFightSetup, runBoardFight, type BoardFightResult } from './board-fight-runner';
import type { FightRequest } from '../app/board-run';
import { arcadeSetup, type ArcadeResult } from '../app/arcade-setup';
import { seedForStage } from '../app/tour-match';
import { BOARD_ROSTER, characterId, type RenderView } from '../../core';

/** The level of every pick handed to the real match builder, and the options of each launch. */
const levels = vi.hoisted(() => [] as string[]);
const options = vi.hoisted(() => [] as import('../app/arcade-setup').ArcadeLaunchOptions[]);
vi.mock('../app/arcade-setup', async (importOriginal) => {
  const real = await importOriginal<typeof import('../app/arcade-setup')>();
  const arcadeLaunch: typeof real.arcadeLaunch = (pick, seed, o) => {
    levels.push(pick.level);
    options.push(o);
    return real.arcadeLaunch(pick, seed, o);
  };
  return { ...real, arcadeLaunch };
});

const req = (seed: number): FightRequest => ({
  stage: 'fire',
  attackerHero: BOARD_ROSTER[0]?.id ?? '',
  defenderHero: BOARD_ROSTER[1]?.id ?? '',
  matchSeed: seed,
});

describe('board fight runner', () => {
  it('reads the result from the match winner, then the share of maximum life, and a tie holds for the defender', () => {
    const life = (hp: number, maxHp: number) => ({ hp, maxHp });
    expect(attackerWinsFrom(0, life(0, 100), life(100, 100))).toBe(true);
    expect(attackerWinsFrom(1, life(100, 100), life(0, 100))).toBe(false);
    // More raw life but a smaller share loses; less raw life but a larger share wins.
    expect(attackerWinsFrom(undefined, life(200, 900), life(90, 100))).toBe(false);
    expect(attackerWinsFrom(undefined, life(90, 100), life(200, 900))).toBe(true);
    // Equal shares of different maxima (no rounding on the way).
    expect(attackerWinsFrom(-1, life(110, 550), life(73.6, 368))).toBe(false);
  });

  it('puts the attacker on team 0 and seeds the match from the request', () => {
    const s = boardFightSetup(req(77));
    expect(s.seed).toBe(77);
    expect(s.p1.map((m) => m.character)).toEqual([req(77).attackerHero]);
    expect(s.p2.map((m) => m.character)).toEqual([req(77).defenderHero]);
    expect(BOARD_FIGHT_MAX_TICKS).toBe(3000);
  });

  it('is deterministic for one request and returns the result with health', async () => {
    const a = await runBoardFight(req(5));
    const b = await runBoardFight(req(5));
    expect(typeof a.attackerWins).toBe('boolean');
    expect(a.attackerHp).toBeGreaterThanOrEqual(0);
    expect(b).toEqual(a);
  });
});

describe('board fight in the Arena', () => {
  const contest = (stage: FightRequest['stage']): FightRequest => ({ ...req(77), stage });
  const launchFor = (r: FightRequest, attackerSide: 0 | 1, flags = { cc: false }) => boardArenaLaunch(r, attackerSide, flags, () => undefined);

  it.each([
    ['attacks', 0],
    ['defends', 1],
  ] as const)('is the Versus match with the player as Player 1 when the player %s', async (_, attackerSide) => {
    const r = contest('water');
    const [player, enemy] = attackerSide === 0 ? [r.attackerHero, r.defenderHero] : [r.defenderHero, r.attackerHero];
    const launch = await launchFor(r, attackerSide);
    const pick = { player: characterId(player), enemy: characterId(enemy), level: 'normal' as const, stage: 'water' as const };
    expect(launch.setup).toEqual(arcadeSetup(pick, seedForStage(77, 'water')));
    expect(launch.setup.flags.rulesetArcade).toBe(true);
    expect(launch.local2).toBeUndefined();
    expect(launch.enemy).toBeDefined();
    expect(launch.recorder).toBeUndefined();
  });

  it.each(['fire', 'water', 'earth', 'air'] as const)('draws the %s stage for that band', async (stage) => {
    const launch = await launchFor(contest(stage), 0);
    expect(seedForStage(launch.setup.seed, stage)).toBe(launch.setup.seed);
  });

  it('keeps the request seed in the void centre, which has no stage of its own', async () => {
    expect((await launchFor(contest('void'), 0)).setup.seed).toBe(77);
  });

  it('plays the computer at the level of the game, Normal when it has none', async () => {
    levels.length = 0;
    await launchFor({ ...contest('fire'), level: 'hard' }, 0);
    await launchFor(contest('fire'), 1);
    expect(levels).toEqual(['hard', 'normal']);
  });

  it.each([
    ['attacks', 0],
    ['defends', 1],
  ] as const)('gives a drawn match to the defender when the player %s, whoever has more raw life', async (_, attackerSide) => {
    const done = vi.fn<(r: BoardFightResult) => void>();
    options.length = 0;
    await boardArenaLaunch(contest('fire'), attackerSide, { cc: false }, done);
    // Both unhurt in sudden death: level by the Arena's rule, but the attacker's larger hero has more life points.
    const [mine, theirs] = attackerSide === 0 ? [55, 36] : [36, 55];
    const view = { forEachCharacter: (f: (c: { id: number; hp: number }) => void) => { f({ id: 0, hp: mine }); f({ id: 1, hp: theirs }); } };
    options[0]?.onView?.(view as unknown as RenderView);
    options[0]?.onResult({ outcome: 'draw' } as ArcadeResult);
    expect(done).toHaveBeenCalledWith({ attackerWins: false, attackerHp: 55, defenderHp: 36, drawn: true });
  });

  it('takes the Versus flags', async () => {
    const launch = await launchFor(contest('fire'), 0, { cc: true });
    expect(launch.setup.flags.withCrowdControl).toBe(true);
    expect(launch.setup.flags.yAssist).toBeFalsy(); // a Board fight is 1v1: no partner to call
  });
});
