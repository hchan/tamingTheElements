import { describe, expect, it, vi } from 'vitest';
import { SimEventKind, TUSK_OWNER as CORE_TUSK_OWNER, TrapKind, TrapReason, type SimEvent } from '@core/index';
import {
  CUES, KIND_CUES, KO, SUPER_STARTED, MAX_VOICES, MIN_GAP_MS, NOISE, PITCH_VARY, SILENT, STINGERS, THUMP_GAIN, Voices, WEATHER_CUES,
  BEAT_FAST_MS, BEAT_SLOW_MS, ELEMENTAL_CUES, LOW_LIFE, comboPitch, CROSS_HEAL_GAIN, heartbeatGap, pickCues, TUSK_OWNER, DIVERT_GAIN, DIVERT_PITCH, ROLL_GAIN, ROLL_PITCH, SUPER_JUMP_GAIN, SUPER_JUMP_PITCH, type CueName,
} from './arcade-cues';
import { ev } from './arcade-audio-testkit';

/** The cues `e` plays, as [name, pitch, gain]. */
function cues(e: SimEvent): [CueName, number, number][] {
  const out: [CueName, number, number][] = [];
  pickCues(e, (name, pitch, gain) => out.push([name, pitch, gain]));
  return out;
}

const names = Object.keys(SimEventKind) as (keyof typeof SimEventKind)[];
const arcadeKinds = names.filter((n) => SimEventKind[n] >= 40);

describe('super jump cue', () => {
  const dashed = ev(SimEventKind.dashed, { dir: 2 });
  const played = (jumping: (id: number) => boolean): [CueName, number, number][] => {
    const out: [CueName, number, number][] = [];
    pickCues(dashed, (n, p, g) => out.push([n, p, g]), () => false, jumping);
    return out;
  };
  it('plays the dash whoosh lower and louder for a super jump, the plain one otherwise', () => {
    expect(played(() => true)).toEqual([['dash', SUPER_JUMP_PITCH, SUPER_JUMP_GAIN]]);
    expect(played(() => false)).toEqual([['dash', 1, 1]]);
    expect(cues(dashed)).toEqual([['dash', 1, 1]]);
    expect(SUPER_JUMP_PITCH).toBeLessThan(1);
  });
  it('asks about the dasher (the event source)', () => {
    const asked: number[] = [];
    pickCues({ ...dashed, sourceId: 5 }, () => undefined, () => false, (id) => { asked.push(id); return false; });
    expect(asked).toEqual([5]);
  });
});

describe('roll cue', () => {
  const dashed = ev(SimEventKind.dashed, { dir: 2 });
  const played = (jumping: (id: number) => boolean, rolling: (id: number) => boolean): [CueName, number, number][] => {
    const out: [CueName, number, number][] = [];
    pickCues(dashed, (n, p, g) => out.push([n, p, g]), () => false, jumping, rolling);
    return out;
  };
  it('plays the dash whoosh at its own pitch and gain for a roll, apart from a super jump and a plain dash', () => {
    expect(played(() => false, () => true)).toEqual([['dash', ROLL_PITCH, ROLL_GAIN]]);
    expect(played(() => false, () => false)).toEqual([['dash', 1, 1]]);
    expect(played(() => true, () => true)).toEqual([['dash', SUPER_JUMP_PITCH, SUPER_JUMP_GAIN]]);
    expect(new Set([ROLL_PITCH, SUPER_JUMP_PITCH, 1]).size).toBe(3);
    expect(ROLL_PITCH).toBeLessThan(1);
    expect(ROLL_PITCH).toBeGreaterThan(SUPER_JUMP_PITCH);
  });
  it('asks about the dasher (the event source)', () => {
    const asked: number[] = [];
    pickCues({ ...dashed, sourceId: 7 }, () => undefined, () => false, () => false, (id) => { asked.push(id); return false; });
    expect(asked).toEqual([7]);
  });
});

describe('diverted shot cue', () => {
  it('plays one quieter, higher dash whoosh and leaves a plain dash alone', () => {
    expect(cues(ev(SimEventKind.projectileDiverted, { x: 1, y: 2 }))).toEqual([['dash', DIVERT_PITCH, DIVERT_GAIN]]);
    expect(DIVERT_PITCH).toBeGreaterThan(1);
    expect(DIVERT_GAIN).toBeLessThan(1);
    expect(cues(ev(SimEventKind.dashed, { dir: 2 }))).toEqual([['dash', 1, 1]]);
  });
});

describe('gem cues', () => {
  it('plays a pickup per element and a fizzle on power -1, none for an unknown element', () => {
    const gem = (element: number, power: number): CueName[] => cues(ev(SimEventKind.gemTaken, { element, power })).map(([n]) => n);
    expect(gem(1, 0)).toEqual(['gemPickFire']);
    expect(gem(2, 2)).toEqual(['gemPickWater']);
    expect(gem(3, 1)).toEqual(['gemPickEarth']);
    expect(gem(4, 0)).toEqual(['gemPickAir']);
    expect(gem(1, -1)).toEqual(['gemFizzFire']);
    expect(gem(4, -1)).toEqual(['gemFizzAir']);
    expect(gem(0, 0)).toEqual([]);
    expect(gem(5, 0)).toEqual([]);
  });
});

describe('cross-heal chime', () => {
  const pulse = (f: Record<string, number>): CueName[] => cues(ev(SimEventKind.otPulse, f)).map(([n]) => n);
  it('plays heal softly for a heal from another hero', () => {
    expect(cues(ev(SimEventKind.otPulse, { id: 1, source: 0, heal: 1 }))).toEqual([['heal', 1, CROSS_HEAL_GAIN]]);
  });
  it('is silent for self-mending and for a DoT pulse', () => {
    expect(pulse({ id: 1, source: 1, heal: 1 })).toEqual([]);
    expect(pulse({ id: 1, source: 0, heal: 0 })).toEqual([]);
  });
});

describe('Assist call cue', () => {
  it('assistCalled plays the swoosh and is no longer silent on purpose', () => {
    expect(cues(ev(SimEventKind.assistCalled, { team: 0, assistant: 2, variant: 1 }))).toEqual([['dash', 1, 1]]);
    expect(SILENT.assistCalled).toBeUndefined();
    expect(SILENT.assistCast).toBeDefined();
    expect(SILENT.assistEnded).toBeDefined();
  });
});

describe('Run cue', () => {
  it('a run starting plays the dash whoosh, and its end stays silent', () => {
    expect(cues(ev(SimEventKind.runStarted, { away: 0, until: 200 }))).toEqual([['dash', 1, 1]]);
    expect(cues(ev(SimEventKind.runStarted, { away: 0, until: 200, broke: 1, heard: 1 }))).toEqual([]);
    expect(cues(ev(SimEventKind.runEnded))).toEqual([]);
  });
});

describe('Arcade cue coverage', () => {
  it('gives every Arcade event kind a cue unless it is silent on purpose', () => {
    expect(arcadeKinds.length).toBeGreaterThan(15);
    for (const n of arcadeKinds) {
      const played = cues(ev(SimEventKind[n], { strength: 1, weather: 1, element: 1, power: 0 })).length > 0;
      expect({ kind: n, played }).toEqual({ kind: n, played: SILENT[n] === undefined });
    }
  });

  it('keys the fixed cues by real event kinds, as the names say', () => {
    const byName: Partial<Record<keyof typeof SimEventKind, CueName>> = {
      guarded: 'guard', parried: 'parry', guardBroken: 'crack', dashed: 'dash', perfectDodge: 'dodge', clash: 'clang',
      superStarted: 'super', chargeStarted: 'dash', assistCalled: 'dash', runStarted: 'dash', roundStarted: 'round', fight: 'fight', ko: 'ko', roundEnded: 'roundEnd',
      trapPlaced: 'trapSet', trapArmed: 'trapArm', trapTriggered: 'trapPop', elementalCast: 'elemental',
      hazardWarn: 'hazardWarn', hazardStrike: 'hazardStrike', ccStarted: 'ccDaze', ccResisted: 'ccResist', apocalypse: 'eclipse',
      luminancePhase: 'chimeRipple',
    };
    const expected = Object.fromEntries(Object.entries(byName).map(([n, c]) => [String(SimEventKind[n as keyof typeof SimEventKind]), c]));
    expect(KIND_CUES).toEqual(expected);
    expect(KO).toBe(SimEventKind.ko);
    expect(SUPER_STARTED).toBe(SimEventKind.superStarted);
  });

  it('plays nothing for Classic-only events', () => {
    const classic = names.filter((k) => SimEventKind[k] < 40 && k !== 'matchEnded');
    expect(classic.length).toBeGreaterThan(0);
    for (const n of classic) expect(cues(ev(SimEventKind[n]))).toEqual([]);
  });

  it('keeps every layer short, audible and well formed', () => {
    for (const [name, layers] of Object.entries(CUES)) {
      expect(layers.length, name).toBeGreaterThan(0);
      for (const [wave, f0, f1, ms, gain, delay = 0] of layers) {
        expect(wave >= 0 && wave <= NOISE, name).toBe(true);
        expect(f0 > 20 && f1 > 20 && f0 < 8000 && f1 < 8000, name).toBe(true);
        expect(gain > 0 && gain <= 1, name).toBe(true);
        expect(ms > 0 && delay + ms <= 700, name).toBe(true);
      }
    }
    for (const s of STINGERS) expect(CUES[s].length, s).toBeLessThanOrEqual(4);
  });
});

describe('crowd-control cues', () => {
  it('plays one cue per CC kind, a shatter on ice breaking, and nothing for other ends', () => {
    expect([1, 2, 3, 4].map((cc) => cues(ev(SimEventKind.ccStarted, { cc }))[0]?.[0])).toEqual(['ccDaze', 'ccIce', 'ccDown', 'ccSilence']);
    expect(cues(ev(SimEventKind.ccEnded, { cc: 2, reason: 2 })).map((c) => c[0])).toEqual(['ccShatter']);
    expect(cues(ev(SimEventKind.ccEnded, { cc: 2, reason: 0 }))).toEqual([]);
    expect(cues(ev(SimEventKind.ccResisted, { cc: 1, reason: 0 })).map((c) => c[0])).toEqual(['ccResist']);
  });
});

describe('sudden-death sting', () => {
  it('plays instead of the round cue when the round starting is the sudden-death one, as a stinger', () => {
    const start = ev(SimEventKind.roundStarted, { round: 3 });
    const names = (sudden: boolean): CueName[] => {
      const out: CueName[] = [];
      pickCues(start, (n) => out.push(n), () => sudden);
      return out;
    };
    expect(names(true)).toEqual(['sudden']);
    expect(names(false)).toEqual(['round']);
    expect(cues(start).map((c) => c[0])).toEqual(['round']);
    expect(STINGERS.has('sudden')).toBe(true);
  });
});

describe('trap trigger cue', () => {
  const trig = (trap: number, reason: number): CueName[] => cues(ev(SimEventKind.trapTriggered, { trap, reason })).map((c) => c[0]);

  it('pops for an overlap or a timed-out bomb, hisses for a doused trap and keeps a dried-up Puddle silent', () => {
    expect(trig(TrapKind.fireBomb, TrapReason.overlap)).toEqual(['trapPop']);
    expect(trig(TrapKind.spike, TrapReason.timeout)).toEqual(['trapPop']);
    expect(trig(TrapKind.gust, TrapReason.timeout)).toEqual(['trapPop']);
    expect(trig(TrapKind.puddle, TrapReason.timeout)).toEqual([]);
    expect(trig(TrapKind.puddle, TrapReason.doused)).toEqual(['trapDouse']);
    expect(trig(TrapKind.gust, TrapReason.doused)).toEqual(['trapDouse']);
  });
});

describe('Brine Leech cue', () => {
  const play = (e: SimEvent, leech: boolean): CueName[] => {
    const out: CueName[] = [];
    pickCues(e, (n) => out.push(n), () => false, () => false, () => false, leech);
    return out;
  };
  const placed = ev(SimEventKind.trapPlaced, { trap: TrapKind.puddle });
  const latched = ev(SimEventKind.trapTriggered, { trap: TrapKind.puddle, reason: TrapReason.overlap });

  it('flag on swaps the Puddle plant and latch cues for the leech cue', () => {
    expect(play(placed, true)).toEqual(['brineLeech']);
    expect(play(latched, true)).toEqual(['brineLeech']);
  });

  it('flag off keeps the Puddle cues, and other kinds and reasons are untouched', () => {
    expect(play(placed, false)).toEqual(['trapSet']);
    expect(play(latched, false)).toEqual(['trapPop']);
    expect(play(ev(SimEventKind.trapPlaced, { trap: TrapKind.fireBomb }), true)).toEqual(['trapSet']);
    expect(play(ev(SimEventKind.trapTriggered, { trap: TrapKind.puddle, reason: TrapReason.doused }), true)).toEqual(['trapDouse']);
    expect(play(ev(SimEventKind.trapTriggered, { trap: TrapKind.puddle, reason: TrapReason.timeout }), true)).toEqual([]);
  });

  it('is short, grim and within the voice limit', () => {
    const layers = CUES.brineLeech;
    expect(layers.length).toBeLessThanOrEqual(3);
    expect(Math.max(...layers.map((l) => (l[5] ?? 0) + l[3]))).toBeLessThanOrEqual(300);
    expect(Math.max(...layers.map((l) => l[4]))).toBeLessThanOrEqual(0.4);
    expect(layers[0][0]).toBe(NOISE);
  });
});

describe('Grave Tusks cue', () => {
  const play = (e: SimEvent, tusks: boolean, hero: string | null = 'pax'): CueName[] => {
    const out: CueName[] = [];
    pickCues(e, (n) => out.push(n), () => false, () => false, () => false, false, () => hero ?? undefined, tusks);
    return out;
  };
  const placed = ev(SimEventKind.trapPlaced, { trap: TrapKind.spike });
  const hit = ev(SimEventKind.trapTriggered, { trap: TrapKind.spike, reason: TrapReason.overlap });

  it('flag on and Pax planting the Spike plays graveTusks on plant and trigger', () => {
    expect(play(placed, true)).toEqual(['graveTusks']);
    expect(play(hit, true)).toEqual(['graveTusks']);
  });

  it('another owner, flag off or another trap keeps the old cues', () => {
    expect(play(placed, true, 'fiara')).toEqual(['trapSet']);
    expect(play(placed, true, null)).toEqual(['trapSet']);
    expect(play(placed, false)).toEqual(['trapSet']);
    expect(play(hit, false)).toEqual(['trapPop']);
    expect(play(ev(SimEventKind.trapPlaced, { trap: TrapKind.puddle }), true)).toEqual(['trapSet']);
  });

  it('the owner id is the core one, and the cue is short', () => {
    expect(TUSK_OWNER).toBe(CORE_TUSK_OWNER);
    expect(Math.max(...CUES.graveTusks.map((l) => (l[5] ?? 0) + l[3]))).toBeLessThanOrEqual(700);
  });
});

describe('Rime Urchin and Ash Maw cue hook-up', () => {
  const play = (e: SimEvent, flags: { urchin?: boolean; maw?: boolean; tusks?: boolean }, hero: string | null): CueName[] => {
    const out: CueName[] = [];
    pickCues(e, (n) => out.push(n), () => false, () => false, () => false, false, () => hero ?? undefined, flags.tusks ?? false, flags.urchin ?? false, flags.maw ?? false);
    return out;
  };
  const placed = ev(SimEventKind.trapPlaced, { trap: TrapKind.spike });
  const armed = ev(SimEventKind.trapArmed, { trap: TrapKind.spike });
  const hit = ev(SimEventKind.trapTriggered, { trap: TrapKind.spike, reason: TrapReason.overlap });

  it('urchin on and Morblass: arm and trigger get the urchin cues, plant keeps trapSet', () => {
    expect(play(armed, { urchin: true }, 'morblass')).toEqual(['urchinArm']);
    expect(play(hit, { urchin: true }, 'morblass')).toEqual(['urchinShatter']);
    expect(play(placed, { urchin: true }, 'morblass')).toEqual(['trapSet']);
  });

  it('maw on and Sindarosa: plant and overlap trigger get the maw cues, arm keeps trapArm', () => {
    expect(play(placed, { maw: true }, 'sindarosa')).toEqual(['mawPlant']);
    expect(play(hit, { maw: true }, 'sindarosa')).toEqual(['mawBite']);
    expect(play(armed, { maw: true }, 'sindarosa')).toEqual(['trapArm']);
    expect(play(ev(SimEventKind.trapTriggered, { trap: TrapKind.spike, reason: TrapReason.timeout }), { maw: true }, 'sindarosa')).toEqual(['trapPop']);
  });

  it('flag off, other owner or other trap keeps the old cues', () => {
    expect(play(hit, {}, 'morblass')).toEqual(['trapPop']);
    expect(play(armed, {}, 'morblass')).toEqual(['trapArm']);
    expect(play(placed, {}, 'sindarosa')).toEqual(['trapSet']);
    expect(play(hit, { urchin: true }, null)).toEqual(['trapPop']);
    const puddle = ev(SimEventKind.trapArmed, { trap: TrapKind.puddle });
    expect(play(puddle, { urchin: true, maw: true }, 'morblass')).toEqual(['trapArm']);
  });

  it('the three owners never cross', () => {
    const all = { tusks: true, urchin: true, maw: true };
    expect(play(placed, all, 'pax')).toEqual(['graveTusks']);
    expect(play(armed, all, 'pax')).toEqual(['trapArm']);
    expect(play(hit, all, 'morblass')).toEqual(['urchinShatter']);
    expect(play(placed, all, 'morblass')).toEqual(['trapSet']);
    expect(play(placed, all, 'sindarosa')).toEqual(['mawPlant']);
    expect(play(armed, all, 'sindarosa')).toEqual(['trapArm']);
    expect(play(hit, { tusks: true, maw: true }, 'morblass')).toEqual(['trapPop']);
    expect(play(placed, { tusks: true, urchin: true }, 'sindarosa')).toEqual(['trapSet']);
    expect(play(hit, { urchin: true, maw: true }, 'pax')).toEqual(['trapPop']);
  });
});

describe('hit thump', () => {
  it('scales the gain with strength and uses the impact for a super-strength hit', () => {
    const played = [0, 1, 2, 3].map((strength) => cues(ev(SimEventKind.hitConfirmed, { strength, combo: 1 }))[0]);
    expect(played.map((p) => p?.[0])).toEqual(['thump', 'thump', 'thump', 'impact']);
    expect(played.map((p) => p?.[2])).toEqual([...THUMP_GAIN]);
    expect([...THUMP_GAIN]).toEqual([...THUMP_GAIN].sort((a, b) => a - b));
  });

  it('varies the pitch by at most 5% from a fixed cycle (the same event, the same pitch)', () => {
    const pitches = Array.from({ length: 20 }, (_, i) => cues(ev(SimEventKind.hitConfirmed, { strength: 1 }, 100 + i))[0]?.[1] ?? 0);
    for (const p of pitches) expect(Math.abs(p - 1), String(p)).toBeLessThanOrEqual(0.05 + 1e-9);
    expect(new Set(pitches).size).toBe(PITCH_VARY.length);
    expect(cues(ev(SimEventKind.hitConfirmed, { strength: 1 }, 7, 2))).toEqual(cues(ev(SimEventKind.hitConfirmed, { strength: 1 }, 7, 2)));
  });

  it('ticks the combo up a semitone per hit from the second hit, capped at an octave', () => {
    expect(cues(ev(SimEventKind.hitConfirmed, { strength: 0, combo: 1 })).map((c) => c[0])).toEqual(['thump']);
    const ticks = [2, 3, 4, 8, 14, 30].map((combo) => cues(ev(SimEventKind.hitConfirmed, { strength: 0, combo })).find((c) => c[0] === 'combo')?.[1]);
    expect(ticks).toEqual([1, comboPitch(3), comboPitch(4), comboPitch(8), 2, 2]);
    expect(comboPitch(3)).toBeCloseTo(2 ** (1 / 12), 10);
  });
});

describe('stingers', () => {
  it('gives each weather its own stinger', () => {
    const played = [1, 2, 3, 4, 5].map((weather) => cues(ev(SimEventKind.weatherChanged, { weather, prev: 0, team: 0 }))[0]?.[0]);
    expect(played).toEqual([...WEATHER_CUES]);
    expect(new Set(played).size).toBe(5);
    expect(cues(ev(SimEventKind.weatherChanged, { weather: 0 }))).toEqual([]);
  });

  it('plays the match stinger lower after a loss or draw', () => {
    const [win, loss, draw] = [0, 1, -1].map((winner) => cues(ev(SimEventKind.matchEnded, { winner }))[0]);
    expect(win).toEqual(['match', 1, 1]);
    expect(loss?.[1]).toBeLessThan(1);
    expect(draw).toEqual(loss);
  });
});

describe('round result cues', () => {
  it('plays a win motif, a lose motif or the neutral chord by the round winner', () => {
    const played = [0, 1, -1].map((winner) => cues(ev(SimEventKind.roundEnded, { winner, won0: 1, won1: 0 })));
    expect(played).toEqual([[['youWin', 1, 1]], [['youLose', 1, 1]], [['roundEnd', 1, 1]]]);
  });

  it('makes the win rise and the loss fall, both stingers within the voice rules', () => {
    const firstLast = (n: CueName): [number, number] => {
      const l = CUES[n];
      return [l[0][1], l.reduce((a, x) => (x[0] === 4 || (x[5] ?? 0) < (a[5] ?? 0) ? a : x))[1]];
    };
    const [w0, w1] = firstLast('youWin');
    const [l0, l1] = firstLast('youLose');
    expect(w1).toBeGreaterThan(w0);
    expect(l1).toBeLessThan(l0);
    expect(STINGERS.has('youWin') && STINGERS.has('youLose')).toBe(true);
    expect(new Voices().admit('youWin', CUES.youWin.length, 0)).toBe(true);
  });
});

describe('Voices', () => {
  it('never lets ordinary cues take the pool past MAX_VOICES, and releases ended voices', () => {
    const v = new Voices();
    const kill = vi.fn();
    const order: CueName[] = ['thump', 'guard', 'parry', 'crack', 'dash', 'dodge', 'clang', 'sand', 'gale', 'eclipse'];
    let held = 0;
    for (const name of order) {
      if (!v.admit(name, CUES[name].length, 0)) continue;
      for (let i = 0; i < CUES[name].length; i++) v.add(kill, 500);
      held += CUES[name].length;
    }
    expect(held).toBeLessThanOrEqual(MAX_VOICES);
    expect(v.active(0)).toBe(held);
    expect(v.admit('clang', 3, 0)).toBe(false);
    expect(kill).not.toHaveBeenCalled();
    expect(v.active(500)).toBe(0);
    expect(kill).toHaveBeenCalledTimes(held);
  });

  it('drops a repeat of the same cue inside MIN_GAP_MS, not after it', () => {
    const v = new Voices();
    expect(v.admit('thump', 1, 0)).toBe(true);
    expect(v.admit('thump', 1, MIN_GAP_MS - 1)).toBe(false);
    expect(v.admit('guard', 2, MIN_GAP_MS - 1)).toBe(true);
    expect(v.admit('thump', 1, MIN_GAP_MS)).toBe(true);
  });

  it('always plays a stinger, even into a full pool or twice in a row', () => {
    const v = new Voices();
    for (let i = 0; i < MAX_VOICES; i++) v.add(() => undefined, 1000);
    expect(v.admit('dash', 1, 0)).toBe(false);
    expect(v.admit('ko', 2, 0)).toBe(true);
    expect(v.admit('ko', 2, 1)).toBe(true);
  });

  it('never drops the Super cue, however full the pool is', () => {
    const v = new Voices();
    for (let i = 0; i < MAX_VOICES; i++) v.add(() => undefined, 1000);
    expect(v.admit('super', CUES.super.length, 0)).toBe(true);
    expect(v.admit('super', CUES.super.length, MIN_GAP_MS - 1)).toBe(false);
  });

  it('disconnects every held voice on clear', () => {
    const v = new Voices();
    const kill = vi.fn();
    v.add(kill, 100);
    v.add(kill, 900);
    v.clear();
    expect(kill).toHaveBeenCalledTimes(2);
    expect(v.active(0)).toBe(0);
  });
});

describe('elemental casts and the heartbeat', () => {
  it('plays a distinct cue per element, and the generic chime for an unknown one', () => {
    const played = [1, 2, 3, 4].map((element) => cues(ev(SimEventKind.elementalCast, { element }))[0]?.[0]);
    expect(played).toEqual([...ELEMENTAL_CUES]);
    expect(new Set(played).size).toBe(4);
    expect(cues(ev(SimEventKind.elementalCast, { element: 0 }))[0]?.[0]).toBe('elemental');
  });

  it('beats only in the red and never for a downed hero, faster as life falls', () => {
    expect(heartbeatGap(1)).toBe(0);
    expect(heartbeatGap(LOW_LIFE + 0.01)).toBe(0);
    expect(heartbeatGap(0)).toBe(0);
    expect(heartbeatGap(Number.NaN)).toBe(0);
    expect(heartbeatGap(LOW_LIFE)).toBe(BEAT_SLOW_MS);
    expect(heartbeatGap(0.01)).toBeLessThan(heartbeatGap(0.15));
    expect(heartbeatGap(0.001)).toBeGreaterThanOrEqual(BEAT_FAST_MS);
  });
});
