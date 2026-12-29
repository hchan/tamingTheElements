import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  CHIME_COOLDOWN_TICKS, CHIME_LIFE_TICKS, DEVIL_COOLDOWN_TICKS, DEVIL_LIFE_TICKS, FLUTTER_COOLDOWN_TICKS, FLUTTER_LIFE_TICKS, LEECH_COOLDOWN_TICKS, LEECH_LIFE_TICKS, SLIME_COOLDOWN_TICKS,
  SLIME_LIFE_TICKS, TUSK_COOLDOWN_TICKS, TUSK_LIFE_TICKS,
} from '../../data/arcade-traps';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { now } from '../../sim/clock';
import { Cmd } from '../../sim/commands';
import { EventSink } from '../../sim/events';
import { createMatch } from '../../sim/match';
import { ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, TRAP_STRIDE, TRAP_TABLE, TRAP_WORLD_MAX, TrapF } from '../../sim/state';
import { step } from '../../sim/step';
import { Press } from '../../sim/systems/arcade/buffer';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { castTrap, trapCount } from '../../sim/systems/arcade/trap';
import type { SimWorld } from '../../sim/world';
import { createObservationView } from '../agent';
import { ArcadeTactics } from './arcade';
import { centreDist } from './arcade-ai-trap';
import { AI_NORMAL, ZONER } from './arcade-ai';
import * as chime from './arcade-chime';
import * as devil from './arcade-devil';
import * as flutter from './arcade-flutter';
import * as leech from './arcade-leech';
import * as slime from './arcade-slime';
import { SETUP } from './arcade-test-kit';
import * as tusks from './arcade-tusks';

/**
 * Flag matrix over a stepped 1v1 match for the six dark slot-3 hero rules. Two flags gate each plant: the sim flag (castTrap's
 * optional trailing argument, the sim-side seam) and the AI flag (the last `<x>PlantWanted` argument). ArcadeTactics has no
 * constructor seam for either (both are module constants read as default arguments), so the rule call it makes is wrapped:
 * `mode` appends (simFlag, aiFlag) to the real rule (and counts its yes answers in `fires`), and the planting itself is run through
 * castTrap with the sim flag as given.
 */
const mode = { sim: false, ai: false, fires: 0 };
type Wanted = (...args: unknown[]) => boolean;
interface Hero {
  name: string; hero: string; foeDx: number; guardDx?: number; life: number; cooldown: number; castIdx: number;
  mod: Record<string, unknown>; fn: string;
}
// castIdx: position of the hero's flag among castTrap's trailing booleans (tusks, leech, maw, lava, slime, urchin, chime, shell, devil, flutter, thorn).
const HEROES: Hero[] = [
  { name: 'slime', hero: 'ishimi', foeDx: 80, guardDx: 40, life: SLIME_LIFE_TICKS, cooldown: SLIME_COOLDOWN_TICKS, castIdx: 4, mod: slime, fn: 'slimePlantWanted' },
  { name: 'leech', hero: 'curomo', foeDx: 100, life: LEECH_LIFE_TICKS, cooldown: LEECH_COOLDOWN_TICKS, castIdx: 1, mod: leech, fn: 'leechPlantWanted' },
  { name: 'flutter', hero: 'fiara', foeDx: 200, life: FLUTTER_LIFE_TICKS, cooldown: FLUTTER_COOLDOWN_TICKS, castIdx: 9, mod: flutter, fn: 'flutterPlantWanted' },
  { name: 'tusks', hero: 'pax', foeDx: 110, life: TUSK_LIFE_TICKS, cooldown: TUSK_COOLDOWN_TICKS, castIdx: 0, mod: tusks, fn: 'tusksPlantWanted' },
  { name: 'devil', hero: 'cyclonius', foeDx: 160, life: DEVIL_LIFE_TICKS, cooldown: DEVIL_COOLDOWN_TICKS, castIdx: 8, mod: devil, fn: 'devilPlantWanted' },
  { name: 'chime', hero: 'echo', foeDx: 110, life: CHIME_LIFE_TICKS, cooldown: CHIME_COOLDOWN_TICKS, castIdx: 6, mod: chime, fn: 'chimePlantWanted' },
];
const TICKS = 100;
/** Where a match starts: the hero's x and the side the foe stands on. The own-trap test plays one match per spot. */
interface Spot { x: number; side: 1 | -1 }
const SPOTS: readonly Spot[] = [{ x: 400, side: 1 }, { x: 400, side: -1 }, { x: 300, side: 1 }, { x: 500, side: -1 }];
type CastFlags = [boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean];

const REAL = new Map<string, Wanted>(HEROES.map((h) => [h.fn, h.mod[h.fn] as Wanted]));

beforeAll(() => {
  for (const h of HEROES) {
    const real = REAL.get(h.fn) as Wanted;
    vi.spyOn(h.mod as Record<string, Wanted>, h.fn).mockImplementation((...args: unknown[]) => {
      const wanted = real(...args, mode.sim, mode.ai);
      if (wanted) mode.fires++;
      return wanted;
    });
  }
});
afterEach(() => { mode.sim = false; mode.ai = false; });

/** Calls the real (unwrapped) rule for `h` with both flags on, from the live view `v` but with `traps` as the trap list. */
function ask(h: Hero, v: ReturnType<typeof createObservationView>, traps: NonNullable<typeof v.arcade>['traps'], real: Wanted): boolean {
  const self = v.self;
  const opp = v.opponent;
  if (self === undefined || opp === undefined) throw new Error('no fighters');
  if (h.name === 'slime') return real(h.hero, centreDist(self, opp), false, traps, true, true);
  if (h.name === 'leech') return real(h.hero, self, opp, false, self.hp, traps, true, true);
  return real(h.hero, self, opp, false, traps, true, true);
}

interface Run { ruleWithOwn: boolean; ruleWithout: boolean; plants: number; lands: number; firstPlant: number; planted: number; live: number; life: number; cooldown: number; whileLive: number }

/** The life (endAt - armAt) of team 0's last trap slot in the table (0: none). */
function ownLife(s: SimWorld['state']): number {
  let life = 0;
  for (let t = 0; t < TRAP_WORLD_MAX; t++) {
    const b = ARCADE_WORLD_BASE + TRAP_TABLE + t * TRAP_STRIDE;
    if ((s.arcade[b + TrapF.kind] ?? 0) !== 0 && s.arcade[b + TrapF.team] === 0) life = (s.arcade[b + TrapF.endAt] ?? 0) - (s.arcade[b + TrapF.armAt] ?? 0);
  }
  return life;
}

/** Side 0 (the hero, AI) faces a foe foeDx px away on the same row (`spot`); the foe guards when asked. `noCooldown` clears the plant cooldown each tick. */
function play(h: Hero, sim: boolean, ai: boolean, o: { guard?: boolean; noCooldown?: boolean; near?: boolean; spot?: Spot } = {}): Run {
  mode.sim = sim; mode.ai = ai;
  const w: SimWorld = skipIntro(createMatch({
    ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
    p1: [{ character: characterId(h.hero), xp: 1 }], p2: [{ character: characterId('rokcore'), xp: 1 }],
  }));
  const s = w.state;
  const { x, side } = o.spot ?? { x: 400, side: 1 };
  s.x[0] = x; s.y[0] = 300; s.x[1] = x + side * (o.guard === true || o.near === true ? h.guardDx ?? h.foeDx : h.foeDx); s.y[1] = 300; s.hp[0] = 10_000; s.hp[1] = 10_000;
  const flags = Array.from({ length: 11 }, (_, i) => sim && i === h.castIdx) as CastFlags;
  const agent = new ArcadeTactics(AI_NORMAL, ZONER);
  const r: Run = { plants: 0, lands: 0, firstPlant: -1, planted: -1, live: 0, life: 0, cooldown: 0, whileLive: 0, ruleWithOwn: true, ruleWithout: false };
  if (o.guard === true) for (let i = 0; i < 5; i++) step(w, [0, Cmd.guard]); // let the foe's guard come up before the AI looks
  for (let i = 0; i < TICKS; i++) {
    if (o.noCooldown === true) s.arcade[ArcadeE.trapReadyAt] = 0;
    const fires = mode.fires;
    const cmd = agent.apply(createObservationView(w, 0), 0);
    if ((cmd & Cmd.trap) !== 0) {
      r.plants++;
      // Only the hero rule's commands: the AI's generic trap reasons still command up to TRAP_TEAM_MAX (the sim's hero cap refuses).
      if (mode.fires > fires && trapCount(s, 0) > 0) r.whileLive++;
      if (r.firstPlant < 0) r.firstPlant = i;
      // The sim-side plant with the sim flag as given (step's own trap pass reads the dark defaults and cannot be told otherwise).
      // Each command is a new press (step never sees the trap bit), so clear the used mark as recordTeam does; else only the first lands.
      s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
      s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
      const before = trapCount(s, 0);
      castTrap(w, new EventSink(now(s)), 0, ...flags);
      if (trapCount(s, 0) > before) r.lands++;
      if (r.planted < 0 && trapCount(s, 0) > 0) r.planted = i;
      r.life = ownLife(s);
      r.cooldown = (s.arcade[ArcadeE.trapReadyAt] ?? 0) - now(s);
      const v = createObservationView(w, 0);
      if (r.plants === 1 && v.arcade !== undefined) {
        r.ruleWithOwn = ask(h, v, v.arcade.traps, REAL.get(h.fn) as Wanted);
        r.ruleWithout = ask(h, v, v.arcade.traps.filter((x) => !x.own), REAL.get(h.fn) as Wanted);
      }
    }
    r.live = Math.max(r.live, trapCount(s, 0));
    step(w, [cmd & ~Cmd.trap, o.guard === true ? Cmd.guard : 0]);
  }
  return r;
}

// Pinned seeded counts of traps that landed per SPOTS match, with the cooldown cleared every tick (measured). Tusks and
// chime re-plant inside a match once the foe has set the last one off; the others plant once per match, hence several matches.
const FREE_LANDS: Record<string, number[]> = {
  chime: [2, 1, 2, 1], devil: [1, 1, 1, 1], flutter: [1, 1, 1, 1], leech: [1, 1, 1, 1], slime: [1, 1, 1, 1], tusks: [3, 3, 3, 3],
};

describe.each(HEROES)('trap flag matrix over a stepped match: $name ($hero)', (h) => {
  it('(a) sim flag on, AI flag off: the AI never plants and nothing lands', () => {
    const r = play(h, true, false);
    expect(r.plants).toBe(0);
    expect(r.live).toBe(0);
  });

  it('(a) AI flag on, sim flag off: the rule answers false too (never plants)', () => {
    expect(play(h, false, true).plants).toBe(0);
  });

  it('(b) both on: a plant command is issued and the hero trap entity appears in the sim state within the window', () => {
    const r = play(h, true, true);
    expect(r.plants).toBe(1);
    expect(r.firstPlant).toBe(0);
    expect(r.firstPlant).toBeLessThan(TICKS);
    expect(r.planted).toBe(r.firstPlant); // castTrap landed it on the very tick of the command
    expect(r.live).toBe(1);
    expect(r.cooldown).toBe(h.cooldown); // slime's dark effect is only in stepTraps (sticky floor): its cast equals the generic Puddle's (the sticky floor has its own test)
    expect(r.life).toBe(h.life); // the hero's own dark trap (the sim flag took effect), not the generic life
  });

  it('(c) own trap live: the hero rule never plants while one stands, even with the cooldown cleared every tick', () => {
    const runs = SPOTS.map((spot) => play(h, true, true, { noCooldown: true, spot }));
    expect(runs.map((r) => r.lands)).toEqual(FREE_LANDS[h.name]); // the rule does fire when no own trap stands (so the check below can bite)
    for (const r of runs) {
      expect(r.live).toBe(1);
      expect(r.whileLive).toBe(0);
      // The AI's own canPlant spot check can also stop a re-plant, so the rule's own-trap clause is probed directly on the live state.
      expect(r.ruleWithout).toBe(true);
      expect(r.ruleWithOwn).toBe(false);
    }
  });

  it('(c) foe guarding: the AI does not plant', () => {
    // Control at the same distance without a guard: the AI does plant, so the guard (not the range gate) is what holds it back below.
    expect(play(h, true, true, { near: true }).plants).toBe(1);
    const r = play(h, true, true, { guard: true });
    expect(r.plants).toBe(0);
  });
});
