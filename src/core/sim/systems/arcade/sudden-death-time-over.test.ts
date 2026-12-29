import { describe, expect, it } from 'vitest';
import { ROUNDS_TO_WIN, RoundPhase } from '../../../data/arcade';
import { CHARACTERS } from '../../../data/characters';
import { SimEventKind } from '../../events';
import { ARCADE_T, ARCADE_TEAM_BASE, ArcadeT, ArcadeW } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { teamHpPm } from './round';
import { AW, IDLE, duel, of } from './round-helpers';

const HEROES: readonly string[] = CHARACTERS.map((c) => c.id);
/** `size` heroes of the list from `at` on. */
const team = (at: number, size: number): string[] => Array.from({ length: size }, (_, k) => HEROES[(at + k) % HEROES.length] as string);

/** Round 1 (or, both teams on match point, the sudden-death round) in its fight phase. Team ids: 0.. and size.. */
function fightOf(p1: readonly string[], p2: readonly string[], sudden: boolean): SimWorld {
  const w = duel(p1, p2);
  const a = w.state.arcade;
  step(w, IDLE);
  if (sudden) {
    for (const t of [0, 1]) a[ARCADE_TEAM_BASE + t * ARCADE_T + ArcadeT.roundsWon] = ROUNDS_TO_WIN;
    a[AW(ArcadeW.phase)] = RoundPhase.roundEnd;
    a[AW(ArcadeW.phaseUntil)] = 0;
    step(w, IDLE);
  }
  expect(a[AW(ArcadeW.sudden)]).toBe(sudden ? 1 : 0);
  a[AW(ArcadeW.phase)] = RoundPhase.fight;
  return w;
}

/** The winner when the timer runs out on the next tick (-1 a draw). */
function timeOut(w: SimWorld): number {
  w.state.arcade[AW(ArcadeW.roundTimer)] = 1;
  return of(step(w, IDLE), SimEventKind.roundEnded)[0]?.['winner'] ?? -9;
}

/** Hero `id` keeps `share` of the life it has now. */
const keep = (w: SimWorld, id: number, share: number): void => {
  w.state.hp[id] = (w.state.hp[id] ?? 0) * share;
};

describe('time over in sudden death (live rules)', () => {
  it.each([1, 2, 3])('nobody hurt is a draw for every pairing of heroes, %i a side', (size) => {
    const decided: string[] = [];
    for (let i = 0; i < HEROES.length; i++) {
      for (let j = 0; j < HEROES.length; j++) {
        const winner = timeOut(fightOf(team(i, size), team(j, size), true));
        if (winner !== -1) decided.push(`${team(i, size).join('+')} v ${team(j, size).join('+')}: ${String(winner)}`);
      }
    }
    expect(decided).toEqual([]);
  });

  it('the side that took any damage at all loses, whichever heroes stand there', () => {
    const wrong: string[] = [];
    for (let i = 0; i < HEROES.length; i++) {
      for (let j = 0; j < HEROES.length; j++) {
        for (const hurt of [0, 1]) {
          const w = fightOf(team(i, 1), team(j, 1), true);
          keep(w, hurt, 1 - 1e-6);
          if (timeOut(w) !== 1 - hurt) wrong.push(`${team(i, 1).join()} v ${team(j, 1).join()}, side ${String(hurt)} hurt`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('life healed above the starting share counts', () => {
    for (const side of [0, 1]) {
      const w = fightOf(['kindrel'], ['curomo'], true);
      w.state.hp[side] = (w.state.hp[side] ?? 0) + 1;
      expect(timeOut(w)).toBe(side);
    }
  });

  it('a KO is scored as before: nobody is perfect on a tenth of their life', () => {
    const w = fightOf(['kindrel'], ['curomo'], true);
    w.state.hp[1] = 0;
    expect(of(step(w, IDLE), SimEventKind.ko)[0]).toMatchObject({ team: 1, perfect: 0 });
  });
});

describe('time over in a team fight (live rules)', () => {
  it.each([false, true])('a side that lost more life never wins on each hero rounding down (sudden death: %s)', (sudden) => {
    // Team 0: two scratches. Team 1: one hero whole, the other down half a per mille, which is far more.
    const w = fightOf(['kindrel', 'curomo'], ['fiara', 'treenoc'], sudden);
    keep(w, 0, 1 - 1e-6);
    keep(w, 1, 1 - 1e-6);
    keep(w, 3, 1 - 5e-4);
    expect(timeOut(w)).not.toBe(1);
  });

  it('the score is the rounded-down sum over the roster, and full only when nobody is hurt', () => {
    const w = fightOf(['kindrel', 'curomo'], ['fiara', 'treenoc'], false);
    expect(teamHpPm(w.state, 0)).toEqual({ score: 2000, full: 2000 });
    keep(w, 0, 1 - 1e-6);
    keep(w, 1, 1 - 1e-6);
    expect(teamHpPm(w.state, 0)).toEqual({ score: 1999, full: 2000 });
  });
});
