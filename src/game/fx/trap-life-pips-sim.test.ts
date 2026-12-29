/** The trap life pip against the sim's own clock: it must drain over the life each hero's trap really has. */
import {
  ARCADE_WORLD_BASE, ArcadeW, CHARACTERS, Cmd, createMatch, createRenderView, DEFAULT_SIM_FLAGS, RoundPhase, ROUND_TIMER_TICKS, step,
  TRAP_VIEW_STRIDE, type CharacterId, type MatchSetup, type SimWorld,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import { pipFractions } from './trap-life-pips';

const at = (field: number): number => ARCADE_WORLD_BASE + field;

/** A real fight in which `hero` (side 0) plants one trap with the foe far off; calls `seen` on every tick the trap is up. */
function plant(hero: CharacterId, foe: CharacterId, seen: (armLeft: number, lifeLeft: number, frac: number) => void): number {
  const setup: MatchSetup = {
    simVersion: 0, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: hero, xp: 1 }], p2: [{ character: foe, xp: 1 }],
  };
  const w: SimWorld = createMatch(setup);
  const a = w.state.arcade;
  a[at(ArcadeW.round)] = 1;
  a[at(ArcadeW.phase)] = RoundPhase.fight;
  a[at(ArcadeW.phaseUntil)] = 0;
  a[at(ArcadeW.roundTimer)] = ROUND_TIMER_TICKS;
  a[at(ArcadeW.stage)] = 0;
  a[at(ArcadeW.patchCount)] = 0;
  const view = createRenderView(w);
  const me = view.arcade()?.active(0) ?? 0;
  w.state.x[me] = 150; w.state.y[me] = 300; w.state.dir[me] = 0;
  w.state.x[1 - me] = 1100; w.state.y[1 - me] = 500;
  let ticks = 0;
  for (let i = 0; i < 500; i++) {
    step(w, [i === 0 ? Cmd.trap : 0, 0]);
    const ar = view.arcade();
    if (!ar) break;
    let up = false;
    for (let o = 0; o + TRAP_VIEW_STRIDE <= ar.traps.length; o += TRAP_VIEW_STRIDE) {
      if (ar.traps[o] === 0 || ar.traps[o + 3] !== 0) continue;
      const [pip] = pipFractions(ar.traps, 0, ar.trapOwner);
      seen(ar.traps[o + 4] ?? 0, ar.traps[o + 5] ?? 0, pip?.frac ?? -1);
      up = true;
    }
    if (up) ticks++;
    else if (ticks > 0) break;
  }
  return ticks;
}

describe('a trap life pip drains over the trap life the sim gives each hero', () => {
  it('on every armed tick, for every hero', () => {
    const wrong: string[] = [];
    for (const { id } of CHARACTERS) {
      let life = 0;
      let first: string | undefined;
      const foe = CHARACTERS.find((c) => c.id !== id)?.id ?? id;
      const ticks = plant(id, foe, (armLeft, lifeLeft, frac) => {
        if (armLeft > 0) { life = lifeLeft - armLeft; return; }
        if (first === undefined && Math.abs(frac - lifeLeft / life) > 1e-9) {
          first = `${id}: ${String(lifeLeft)} of ${String(life)} ticks left, pip ${frac.toFixed(2)}`;
        }
      });
      if (ticks === 0 || life <= 0) wrong.push(`${id}: no trap seen`);
      else if (first !== undefined) wrong.push(first);
    }
    expect(wrong).toEqual([]);
  });
});
