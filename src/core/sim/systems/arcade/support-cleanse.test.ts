import { describe, expect, it } from 'vitest';
import { CLEANSE_COOLDOWN_TICKS, CcKind, OtKind, SUPPORT_CAST_TICKS } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { SimEventKind, type EventSink, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ArcadeE, EntityFlag, STATUS_SLOTS, STATUS_STRIDE } from '../../state';
import { hasStatus, StatusId } from '../status';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { applyCc } from './cc';
import { applyOt, otOn } from './over-time';
import { skipIntro } from './round-testkit';
import { isFree } from './stun';
import { supportReadyAt } from './support';

const E = (id: number, f: number): number => id * ARCADE_E + f;
const quiet = { emit: () => undefined } as unknown as EventSink;

/** Team 0 = `p1` heroes (id 0 active, id 1 benched partner), team 1 = one pax. */
function arcade(p1: string[], over = false): SimWorld {
  const setup: MatchSetup = {
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: over }, chapter: 1, difficulty: 1,
    p1: p1.map((c) => ({ character: characterId(c), xp: 1 })),
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  const s = w.state;
  s.x[0] = 300; s.y[0] = 300; s.x[2] = 900; s.y[2] = 300;
  return w;
}

/** Same 2v2 setup with withCrowdControl on. */
function ccArcade(): SimWorld {
  const w = skipIntro(createMatch({
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withCrowdControl: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }, { character: characterId('cyclonius'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  w.state.x[0] = 300; w.state.y[0] = 300; w.state.x[2] = 900; w.state.y[2] = 300;
  return w;
}

const cleanses = (evs: readonly SimEvent[]): SimEvent[] => evs.filter((e) => e.kind === SimEventKind.cleanse);
const CAST = Cmd.cleanse | Cmd.down;

describe('support slice D: partner cleanse', () => {
  it('cleanses the benched partner (not the caster) and books pool, cooldown and the cast', () => {
    const w = arcade(['sindarosa', 'cyclonius']);
    const s = w.state;
    const g = now(s);
    expect((s.flags[1] ?? 0) & EntityFlag.benched).not.toBe(0);
    s.arcade[E(1, ArcadeE.rootUntil)] = g + 200;
    s.arcade[E(0, ArcadeE.rootUntil)] = g + 200;
    const evs = cleanses(step(w, [CAST, 0]));
    expect(evs).toMatchObject([{ sourceId: 0, team: 0, cleared: 1, target: 1, boost: 1 }]);
    expect(s.arcade[E(1, ArcadeE.rootUntil)]).toBe(0);
    expect(s.arcade[E(0, ArcadeE.rootUntil)]).toBe(200);
    expect(supportReadyAt(s, 0)).toBe(g + CLEANSE_COOLDOWN_TICKS);
    expect(s.arcade[E(0, ArcadeE.cleanseReadyAt)]).toBe(g + CLEANSE_COOLDOWN_TICKS);
    expect(s.arcade[E(0, ArcadeE.supportCastUntil)]).toBe(g + SUPPORT_CAST_TICKS);
  });

  it('the caster is not free (vulnerable) for exactly SUPPORT_CAST_TICKS', () => {
    const w = arcade(['sindarosa', 'cyclonius']);
    const s = w.state;
    step(w, [CAST, 0]);
    const until = s.arcade[E(0, ArcadeE.supportCastUntil)] ?? 0;
    expect(until - now(s)).toBeGreaterThan(SUPPORT_CAST_TICKS - 3);
    while (now(s) < until) {
      expect(isFree(s, 0)).toBe(false);
      step(w, [0, 0]);
    }
    expect(isFree(s, 0)).toBe(true);
  });

  it('shares the cooldown: the common Cleanse is blocked after a partner cast, and a second partner cast too', () => {
    const w = arcade(['sindarosa', 'cyclonius']);
    const s = w.state;
    step(w, [CAST, 0]);
    for (let i = 0; i < 30; i++) step(w, [0, 0]);
    expect(cleanses(step(w, [Cmd.cleanse, 0]))).toEqual([]);
    expect(cleanses(step(w, [0, 0]))).toEqual([]);
    expect(cleanses(step(w, [CAST, 0]))).toEqual([]);
    expect(supportReadyAt(s, 0)).toBeGreaterThan(now(s));
  });

  it('a cooling support pool refuses the partner cast even when the caster cleanse is ready', () => {
    const w = arcade(['sindarosa', 'cyclonius']);
    const s = w.state;
    step(w, [CAST, 0]);
    s.arcade[E(0, ArcadeE.cleanseReadyAt)] = 0;
    s.arcade[E(1, ArcadeE.rootUntil)] = now(s) + 200;
    for (let i = 0; i < 30; i++) step(w, [0, 0]);
    expect(cleanses(step(w, [CAST, 0]))).toEqual([]);
    expect(s.arcade[E(1, ArcadeE.rootUntil)]).toBe(201);
  });

  it('without Cmd.down it is the plain self Cleanse; in 1v1 down falls back to self too', () => {
    const w = arcade(['sindarosa', 'cyclonius']);
    const s = w.state;
    s.arcade[E(0, ArcadeE.rootUntil)] = now(s) + 200;
    s.arcade[E(1, ArcadeE.rootUntil)] = now(s) + 200;
    const evs = cleanses(step(w, [Cmd.cleanse, 0]));
    expect(evs[0]?.target).toBeUndefined();
    expect(s.arcade[E(0, ArcadeE.rootUntil)]).toBe(0);
    expect(s.arcade[E(1, ArcadeE.rootUntil)]).toBe(200);
    expect(supportReadyAt(s, 0)).toBe(0);
    expect(s.arcade[E(0, ArcadeE.supportCastUntil)]).toBe(0);

    const solo = arcade(['sindarosa']);
    solo.state.arcade[E(0, ArcadeE.rootUntil)] = now(solo.state) + 200;
    expect(cleanses(step(solo, [CAST, 0]))).toMatchObject([{ cleared: 1 }]);
    expect(supportReadyAt(solo.state, 0)).toBe(0);
    expect(solo.state.arcade[E(0, ArcadeE.supportCastUntil)]).toBe(0);
  });

  it('statuses keep running on a benched hero (finding), and the partner cast ends its burning', () => {
    const w = arcade(['sindarosa', 'cyclonius'], true);
    const s = w.state;
    expect(otOn(s)).toBe(true);
    const hp0 = s.hp[1] ?? 0;
    expect(applyOt(w, quiet, 2, 1, 0)).toBe(true);
    for (let i = 0; i < 100; i++) step(w, [0, 0]);
    expect(s.hp[1] ?? 0).toBeLessThan(hp0); // burning pulsed on the bench
    applyOt(w, quiet, 2, 1, 0);
    const evs = step(w, [CAST, 0]);
    expect(cleanses(evs)).toMatchObject([{ target: 1, cleared: 1 }]);
    expect(evs.filter((e) => e.kind === SimEventKind.otEnded)).toMatchObject([{ id: 1 }]);
  });

  describe('each status type on the benched partner', () => {
    it('venom ends and emits otEnded for the benched id', () => {
      const w = arcade(['sindarosa', 'cyclonius'], true);
      expect(applyOt(w, quiet, 2, 1, OtKind.venom)).toBe(true);
      const evs = step(w, [CAST, 0]);
      expect(cleanses(evs)).toMatchObject([{ target: 1, cleared: 1 }]);
      expect(hasStatus(w.state, 1, StatusId.venom)).toBe(false);
      expect(evs.filter((e) => e.kind === SimEventKind.otEnded)).toMatchObject([{ id: 1 }]);
    });

    it('a trap slow ends on the benched partner and not on the caster', () => {
      const w = arcade(['sindarosa', 'cyclonius']);
      const s = w.state;
      s.arcade[E(1, ArcadeE.trapSlowUntil)] = now(s) + 200;
      s.arcade[E(0, ArcadeE.trapSlowUntil)] = now(s) + 200;
      expect(cleanses(step(w, [CAST, 0]))).toMatchObject([{ target: 1, cleared: 1 }]);
      expect(s.arcade[E(1, ArcadeE.trapSlowUntil)]).toBe(0);
      expect(s.arcade[E(0, ArcadeE.trapSlowUntil)]).toBe(200);
    });

    it('an Ice Blast slow ends on the benched partner and gives its speed back', () => {
      const w = arcade(['sindarosa', 'cyclonius']);
      const s = w.state;
      // SIM_VERSION 191: the speed an Ice Blast leaves is the exact sum, and a Cleanse adds the 2 back (no snap to the base).
      s.speed[1] = (s.baseSpeed[1] ?? 0) - 2;
      const b = 1 * STATUS_SLOTS * STATUS_STRIDE;
      s.status[b] = StatusId.iceBlast; s.status[b + 1] = 2; s.status[b + 2] = now(s); s.status[b + 3] = now(s) + 500; s.status[b + 4] = 0;
      expect(cleanses(step(w, [CAST, 0]))).toMatchObject([{ target: 1, cleared: 1 }]);
      expect(hasStatus(s, 1, StatusId.iceBlast)).toBe(false);
      expect(s.speed[1]).toBe(s.baseSpeed[1]);
    });

    it('silence ends on the benched partner (withCrowdControl)', () => {
      const cc = ccArcade();
      expect(applyCc(cc, quiet, 2, 2, 1, CcKind.silenced, 300)).toBe(true);
      expect(hasStatus(cc.state, 1, StatusId.silenced)).toBe(true);
      expect(cleanses(step(cc, [CAST, 0]))).toMatchObject([{ target: 1, cleared: 1 }]);
      expect(hasStatus(cc.state, 1, StatusId.silenced)).toBe(false);
    });

    it('stun, daze and the ccWard are not cleansable: the partner cast leaves them and clears 0', () => {
      const cc = ccArcade();
      const s = cc.state;
      expect(applyCc(cc, quiet, 2, 2, 1, CcKind.daze, 100)).toBe(true); // a hard CC zeroes stunUntil, so stun goes on after it
      s.arcade[E(1, ArcadeE.stunUntil)] = now(s) + 200;
      expect(hasStatus(s, 1, StatusId.ccWard)).toBe(true);
      expect(cleanses(step(cc, [CAST, 0]))).toMatchObject([{ target: 1, cleared: 0 }]);
      expect(s.arcade[E(1, ArcadeE.stunUntil)]).toBeGreaterThan(now(s));
      expect(hasStatus(s, 1, StatusId.dazed)).toBe(true);
      expect(hasStatus(s, 1, StatusId.ccWard)).toBe(true);
    });
  });
});
