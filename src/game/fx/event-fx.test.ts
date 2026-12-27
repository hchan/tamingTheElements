import { HOT_CORE } from './fire-core';
import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES, SimEventKind, type SimEvent } from '@core/index';
import {
  CLASSIC_HIT_TINT, CosmeticRng, EventDeduper, eventKey, EventFx, HIT_PARTICLES, SHAKE_BY_STRENGTH,
  SPIN_REPEAT_WINDOW_TICKS, type FxSink,
} from './event-fx';
import { arcadeFx, confirmed, dmg, recorder, stop } from './event-fx-test-helpers';
import { rotationForDir } from '../views/projectile-view';


describe('EventFx plain-hit weight (QA r34)', () => {
  it('fans streaks and recoils the victim on every strength, light included, and drops both under reduced motion', () => {
    for (const reduced of [false, true]) {
      const { sink } = recorder();
      const calls: string[] = [];
      sink.streaks = (a, t, _c, s) => calls.push(`streaks${String(a)}>${String(t)}:${String(s)}`);
      sink.recoil = (a, t, s) => calls.push(`recoil${String(a)}>${String(t)}:${String(s)}`);
      arcadeFx(sink, reduced).consume([confirmed(1, 0), confirmed(2, 2)]);
      expect(calls).toEqual(reduced ? [] : ['streaks1>3:0', 'recoil1>3:0', 'streaks1>3:2', 'recoil1>3:2']);
    }
  });
  it('pops a larger damage number on plain hits, not on supers, scaled hits or under reduced motion (QA r38)', () => {
    for (const reduced of [false, true]) {
      const { sink } = recorder();
      const calls: string[] = [];
      sink.pop = (t, a, size) => calls.push(`pop${String(t)}=${String(a)}@${String(size)}`);
      arcadeFx(sink, reduced).consume([confirmed(1, 0), confirmed(2, 3), confirmed(3, 1, { scalePm: 500 })]);
      expect(calls.length).toBe(reduced ? 0 : 1);
    }
  });
  it('a hit that deals no damage draws no number and no pop, but still flashes and sparks (DMGNUM-1)', () => {
    for (const reduced of [false, true]) {
      const { sink, log } = recorder();
      sink.pop = () => log.push('pop');
      arcadeFx(sink, reduced).consume([confirmed(1, 0, { amount: 0 })]);
      expect(log.filter((l) => l.startsWith('number') || l === 'pop')).toEqual([]);
      expect(log.length).toBe(reduced ? 2 : 3);
    }
  });
  it('a popped plain hit shows one floating number: no HUD number beside it; scaled hits, supers and reduced motion keep theirs (QA r39)', () => {
    for (const reduced of [false, true]) {
      const { sink, log } = recorder();
      sink.pop = () => undefined;
      arcadeFx(sink, reduced).consume([confirmed(1, 0), confirmed(2, 1, { scalePm: 500 })]);
      const numbers = log.filter((l) => l.startsWith('number'));
      expect(numbers.length).toBe(reduced ? 2 : 1);
    }
  });
  it('lunges the attacker on plain hits, not under reduced motion', () => {
    for (const reduced of [false, true]) {
      const { sink } = recorder();
      const calls: string[] = [];
      sink.lunge = (a, t, s) => calls.push(`lunge${String(a)}>${String(t)}:${String(s)}`);
      arcadeFx(sink, reduced).consume([confirmed(1, 0)]);
      expect(calls).toEqual(reduced ? [] : ['lunge1>3:0']);
    }
  });
  it('light hits get a camera nudge, weaker than a medium one', () => {
    const [ld = 0, li = 0] = SHAKE_BY_STRENGTH[0] ?? [];
    const [, mi = 0] = SHAKE_BY_STRENGTH[1] ?? [];
    expect(li).toBe(0.0016);
    expect(li).toBeLessThan(mi);
    expect(ld).toBe(55);
  });
});

describe('EventFx water frost', () => {
  it('calls sink.frost on a light water hit, never under reduced motion', () => {
    const calls: string[] = [];
    const mk = (reduced: boolean): EventFx =>
      new EventFx({ ...recorder().sink, frost: (t) => calls.push(`frost${String(t)}`) }, { reducedMotion: () => reduced, arcade: true, elementOf: () => 'water' });
    mk(false).consume([confirmed(3, 1)]);
    mk(true).consume([confirmed(4, 1)]);
    expect(calls).toHaveLength(1);
  });
});

describe('EventFx element signature', () => {
  it('calls sink.signature for fire, earth, air and void specials, also on light hits, never for water or reduced motion', () => {
    const calls: string[] = [];
    const mk = (el: 'fire' | 'earth' | 'air' | 'void' | 'water', reduced: boolean): EventFx =>
      new EventFx({ ...recorder().sink, signature: (t, e) => calls.push(`${e}${String(t)}`) }, { reducedMotion: () => reduced, arcade: true, elementOf: () => el });
    for (const el of ['fire', 'earth', 'air', 'void'] as const) mk(el, false).consume([confirmed(3, 1)]);
    mk('water', false).consume([confirmed(3, 1)]);
    mk('fire', false).consume([confirmed(3, 0)]);
    mk('fire', true).consume([confirmed(3, 1)]);
    expect(calls).toEqual(['fire3', 'earth3', 'air3', 'void3', 'fire3']);
  });
});

describe('EventFx light fire core', () => {
  it('a light fire hit adds one white-hot spark; a medium fire hit and a light water hit add none', () => {
    const sparks: number[] = [];
    const mk = (el: 'fire' | 'water'): EventFx =>
      new EventFx({ ...recorder().sink, spark: (_t, color) => sparks.push(color) }, { reducedMotion: () => false, arcade: true, elementOf: () => el });
    mk('fire').consume([confirmed(3, 0)]);
    mk('fire').consume([confirmed(4, 1)]);
    mk('water').consume([confirmed(5, 0)]);
    expect(sparks).toEqual([HOT_CORE]);
  });
});

describe('EventFx hit sound cue', () => {
  it('asks for the attacker element once per hit, in Classic (damage) and Arcade (hitConfirmed)', () => {
    const calls: string[] = [];
    const opts = { reducedMotion: () => false, elementOf: (id: number) => (id === 1 ? ('fire' as const) : undefined), sfx: (k: string, e: string) => calls.push(`${k}:${e}`) };
    new EventFx(recorder().sink, opts).consume([dmg(1, 0), dmg(1, 0)]);
    new EventFx(recorder().sink, { ...opts, arcade: true }).consume([dmg(2, 0), confirmed(2, 1), confirmed(2, 1)]);
    expect(calls).toEqual(['hit:fire', 'hit:fire']);
  });

  it('falls back to void for an attacker without a view', () => {
    const calls: string[] = [];
    new EventFx(recorder().sink, { reducedMotion: () => false, sfx: (k, e) => calls.push(`${k}:${e}`) }).consume([dmg(1, 0)]);
    expect(calls).toEqual(['hit:void']);
  });
});

describe('eventKey', () => {
  it('formats as tick:source:kind:seq', () => {
    expect(eventKey(dmg(7, 4))).toBe(`7:9:${String(SimEventKind.damage)}:4`);
  });
  it('differs when seq differs and matches for equal events', () => {
    expect(eventKey(dmg(7, 4))).not.toBe(eventKey(dmg(7, 5)));
    expect(eventKey(dmg(7, 4))).toBe(eventKey({ ...dmg(7, 4) }));
  });
});

describe('EventDeduper', () => {
  it('accepts an id once and distinguishes seq, tick, kind and source', () => {
    const d = new EventDeduper();
    expect(d.firstSeen(dmg(1, 0))).toBe(true);
    expect(d.firstSeen(dmg(1, 0))).toBe(false);
    expect(d.firstSeen(dmg(1, 1))).toBe(true);
    expect(d.firstSeen(dmg(2, 0))).toBe(true);
    expect(d.firstSeen({ ...dmg(1, 0), kind: SimEventKind.died })).toBe(true);
    expect(d.firstSeen({ ...dmg(1, 0), sourceId: 10 })).toBe(true);
  });
  it('stays bounded and evicts the oldest first', () => {
    const d = new EventDeduper(3);
    for (let i = 0; i < 5; i++) d.firstSeen(dmg(i, 0));
    expect(d.size).toBe(3);
    expect(d.firstSeen(dmg(4, 0))).toBe(false);
    expect(d.firstSeen(dmg(0, 0))).toBe(true);
  });
});

describe('EventFx, Classic', () => {
  it('fires once per event id even when delivered twice', () => {
    const { sink, log } = recorder();
    const fx = new EventFx(sink, { reducedMotion: () => false });
    fx.consume([dmg(1, 0)]);
    fx.consume([dmg(1, 0), dmg(2, 0)]);
    expect(log.filter((l) => l.startsWith('flash3'))).toHaveLength(2);
    expect(log).toContain(`burst3x${String(HIT_PARTICLES)}:ffddaa`);
    expect(log).toContain(`flash3:${CLASSIC_HIT_TINT.toString(16)}`);
    expect(log).toContain('shake80@0.002');
  });
  it('ignores other events, Arcade events included (Classic never emits them)', () => {
    const { sink, log } = recorder();
    new EventFx(sink, { reducedMotion: () => false }).consume([{ ...dmg(1, 0), kind: SimEventKind.moved }]);
    expect(log).toEqual([]);
  });
  it('reduced motion keeps the flash but drops particles and shake', () => {
    const { sink, log } = recorder();
    new EventFx(sink, { reducedMotion: () => true }).consume([dmg(1, 0)]);
    expect(log).toEqual(['flash3:ff3a3a', 'spark3']);
  });
  it('scales the shake by damage: harder hits shake longer and stronger, capped', () => {
    const shakeOf = (amount: number): number[] => {
      const { sink, log } = recorder();
      new EventFx(sink, { reducedMotion: () => false }).consume([{ ...dmg(1, 0), amount }]);
      const m = /shake(\d+)@([\d.]+)/.exec(log.join(' '));
      return [Number(m?.[1]), Number(m?.[2])];
    };
    expect(shakeOf(5)).toEqual([80, 0.002]);
    const [d2 = 0, i2 = 0] = shakeOf(2);
    const [d10 = 0, i10 = 0] = shakeOf(10);
    expect(d10).toBeGreaterThan(d2);
    expect(i10).toBeGreaterThan(i2);
    expect(shakeOf(500)).toEqual([120, 0.006]);
    expect(shakeOf(0)[0]).toBeLessThan(80);
  });
});

describe('cosmetic helpers', () => {
  it('CosmeticRng is deterministic and in [0, 1)', () => {
    const a = new CosmeticRng(7);
    const b = new CosmeticRng(7);
    for (let i = 0; i < 20; i++) {
      const v = a.next();
      expect(v).toBe(b.next());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('rotates bullets by dir except Tornado', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((d) => rotationForDir(d, 'fireball'))).toEqual([0, 315, 270, 225, 180, 135, 90, 45]);
    expect(rotationForDir(2, 'tornado')).toBe(0);
  });
});

describe('super hit impact', () => {
  const superFx = (sink: FxSink, reduced = false): EventFx =>
    new EventFx(sink, { reducedMotion: () => reduced, arcade: true, elementOf: (id) => (id === 1 ? 'fire' : undefined), maxLifeOf: () => 400 });

  it('sizes the number by the life share, flashes once per super and adds gold sparks; a normal hit gets none', () => {
    const { sink, supers } = recorder();
    const fx = superFx(sink);
    fx.consume([confirmed(10, 3, { amount: 120 }), confirmed(16, 3, { amount: 120 }), confirmed(80, 3, { amount: 100 }), confirmed(90, 2)]);
    expect(supers.filter((l) => l.startsWith('superHit'))).toEqual(['superHit3=120@0.30F', 'superHit3=120@0.30', 'superHit3=100@0.25F']);
    expect(supers.filter((l) => l.includes(':d9b24c'))).toHaveLength(3);
  });

  it('draws exactly one number per super hit: the gold one, no small white number over it (qa-r18)', () => {
    const { sink, log, supers } = recorder();
    superFx(sink).consume([confirmed(10, 3, { amount: 120 }), confirmed(90, 2, { amount: 30 })]);
    expect(log.filter((l) => l.startsWith('number'))).toEqual(['number3=30']);
    expect(supers.filter((l) => l.startsWith('superHit'))).toHaveLength(1);
  });

  it('shows no gold 0 for a super hit that did no damage (combo life limit)', () => {
    const { sink, log, supers } = recorder();
    superFx(sink).consume([confirmed(10, 3, { amount: 0 })]);
    expect([...log, ...supers].filter((l) => l.startsWith('number') || l.startsWith('superHit'))).toEqual([]);
  });

  it('keeps the still number but drops the flash and the extra sparks under reduced motion', () => {
    const { sink, supers } = recorder();
    superFx(sink, true).consume([confirmed(10, 3, { amount: 120 })]);
    expect(supers).toContain('superHit3=120@0.30r');
    expect(supers.some((l) => l.includes(':d9b24c'))).toBe(false);
  });
});

describe('EventFx spin (Hurricane) repeat pulses', () => {
  const HURRICANE = ALL_ABILITIES.findIndex((a) => a.id === 'hurricane');
  const pulse = (tick: number, seq: number, extra: Record<string, number> = {}): SimEvent[] => [
    confirmed(tick, 1, { ability: HURRICANE, seq, ...extra }),
    { ...stop(tick, 2), seq: seq + 1000 },
  ];
  const run = (reduced: boolean, evs: SimEvent[][]): string[][] => {
    const { sink, log } = recorder();
    sink.ring = (t, _c, w) => log.push(`ring${String(t)}w${String(w)}`);
    const fx = arcadeFx(sink, reduced);
    return evs.map((e) => {
      log.length = 0;
      fx.consume(e);
      return [...log];
    });
  };

  it('keeps the full effect on pulse 1 and softens pulses 2..6', () => {
    const out = run(false, [0, 1, 2, 3, 4, 5].map((i) => pulse(10 + i * 25, i + 1)));
    expect(out[0]?.some((l) => l.startsWith('flash'))).toBe(true);
    expect(out[0]?.some((l) => l.startsWith('shake'))).toBe(true);
    for (const o of out.slice(1)) {
      expect(o.some((l) => l.startsWith('flash') || l.startsWith('shake') || l.startsWith('jitter'))).toBe(false);
      expect(o.some((l) => l.startsWith('ring'))).toBe(true);
      expect(o.some((l) => l.startsWith('number'))).toBe(true);
    }
  });

  it('restores the full effect once the window expires', () => {
    const out = run(false, [pulse(10, 1), pulse(10 + SPIN_REPEAT_WINDOW_TICKS + 1, 2)]);
    expect(out[1]?.some((l) => l.startsWith('flash'))).toBe(true);
    expect(out[1]?.some((l) => l.startsWith('shake'))).toBe(true);
  });

  it('tracks attackers separately', () => {
    const out = run(false, [pulse(10, 1), pulse(35, 2, { attacker: 2 })]);
    expect(out[1]?.some((l) => l.startsWith('flash'))).toBe(true);
  });

  it('leaves other abilities unchanged', () => {
    const plain = confirmed(10, 1, { ability: 0 });
    const again = confirmed(20, 1, { ability: 0, seq: 2 });
    const out = run(false, [[plain, stop(10, 2)], [again, { ...stop(20, 2), seq: 9 }]]);
    expect(out[1]?.some((l) => l.startsWith('flash'))).toBe(true);
    expect(out[1]?.some((l) => l.startsWith('shake'))).toBe(true);
  });

  it('under reduced motion pulses 2.. drop the flash and shake and keep a number and one spark', () => {
    const out = run(true, [pulse(10, 1), pulse(35, 2)]);
    expect(out[1]?.some((l) => l.startsWith('flash') || l.startsWith('shake'))).toBe(false);
    expect(out[1]).toEqual(expect.arrayContaining(['number3=12', 'spark3']));
  });
});

describe('EventFx tte:sim-event bridge (how-to-play lesson)', () => {
  const started = (tick: number): SimEvent => ({ tick, sourceId: 0, kind: SimEventKind.superStarted, seq: 0, caster: 0, superId: 1 });
  const bridged = (events: SimEvent[]): unknown[] => {
    const host = globalThis as { dispatchEvent?: unknown };
    const prev = host.dispatchEvent;
    const seen: unknown[] = [];
    host.dispatchEvent = (e: { detail: unknown }) => (seen.push(e.detail), true);
    try {
      arcadeFx(recorder().sink).consume(events);
    } finally {
      host.dispatchEvent = prev;
    }
    return seen;
  };
  it('announces each confirmed hit and each super once, ignoring duplicates', () => {
    expect(bridged([confirmed(5, 1, { ability: 7 }), confirmed(5, 1, { ability: 7 }), started(9), started(9)])).toEqual([
      { kind: 'hit', ability: 7, strength: 1, amount: 12, attacker: 1, target: 3 },
      { kind: 'super', caster: 0 },
    ]);
  });
  it('stays quiet for other events', () => {
    expect(bridged([dmg(1, 1)])).toEqual([]);
  });
});

describe('EventFx apocalypse (kind 88)', () => {
  const ev = (tick: number): SimEvent => ({ tick, sourceId: 1, kind: SimEventKind.apocalypse, seq: 0, caster: 1, hits: 1 });
  it('shakes heavily and washes the screen once; reduced motion does neither', () => {
    const r = recorder();
    let washes = 0;
    const sink = { ...r.sink, koWash: (): void => { washes++; } };
    arcadeFx(sink).consume([ev(5), ev(5)]);
    expect(r.log).toEqual(['shake500@0.014']);
    expect(washes).toBe(1);
    const q = recorder();
    arcadeFx(q.sink, true).consume([ev(6)]);
    expect(q.log).toEqual([]);
  });
});

describe('EventFx assist call-out (flag yAssist, dark)', () => {
  const called = (extra: Record<string, number> = {}): SimEvent => ({ tick: 5, sourceId: 0, kind: SimEventKind.assistCalled, seq: 1, team: 0, assistant: 2, variant: 0, ...extra });
  it('shows an ASSIST banner and flashes the assistant; reduced motion keeps the banner with no hold', () => {
    for (const reduced of [false, true]) {
      const { sink, log, holds } = recorder();
      const banners: string[] = [];
      sink.banner = (t) => banners.push(t);
      arcadeFx(sink, reduced).consume([called()]);
      expect(banners).toEqual(['ASSIST']);
      expect(log).toEqual(['flash2:ffffff']);
      expect(holds).toEqual([reduced ? 0 : 3]);
    }
  });
  it('flashes again when the assistant is hit out, and not for other end reasons', () => {
    const { sink, log } = recorder();
    const ended = (seq: number, reason: number): SimEvent => ({ tick: 9, sourceId: 0, kind: SimEventKind.assistEnded, seq, team: 0, assistant: 2, reason });
    arcadeFx(sink).consume([ended(1, 1), ended(2, 0)]);
    expect(log).toEqual(['flash2:ffffff']);
  });
});
