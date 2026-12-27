import { describe, expect, it, vi } from 'vitest';
import { METER_BAR, TrapKind, TrapReason } from '../../../data/arcade';
import { MINION_HERO_ROWS, MINION_ROWS } from '../../../data/arcade-minions';
import { FLUTTER_DAMAGE, FLUTTER_HALF_DAMAGE, TRAP_BOX_PX } from '../../../data/arcade-traps';
import { SUPER_TIDE_DAMAGE } from '../../../data/arcade-supers';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { allocEntity } from '../../alloc';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { createSnapshotBuf, restore, snapshot } from '../../snapshot';
import { ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';
import { flutterPops } from './trap-flutter';
import { minionBoxOverlaps } from './trap-minion-area';

// The switch ships off; `flag.on` forces MINION_AREA_HITS_ON for one run, so the whole sim step is driven with it.
const flag = vi.hoisted(() => ({ on: false }));
const shipped = vi.hoisted(() => ({ on: true }));
vi.mock('../../../data/arcade-minions', (orig) =>
  orig<typeof import('../../../data/arcade-minions')>().then((m) => {
    shipped.on = m.MINION_AREA_HITS_ON;
    return { ...m, get MINION_AREA_HITS_ON() { return flag.on; } };
  }),
);

const forced = <T>(f: () => T): T => {
  flag.on = true;
  try {
    return f();
  } finally {
    flag.on = false;
  }
};

const BIG_HP = 500; // far above any one hit, so a second hit would show
const MOTE_HP = MINION_ROWS[MINION_HERO_ROWS['wispera'] ?? 0]?.hp ?? 0; // the Mote Swarm's real hp
const T = (f: number, slot: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
const hpOf = (w: SimWorld, slot: number): number => -(w.state.arcade[T(TrapF.armAt, slot)] ?? 0);

/** `caster` (team 0, id 0, facing east) at x 300 with a full bar, pax (team 1, id 1) far right at x 1100. */
function duel(caster: string): SimWorld {
  const setup: MatchSetup = {
    simVersion: 184, seed: 3, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(caster), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  const s = w.state;
  s.x[0] = 300; s.y[0] = 300; s.x[1] = 1100; s.y[1] = 300;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = METER_BAR;
  return w;
}

/** A hand-placed armed minion of `team` (owner = the team's hero; pax and the casters have no minion row, so it stands still). */
function minion(w: SimWorld, slot: number, team: number, x: number, hp = BIG_HP): void {
  const a = w.state.arcade;
  a[T(TrapF.kind, slot)] = TrapKind.minion;
  a[T(TrapF.team, slot)] = team;
  a[T(TrapF.owner, slot)] = team;
  a[T(TrapF.x, slot)] = x;
  a[T(TrapF.y, slot)] = 300;
  a[T(TrapF.armAt, slot)] = -hp;
  a[T(TrapF.endAt, slot)] = now(w.state) + 280;
}

/** Fiara's armed flutter (team 0) in slot 0 at (`x`, 300), timing out after `life` ticks. */
function flutter(w: SimWorld, x: number, life = 1): void {
  const a = w.state.arcade;
  a[T(TrapF.kind, 0)] = TrapKind.fireBomb;
  a[T(TrapF.team, 0)] = 0;
  a[T(TrapF.owner, 0)] = 0;
  a[T(TrapF.x, 0)] = x;
  a[T(TrapF.y, 0)] = 300;
  a[T(TrapF.armAt, 0)] = 0;
  a[T(TrapF.endAt, 0)] = now(w.state) + life;
}

/** Steps `n` ticks, team 0 pressing Super on the first when `cast`. */
function run(w: SimWorld, n: number, cast = false): SimEvent[] {
  const out: SimEvent[] = [];
  for (let t = 0; t < n; t++) out.push(...step(w, [cast && t === 0 ? Cmd.super : 0, 0]));
  return out;
}

const broken = (ev: readonly SimEvent[]): SimEvent[] => ev.filter((e) => e.kind === SimEventKind.trapTriggered && e['trap'] === TrapKind.minion && e['reason'] === TrapReason.broken);

describe('switch', () => {
  it('ships off', () => {
    expect(shipped.on).toBe(false);
  });
});

describe('Tidal Wave on a minion', () => {
  const wave = (team: number, x: number, hp = BIG_HP): { w: SimWorld; ev: SimEvent[] } =>
    forced(() => {
      const w = duel('curomo');
      minion(w, 0, team, x, hp);
      const ev = run(w, 80, true);
      expect(ev.filter((e) => e.kind === SimEventKind.superEnded)).toHaveLength(1);
      return { w, ev };
    });

  it('damages a foe minion exactly once, though the wave overlaps it for many ticks', () => {
    expect(hpOf(wave(1, 600).w, 0)).toBe(BIG_HP - SUPER_TIDE_DAMAGE);
  });

  it('marks each minion on its own: two foe minions each take one hit', () => {
    forced(() => {
      const w = duel('curomo');
      minion(w, 0, 1, 600);
      minion(w, 1, 1, 640);
      run(w, 80, true);
      expect([hpOf(w, 0), hpOf(w, 1)]).toEqual([BIG_HP - SUPER_TIDE_DAMAGE, BIG_HP - SUPER_TIDE_DAMAGE]);
    });
  });

  it('kills a minion of real hp with one broken event', () => {
    const { w, ev } = wave(1, 600, MOTE_HP);
    expect(w.state.arcade[T(TrapF.kind, 0)]).toBe(0);
    expect(broken(ev)).toMatchObject([{ team: 1 }]);
  });

  it("leaves the caster's own minion alone", () => {
    expect(hpOf(wave(0, 600).w, 0)).toBe(BIG_HP);
  });

  it('a miss does nothing: a minion behind the caster', () => {
    expect(hpOf(wave(1, 60).w, 0)).toBe(BIG_HP);
  });

  it('a snapshot restored mid-wave does not hit twice', () => {
    forced(() => {
      const w = duel('curomo');
      minion(w, 0, 1, 600);
      run(w, 1, true);
      for (let t = 0; hpOf(w, 0) === BIG_HP && t < 80; t++) run(w, 1);
      const fx = (w.state.arcade[ARCADE_TEAM_BASE + ArcadeT.superState] ?? 0) - 1;
      const s = w.state;
      expect(minionBoxOverlaps(600, 300, 0, s.x[fx] ?? 0, s.y[fx] ?? 0, s.w[fx] ?? 0, s.h[fx] ?? 0)).toBe(true); // it would hit again
      const buf = createSnapshotBuf(s);
      snapshot(s, buf);
      run(w, 40);
      const end = hash(s);
      restore(s, buf);
      run(w, 40);
      expect(hpOf(w, 0)).toBe(BIG_HP - SUPER_TIDE_DAMAGE);
      expect(hash(s)).toBe(end);
    });
  });

  it('switched off, the wave passes over a foe minion and leaves no mark', () => {
    const w = duel('curomo');
    minion(w, 0, 1, 600);
    const ev = run(w, 80, true);
    expect(ev.filter((e) => e.kind === SimEventKind.superEnded)).toHaveLength(1);
    expect(hpOf(w, 0)).toBe(BIG_HP);
  });

  it('with no minion planted the switch changes no state', () => {
    const hashes = (): number[] => {
      const w = duel('curomo');
      return Array.from({ length: 60 }, (_, t) => {
        run(w, 1, t === 0);
        return hash(w.state);
      });
    };
    expect(forced(hashes)).toEqual(hashes());
  });
});

describe('Ember Flutter burst on a minion', () => {
  const burst = (team: number, x: number, hp = BIG_HP): { w: SimWorld; ev: SimEvent[] } => {
    const w = duel('fiara');
    flutter(w, 600);
    minion(w, 1, team, x, hp);
    return { w, ev: run(w, 30) };
  };

  it('damages a foe minion exactly once', () => {
    const { w } = forced(() => burst(1, 600));
    expect(w.state.arcade[T(TrapF.kind, 0)]).toBe(0); // it burst
    expect(hpOf(w, 1)).toBe(BIG_HP - FLUTTER_DAMAGE);
  });

  it('kills a minion of real hp with one broken event', () => {
    const { w, ev } = forced(() => burst(1, 600, MOTE_HP));
    expect(w.state.arcade[T(TrapF.kind, 1)]).toBe(0);
    expect(broken(ev)).toMatchObject([{ team: 1 }]);
  });

  it("leaves the caster's own minion alone", () => {
    expect(hpOf(forced(() => burst(0, 600)).w, 1)).toBe(BIG_HP);
  });

  it('a miss does nothing: a minion outside the blast', () => {
    expect(hpOf(forced(() => burst(1, 800)).w, 1)).toBe(BIG_HP);
  });

  it('the half burst of a shot-popped flutter hurts the shooter team minion once', () => {
    forced(() => {
      const w = duel('fiara');
      const s = w.state;
      flutter(w, 600, 100);
      minion(w, 1, 1, 600);
      const shot = allocEntity(s);
      s.team[shot] = 1; s.x[shot] = 600; s.y[shot] = 300; s.w[shot] = TRAP_BOX_PX; s.h[shot] = TRAP_BOX_PX;
      expect(flutterPops(w, new EventSink(now(s)), shot)).toBe(true);
      expect(hpOf(w, 1)).toBe(BIG_HP - FLUTTER_HALF_DAMAGE);
    });
  });

  it('switched off, the burst passes over a foe minion', () => {
    const { w } = burst(1, 600);
    expect(w.state.arcade[T(TrapF.kind, 0)]).toBe(0);
    expect(hpOf(w, 1)).toBe(BIG_HP);
  });
});
