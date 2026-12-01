import { describe, expect, it } from 'vitest';
import {
  Cmd, DEFAULT_SIM_FLAGS, RandomBot, SIM_VERSION, SimEventKind, characterId, collectCommands, createMatch, step,
  type SimEvent,
} from '@core/index';
import { cueFor } from '../audio/sound-map';
import { ELEMENT_COLORS, KO_SHAKE, SHAKE_BY_STRENGTH, SPARKS_BY_STRENGTH } from './event-fx';
import { arcadeFx, confirmed, dmg, recorder, stop } from './event-fx-test-helpers';
import { shakeBoost } from './hit-feel';

describe('EventFx, Arcade (FUN-DESIGN section 3)', () => {
  it('drives a hit from hitConfirmed: element flash, number, sparks by strength; the paired damage is skipped', () => {
    for (const strength of [0, 1, 2, 3]) {
      const { sink, log } = recorder();
      arcadeFx(sink).consume([dmg(1, 0), confirmed(1, strength)]);
      const fire = ELEMENT_COLORS.fire.toString(16);
      // A super hit (3) gets the big gold superHit number only, never the small white one on top (qa-r18).
      expect(log).toEqual([`flash3:${fire}`, ...(strength === 3 ? [] : ['number3=12']), `burst3x${String(SPARKS_BY_STRENGTH[strength])}:${fire}`, ...(strength === 0 ? ['spark3'] : [])]);
    }
  });
  it('tags scaled and counter hits and falls back to the void colour for an unknown attacker', () => {
    const { sink, log } = recorder();
    arcadeFx(sink).consume([confirmed(1, 0, { scalePm: 900, counter: 1, attacker: 7 })]);
    expect(log.slice(0, 2)).toEqual([`flash3:${ELEMENT_COLORS.void.toString(16)}`, 'number3=12sc']);
  });
  it('the hit-stop jitters the victim until the freeze deadline and shakes by strength (light a small nudge, KO strongest)', () => {
    const shakes = SHAKE_BY_STRENGTH.map((s, i) => (s ? [`shake${String(s[0])}@${String(s[1] * shakeBoost(i))}`] : []));
    for (const strength of [0, 1, 2, 3]) {
      const { sink, log } = recorder();
      arcadeFx(sink).consume([confirmed(10, strength), stop(10, 6)]);
      expect(log.slice(strength === 3 ? 2 : strength === 0 ? 4 : 3)).toEqual(['jitter3<17', ...(shakes[strength] ?? [])]);
    }
    const { sink, log } = recorder();
    arcadeFx(sink).consume([confirmed(10, 0), stop(10, 30, 3)]);
    expect(log.slice(4)).toEqual(['jitter3<41', `shake${String(KO_SHAKE[0])}@${String(KO_SHAKE[1])}`]);
  });
  it('a KO stop punches the camera in, but not under reduced motion and not for an ordinary hit', () => {
    for (const reduced of [false, true]) {
      const { sink } = recorder();
      let punches = 0;
      sink.koPunch = () => { punches++; };
      const fx = arcadeFx(sink, reduced);
      fx.consume([confirmed(10, 0), stop(10, 30, 3), confirmed(60, 3), stop(60, 6)]);
      expect(punches).toBe(reduced ? 0 : 1);
    }
  });
  it('a KO stop washes the screen and rings the victim; heavy hits ring, light ones and reduced motion do not', () => {
    for (const reduced of [false, true]) {
      const { sink } = recorder();
      const calls: string[] = [];
      sink.koWash = () => { calls.push('wash'); };
      sink.ring = (t, _c, w) => { calls.push(`ring${String(t)}w${String(w)}`); };
      arcadeFx(sink, reduced).consume([confirmed(10, 1), stop(10, 6), confirmed(20, 2), stop(20, 6), confirmed(30, 0), stop(30, 30, 3)]);
      expect(calls).toEqual(reduced ? [] : ['ring3w2', 'wash', 'ring3w4']);
    }
  });
  it('does not jitter on a stop that no hit of the same tick and source explains', () => {
    const { sink, log } = recorder();
    arcadeFx(sink).consume([confirmed(10, 1), { ...stop(11, 6), sourceId: 4 }]);
    expect(log.some((l) => l.startsWith('jitter'))).toBe(false);
  });
  it('the super freeze (cause 2, the caster as source) starts the cinematic until its deadline, once, with no shake', () => {
    const { sink, log } = recorder();
    const fx = arcadeFx(sink);
    const freeze = { ...stop(20, 40, 2), sourceId: 0 };
    // A heavy hit earlier in the same tick must not lend its shake (or jitter) to the super freeze.
    fx.consume([confirmed(20, 2), freeze]);
    fx.consume([freeze]);
    expect(log.slice(3)).toEqual(['super0@20<61']);
    const reduced = recorder();
    arcadeFx(reduced.sink, true).consume([freeze]);
    expect(reduced.log).toEqual(['super0@20<61r']);
  });
  it('heavy hits ask for a view-only wash hold, light hits and reduced motion do not', () => {
    const holdOf = (strength: number, reduced = false): number[] => {
      const { sink, holds } = recorder();
      arcadeFx(sink, reduced).consume([confirmed(10, strength)]);
      return holds;
    };
    expect([0, 1, 2, 3].map((st) => holdOf(st)[0])).toEqual([0, 0, 2, 4]);
    expect(holdOf(3, true)).toEqual([0]);
  });
  it('an unpaired stop neither jitters nor shakes with an earlier hit strength', () => {
    const { sink, log } = recorder();
    arcadeFx(sink).consume([confirmed(10, 3), { ...stop(11, 6), sourceId: 4 }]);
    expect(log.slice(3)).toEqual([]);
  });
  it('reduced motion drops motion only: one static spark, no particles, shake or jitter; flash and number stay', () => {
    const { sink, log } = recorder();
    arcadeFx(sink, true).consume([confirmed(10, 2), stop(10, 30, 3)]);
    expect(log).toEqual([`flash3:${ELEMENT_COLORS.fire.toString(16)}`, 'number3=12', 'spark3']);
  });
});

/** Runs a real Arcade match (a scripted opening, then random bots) and returns every event. */
function arcadeEvents(p1: readonly string[], p2: readonly string[]): SimEvent[] {
  const roster = (ids: readonly string[]): { character: ReturnType<typeof characterId>; xp: number }[] =>
    ids.map((id) => ({ character: characterId(id), xp: 0 }));
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: roster(p1), p2: roster(p2),
  });
  const s = world.state;
  s.x[0] = 400; s.y[0] = 300; s.dir[0] = 0;
  s.x[2] = 600; s.y[2] = 300; s.dir[2] = 4;
  const events: SimEvent[] = [];
  for (let t = 0; t < 200; t++) events.push(...step(world, [Cmd.primary, 0]));
  const bots = [new RandomBot('p1'), new RandomBot('p2')] as const;
  for (let t = 0; t < 3000 && !events.some((e) => e.kind === SimEventKind.matchEnded); t++) {
    events.push(...step(world, collectCommands(world, bots)));
  }
  return events;
}

describe('feedback coverage (FUN-DESIGN section 4): every hitConfirmed gets a flash, a spark and a sound', () => {
  const matches = [
    arcadeEvents(['sindarosa', 'curomo'], ['pax', 'wispera']),
    arcadeEvents(['rokcore', 'wispera'], ['cyclonius', 'curomo']),
    arcadeEvents(['morblass', 'treenoc'], ['sindarosa', 'fiara']),
  ];

  it('the matches land light, medium and heavy hits', () => {
    const hits = matches.flat().filter((e) => e.kind === SimEventKind.hitConfirmed);
    expect(hits.length).toBeGreaterThan(10);
    // Light, medium and heavy at least (best-of-3 matches run long enough for a chord super, strength 3, too).
    expect([...new Set(hits.map((h) => h.strength))]).toEqual(expect.arrayContaining([0, 1, 2]));
  });

  for (const [m, events] of matches.entries()) for (const reduced of [false, true]) {
    const hits = events.filter((e) => e.kind === SimEventKind.hitConfirmed);
    it(`covers 100% of hits in match ${String(m + 1)}${reduced ? ' with reduced motion' : ''}`, () => {
      const { sink, log } = recorder();
      const fx = arcadeFx(sink, reduced);
      let covered = 0;
      for (const h of hits) {
        log.length = 0;
        fx.consume(events.filter((e) => e.tick === h.tick && e.sourceId === h.sourceId));
        const target = String(h.target);
        const sound = events.some((e) => e.tick === h.tick && e.sourceId === h.sourceId && e.kind === SimEventKind.damage
          && e.target === h.target && cueFor(e) !== undefined);
        const flash = log.some((l) => l.startsWith(`flash${target}:`));
        const spark = log.some((l) => l.startsWith(reduced ? `spark${target}` : `burst${target}x`));
        if (flash && spark && sound) covered++;
        // Delivered again (replay or a re-render): nothing fires twice.
        log.length = 0;
        fx.consume([h]);
        expect(log).toEqual([]);
      }
      expect(covered).toBe(hits.length);
    });
  }
});
