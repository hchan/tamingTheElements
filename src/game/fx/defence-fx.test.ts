import { describe, expect, it } from 'vitest';
import {
  ARCADE_E, ArcadeE, CHARGE_TICKS, Cmd, ChargeEnd, DASH_TICKS, DEFAULT_SIM_FLAGS, ROUND_INTRO_TICKS, SIM_VERSION, SimEventKind, SnagEvent, characterId, createMatch,
  createRenderView, step, type SimEvent,
} from '@core/index';
import { announcementsFor } from '../a11y/announcer';
import { PlayOnce } from '../net/play-once';
import {
  AFTERIMAGE_ALPHA, AFTERIMAGE_FADE, BREAK_COLOR, BREAK_WORD, CHARGE_WORD, CHIP_SPARKS, DODGE_COLOR, DODGE_WORD, DefenceFx, FREED_WORD, GUARD_COLOR,
  FLASH_TICKS, LINES, PARRY_COLOR, PARRY_SPARKS, PARRY_WORD, REFLECT_SPARKS, SHARD_TICKS, SHATTER_SHARDS, SPARK_TICKS, ghostAlpha, guardFill, popAlpha,
  FREEZE_WORD, ICE_COLOR, popRise, progress, ringRadius, ROOTED_WORD, ROLL_COLOR, ROPE_COLOR, SUPER_JUMP_COLOR, type DefenceSink,
} from './defence-fx';

const hex = (c: number): string => c.toString(16);
const ev = (kind: number, tick: number, seq: number, sourceId: number, payload: Record<string, number> = {}): SimEvent =>
  ({ tick, sourceId, kind: kind as SimEvent['kind'], seq, ...payload });

/** Fake sink: one log line per call, so tests read like the effect sequence. */
function recorder(): { sink: DefenceSink; log: string[] } {
  const log: string[] = [];
  return {
    log,
    sink: {
      ghosts: (id, from, until) => log.push(`ghosts${String(id)}@${String(from)}<${String(until)}`),
      sparks: (id, n, c, ticks, reduced) => log.push(`sparks${String(id)}x${String(n)}:${hex(c)}/${String(ticks)}${reduced ? 'r' : ''}`),
      ring: (id, c, reduced) => log.push(`ring${String(id)}:${hex(c)}${reduced ? 'r' : ''}`),
      flash: (id) => log.push(`flash${String(id)}`),
      pop: (id, word, c, reduced) => log.push(`pop${String(id)}:${word}:${hex(c)}${reduced ? 'r' : ''}`),
      say: (line) => log.push(`say:${line.text}`),
    },
  };
}

/** Fighter 0 is the player's (team 0), fighter 1 the enemy's. */
const fx = (sink: DefenceSink, reduced = false): DefenceFx => new DefenceFx(sink, { reducedMotion: () => reduced, teamOf: (id) => id });

describe('DefenceFx: super jump launch ring', () => {
  const jumper = (sink: DefenceSink, reduced: boolean): DefenceFx =>
    new DefenceFx(sink, { reducedMotion: () => reduced, teamOf: (id) => id, superJump: (id) => id === 0 });
  it('rings the jumper on top of the afterimages; the foe gets none', () => {
    const { sink, log } = recorder();
    jumper(sink, false).consume([ev(SimEventKind.dashed, 100, 0, 0), ev(SimEventKind.dashed, 101, 0, 1)]);
    expect(log).toEqual([`ghosts0@100<${String(100 + DASH_TICKS)}`, `ring0:${hex(SUPER_JUMP_COLOR)}`, `ghosts1@101<${String(101 + DASH_TICKS)}`]);
  });
  it('under reduced motion the ring stays, as a static one, with no afterimages', () => {
    const { sink, log } = recorder();
    jumper(sink, true).consume([ev(SimEventKind.dashed, 100, 0, 0)]);
    expect(log).toEqual([`ring0:${hex(SUPER_JUMP_COLOR)}r`]);
  });
});

describe('DefenceFx: roll launch ring', () => {
  const roller = (sink: DefenceSink, reduced: boolean): DefenceFx =>
    new DefenceFx(sink, { reducedMotion: () => reduced, teamOf: (id) => id, roll: (id) => id === 0 });
  it('a roll dash draws one ring in ROLL_COLOR; a plain dash draws none', () => {
    const { sink, log } = recorder();
    roller(sink, false).consume([ev(SimEventKind.dashed, 100, 0, 0), ev(SimEventKind.dashed, 101, 0, 1)]);
    expect(log).toEqual([`ghosts0@100<${String(100 + DASH_TICKS)}`, `ring0:${hex(ROLL_COLOR)}`, `ghosts1@101<${String(101 + DASH_TICKS)}`]);
  });
  it('under reduced motion the roll ring is static', () => {
    const { sink, log } = recorder();
    roller(sink, true).consume([ev(SimEventKind.dashed, 100, 0, 0)]);
    expect(log).toEqual([`ring0:${hex(ROLL_COLOR)}r`]);
  });
  it('ROLL_COLOR differs from the super jump and dodge colours', () => {
    expect(ROLL_COLOR).not.toBe(SUPER_JUMP_COLOR);
    expect(ROLL_COLOR).not.toBe(DODGE_COLOR);
  });
});

describe('DefenceFx: one effect set per defence event (FUN-DESIGN 2.7, 2.8, section 3)', () => {
  it('a dash leaves afterimages for its 12 ticks; a perfect dodge rings and pops DODGE', () => {
    const { sink, log } = recorder();
    fx(sink).consume([ev(SimEventKind.dashed, 100, 0, 0, { dir: 0 }), ev(SimEventKind.perfectDodge, 104, 0, 0, { projectile: 9 })]);
    expect(log).toEqual([`ghosts0@100<${String(100 + DASH_TICKS)}`, `ring0:${hex(DODGE_COLOR)}`, `pop0:${DODGE_WORD}:${hex(DODGE_COLOR)}`]);
  });
  it('a charge leaves speed-line afterimages for its 12 ticks, calls CHARGE! and speaks; its end adds nothing (the arrival hit sparks itself)', () => {
    const { sink, log } = recorder();
    const f = fx(sink);
    f.consume([ev(SimEventKind.chargeStarted, 50, 0, 1, { dir: 4 }), ev(SimEventKind.chargeEnded, 55, 0, 1, { reason: ChargeEnd.arrived })]);
    expect(log).toEqual([`ghosts1@50<${String(50 + CHARGE_TICKS)}`, `pop1:${CHARGE_WORD}:${hex(BREAK_COLOR)}`, `say:The enemy charged.`]);
  });
  it('a charge in reduced motion drops the afterimages; the word and line stay', () => {
    const { sink, log } = recorder();
    fx(sink, true).consume([ev(SimEventKind.chargeStarted, 5, 0, 0, { dir: 0 })]);
    expect(log).toEqual([`pop0:${CHARGE_WORD}:${hex(BREAK_COLOR)}r`, `say:You charged.`]);
  });
  it('a guarded hit throws chip sparks off the target in the guard colour', () => {
    const { sink, log } = recorder();
    fx(sink).consume([ev(SimEventKind.guarded, 10, 3, 9, { target: 1, attacker: 0, chip: 10 })]);
    expect(log).toEqual([`sparks1x${String(CHIP_SPARKS)}:${hex(GUARD_COLOR)}/${String(SPARK_TICKS)}`]);
  });
  it('a parry flashes, pings, pops PARRY, sparks the reflected projectile and speaks for the player or the enemy', () => {
    const { sink, log } = recorder();
    const f = fx(sink);
    f.consume([ev(SimEventKind.parried, 10, 0, 9, { target: 0, attacker: 1, reflected: 1 })]);
    expect(log).toEqual([
      'flash0', `ring0:${hex(PARRY_COLOR)}`, `sparks0x${String(PARRY_SPARKS)}:${hex(PARRY_COLOR)}/${String(SPARK_TICKS)}`, `pop0:${PARRY_WORD}:${hex(PARRY_COLOR)}`,
      `sparks9x${String(REFLECT_SPARKS)}:${hex(PARRY_COLOR)}/${String(SPARK_TICKS)}`, `say:${LINES.parryMine.text}`,
    ]);
    log.length = 0;
    f.consume([ev(SimEventKind.parried, 11, 0, 0, { target: 1, attacker: 0, reflected: 0 })]);
    expect(log).toEqual(['flash1', `ring1:${hex(PARRY_COLOR)}`, `sparks1x${String(PARRY_SPARKS)}:${hex(PARRY_COLOR)}/${String(SPARK_TICKS)}`, `pop1:${PARRY_WORD}:${hex(PARRY_COLOR)}`, `say:${LINES.parryFoe.text}`]);
  });
  it('a parry bursts bigger than a guard chip and holds its flash longer (QA r120 N7)', () => {
    expect(PARRY_SPARKS).toBeGreaterThan(REFLECT_SPARKS);
    expect(FLASH_TICKS).toBeGreaterThanOrEqual(10);
  });
  it('a guard break shatters the shield, rings, pops GUARD BREAK and speaks', () => {
    const { sink, log } = recorder();
    const f = fx(sink);
    f.consume([ev(SimEventKind.guardBroken, 10, 1, 9, { target: 0 }), ev(SimEventKind.guardBroken, 30, 1, 9, { target: 1 })]);
    const shatter = (id: number): string[] => [
      `sparks${String(id)}x${String(SHATTER_SHARDS)}:${hex(GUARD_COLOR)}/${String(SHARD_TICKS)}`, `ring${String(id)}:${hex(BREAK_COLOR)}`,
      `pop${String(id)}:${BREAK_WORD}:${hex(BREAK_COLOR)}`,
    ];
    expect(log).toEqual([...shatter(0), `say:${LINES.breakMine.text}`, ...shatter(1), `say:${LINES.breakFoe.text}`]);
    // Polite lines (through the throttle): a break or a parry never interrupts the match-end line.
    expect(Object.values(LINES).map((l) => l.important)).toEqual([false, false, false, false]);
  });
  it('reduced motion drops motion only: no afterimages, one static spark, static rings and pops; flash and lines stay', () => {
    const { sink, log } = recorder();
    fx(sink, true).consume([
      ev(SimEventKind.dashed, 1, 0, 0), ev(SimEventKind.perfectDodge, 2, 0, 0), ev(SimEventKind.guarded, 3, 0, 9, { target: 0 }),
      ev(SimEventKind.parried, 4, 0, 9, { target: 0, reflected: 1 }), ev(SimEventKind.guardBroken, 5, 0, 9, { target: 0 }),
    ]);
    expect(log).toEqual([
      `ring0:${hex(DODGE_COLOR)}r`, `pop0:${DODGE_WORD}:${hex(DODGE_COLOR)}r`,
      `sparks0x1:${hex(GUARD_COLOR)}/${String(SPARK_TICKS)}r`,
      'flash0', `ring0:${hex(PARRY_COLOR)}r`, `sparks0x1:${hex(PARRY_COLOR)}/${String(SPARK_TICKS)}r`, `pop0:${PARRY_WORD}:${hex(PARRY_COLOR)}r`, `sparks9x1:${hex(PARRY_COLOR)}/${String(SPARK_TICKS)}r`,
      `say:${LINES.parryMine.text}`,
      `sparks0x1:${hex(GUARD_COLOR)}/${String(SHARD_TICKS)}r`, `ring0:${hex(BREAK_COLOR)}r`, `pop0:${BREAK_WORD}:${hex(BREAK_COLOR)}r`,
      `say:${LINES.breakMine.text}`,
    ]);
  });
  it('fires once per event: a re-delivered batch is skipped; other kinds are ignored', () => {
    const { sink, log } = recorder();
    const f = fx(sink);
    const batch = [ev(SimEventKind.guarded, 5, 1, 9, { target: 1 }), ev(SimEventKind.guarded, 5, 2, 9, { target: 1 })];
    f.consume(batch);
    f.consume(batch);
    f.consume([ev(SimEventKind.hitConfirmed, 6, 0, 9), ev(SimEventKind.recovered, 6, 1, 9)]);
    expect(log).toHaveLength(2);
    f.consume([ev(SimEventKind.guarded, 5, 3, 9, { target: 1 }), ev(SimEventKind.guarded, 6, 0, 9, { target: 1 })]);
    expect(log).toHaveLength(4);
  });
  it('Snag: rooted rings, pops ROOTED and speaks; guarded chips; freed sparks and pops FREE; an expiry shows nothing', () => {
    const { sink, log } = recorder();
    fx(sink).consume([
      ev(SimEventKind.snag, 100, 0, 1, { id: 0, reason: SnagEvent.rooted }), ev(SimEventKind.snag, 101, 0, 0, { id: 1, reason: SnagEvent.guarded }),
      ev(SimEventKind.snag, 102, 0, 1, { id: 0, reason: SnagEvent.freed }), ev(SimEventKind.snag, 103, 0, 0, { id: 0, reason: SnagEvent.expired }),
    ]);
    expect(log).toEqual([
      `ring0:${hex(ROPE_COLOR)}`, `pop0:${ROOTED_WORD}:${hex(ROPE_COLOR)}`, 'say:You are rooted.',
      `sparks1x${String(CHIP_SPARKS)}:${hex(GUARD_COLOR)}/${String(SPARK_TICKS)}`,
      `sparks0x${String(CHIP_SPARKS)}:${hex(BREAK_COLOR)}/${String(SPARK_TICKS)}`, `pop0:${FREED_WORD}:${hex(BREAK_COLOR)}`,
    ]);
  });
});

describe('defence timing and geometry', () => {
  it('progress clamps to 0..1', () => {
    expect(progress(5, 10, 4)).toBe(0);
    expect(progress(12, 10, 4)).toBe(0.5);
    expect(progress(20, 10, 4)).toBe(1);
  });
  it('the ping grows from half to 1.4x the fighter size; reduced motion holds a static ring', () => {
    expect(ringRadius(0, 40, false)).toBe(20);
    expect(ringRadius(1, 40, false)).toBeCloseTo(56);
    expect(ringRadius(0, 40, true)).toBe(40);
    expect(ringRadius(0.7, 40, true)).toBe(40);
  });
  it('pops rise 24 px and fade over their last third; reduced motion does not rise', () => {
    expect(popRise(0, false)).toBe(0);
    expect(popRise(1, false)).toBe(24);
    expect(popRise(1, true)).toBe(0);
    expect(popAlpha(0.5)).toBe(1);
    expect(popAlpha(1)).toBe(0);
  });
  it('afterimages keep 0.5 / 0.3 / 0.15 during the dash and fade out after it', () => {
    expect(AFTERIMAGE_ALPHA).toEqual([0.5, 0.3, 0.15]);
    expect([0, 1, 2].map((k) => ghostAlpha(k, 105, 112))).toEqual([0.5, 0.3, 0.15]);
    expect(ghostAlpha(0, 112 + AFTERIMAGE_FADE / 2, 112)).toBeCloseTo(0.25);
    expect(ghostAlpha(0, 112 + AFTERIMAGE_FADE, 112)).toBe(0);
    expect(ghostAlpha(3, 100, 112)).toBe(0);
  });
  it('the guard bar fill is proportional and clamped', () => {
    expect(guardFill(1000, 1000, 64)).toBe(64);
    expect(guardFill(500, 1000, 64)).toBe(32);
    expect(guardFill(-5, 1000, 64)).toBe(0);
    expect(guardFill(2000, 1000, 64)).toBe(64);
  });
});

describe('feedback coverage: every defence event of a real Arcade duel gets an effect', () => {
  const INTRO = 91;
  /** Pax (team 0) against Sindarosa (team 1), who fires Fire Blast whenever it can; team 0 plays `p0(t)` from the fight. */
  function duel(p0: (t: number) => number, ticks: number): SimEvent[] {
    const world = createMatch({
      simVersion: SIM_VERSION, seed: 3, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('pax'), xp: 1 }], p2: [{ character: characterId('sindarosa'), xp: 1 }],
    });
    const out: SimEvent[] = [];
    for (let t = 0; t < INTRO + ticks; t++) out.push(...step(world, t < INTRO ? [0, 0] : [p0(t - INTRO), Cmd.primary]));
    return out;
  }
  const scenarios = {
    'guard held until it breaks': duel(() => Cmd.guard, 3000),
    'guard pressed as each shot arrives': duel((t) => (t % 31 === 0 ? Cmd.guard : 0), 300),
    // 600 ticks: a heavy hit stuns 44 since WP-arcade-numbers, so early dashes are lost to stun; a later one dodges. SIM_VERSION 71:
    // the growing Fire Blast box moves the dodge window, and the faded damage makes the guard break slower (3000 ticks).
    'dash into each shot': duel((t) => (t % 31 === 0 ? Cmd.dash | Cmd.right : 0), 600),
  };
  const all = Object.values(scenarios).flat();
  const kinds = [SimEventKind.guarded, SimEventKind.parried, SimEventKind.guardBroken, SimEventKind.dashed, SimEventKind.perfectDodge];

  it('the duels produce every defence event', () => {
    for (const k of kinds) expect(all.some((e) => e.kind === k), String(k)).toBe(true);
  });
  for (const reduced of [false, true]) {
    for (const [name, events] of Object.entries(scenarios)) {
      it(`${name}: 100% of defence events give a visual effect${reduced ? ' with reduced motion (but the dash)' : ''}`, () => {
        let calls = 0;
        const count = (): void => { calls++; };
        const f = new DefenceFx(
          { ghosts: count, sparks: count, ring: count, flash: count, pop: count, say: () => undefined },
          { reducedMotion: () => reduced, teamOf: () => 0 },
        );
        const byTick = new Map<number, SimEvent[]>();
        for (const e of events) byTick.set(e.tick, [...(byTick.get(e.tick) ?? []), e]);
        for (const batch of byTick.values()) {
          for (const e of batch) {
            if (!kinds.includes(e.kind as (typeof kinds)[number])) continue;
            const before = calls;
            f.consume([e]);
            // Reduced motion: the dash's own movement is its cue (afterimages are motion only).
            const want = reduced && e.kind === SimEventKind.dashed ? 0 : 1;
            expect(calls - before, `kind ${String(e.kind)} at ${String(e.tick)}`).toBeGreaterThanOrEqual(want);
          }
        }
      });
    }
  }
});

describe('DefenceFx: a Freeze is announced once', () => {
  /** The events of a real Freeze cast: the water hero (entity 0) roots its foe (entity 1). */
  function freezeEvents(): readonly SimEvent[] {
    const world = createMatch({
      simVersion: SIM_VERSION, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: true }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('curomo'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
    });
    for (let i = 0; i < ROUND_INTRO_TICKS + 600; i++) step(world, [0, 0]); // the magic pool refills to a Freeze
    world.state.x[0] = 300; world.state.y[0] = 300; world.state.x[1] = 500; world.state.y[1] = 300;
    return step(world, [Cmd.elemental, 0]);
  }
  const run = (events: readonly SimEvent[], magic: boolean): string[] => {
    const { sink, log } = recorder();
    new DefenceFx(sink, { reducedMotion: () => false, teamOf: (id) => id, magic: () => magic }).consume(events);
    return log;
  };
  const rope = [`ring1:${hex(ROPE_COLOR)}`, `pop1:${ROOTED_WORD}:${hex(ROPE_COLOR)}`];

  it('gives an icy ring and word but says no "rooted" of its own; the announcer line is the only one', () => {
    const events = freezeEvents();
    expect(run(events, true)).toEqual([`ring1:${hex(ICE_COLOR)}`, `pop1:${FREEZE_WORD}:${hex(ICE_COLOR)}`]);
    const spoken = announcementsFor(events, (id) => id, () => undefined, () => undefined, true).map((a) => a.text);
    expect(spoken.filter((t) => /rooted/.test(t))).toEqual(['Your Freeze: foe rooted.']);
  });

  it('keeps the line for a rope root with magic on, and for every root with magic off', () => {
    expect(run([ev(SimEventKind.snag, 100, 0, 0, { id: 1, reason: SnagEvent.rooted })], true)).toEqual([...rope, 'say:Enemy rooted.']);
    expect(run(freezeEvents(), false)).toEqual([...rope, 'say:Enemy rooted.']);
  });
});

describe('DefenceFx: a wasted Snag on a real match', () => {
  /** Treenoc (entity 0) throws its Snag at Pax (entity 1), who guards, or has just taken too much stun to be roped. */
  function throwAt(how: 'guard' | 'stunned'): string[] {
    const world = createMatch({
      simVersion: SIM_VERSION, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('treenoc'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
    });
    const s = world.state;
    for (let i = 0; i < ROUND_INTRO_TICKS + 1; i++) step(world, [0, 0]);
    s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0; s.x[1] = 450; s.y[1] = 300; s.dir[1] = 4;
    const view = createRenderView(world);
    const { sink, log } = recorder();
    const f = new DefenceFx(sink, { reducedMotion: () => false, teamOf: (id) => id, guarding: (id) => view.arcade()?.guarding(id) === true });
    const foe = how === 'guard' ? Cmd.guard : 0;
    // The guard goes up well before the throw, so no parry window is open when the rope lands.
    for (let t = 0; t < 15; t++) f.consume(step(world, [0, foe]));
    if (how === 'stunned') {
      s.arcade[ARCADE_E + ArcadeE.stunUntil] = 1_000_000; // far past the throw
      s.arcade[ARCADE_E + ArcadeE.comboStunTotal] = 1000;
    }
    for (let t = 0; t < 30; t++) f.consume(step(world, [t === 0 ? Cmd.primary : 0, foe]));
    return log.filter((l) => l.startsWith('sparks1'));
  }

  it('chips in the guard colour off a held guard, in the rope colour off a stunned foe with no guard', () => {
    const sparks = (c: number): string[] => [`sparks1x${String(CHIP_SPARKS)}:${hex(c)}/${String(SPARK_TICKS)}`];
    // Held guard: the wasted rope and the chip of its hit each spark.
    expect(throwAt('guard')).toEqual([...sparks(GUARD_COLOR), ...sparks(GUARD_COLOR)]);
    expect(throwAt('stunned')).toEqual(sparks(ROPE_COLOR));
  });
});

describe('a Snag a rollback changed on the same tick, past PlayOnce', () => {
  const snag = (reason: number): SimEvent => ev(SimEventKind.snag, 100, 0, 1, { id: 0, reason });
  const online = (predicted: number, confirmed: number): string[] => {
    const { sink, log } = recorder();
    const effects = fx(sink);
    const once = new PlayOnce();
    effects.consume(once.fresh([snag(predicted)]));
    log.length = 0;
    effects.consume(once.fresh([snag(confirmed)]));
    effects.consume([snag(confirmed)]);
    return log;
  };

  it('says the root after all when the predicted rope was guarded', () => {
    expect(online(SnagEvent.guarded, SnagEvent.rooted).filter((l) => l.startsWith('say:'))).toEqual(['say:You are rooted.']);
  });

  it('shows the guard sparks after all when the predicted rope rooted', () => {
    expect(online(SnagEvent.rooted, SnagEvent.guarded).filter((l) => l.startsWith('sparks'))).toHaveLength(1);
  });
});
