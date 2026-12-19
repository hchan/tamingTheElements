import { describe, expect, it } from 'vitest';
import { CHARACTERS, HERO_STYLE, SimEventKind, getCharacter, characterId, type SimEvent } from '@core/index';
import { VOICES, createSynth, type SfxContext } from './element-sfx';
import { HERO_VOICES, heroCueOf, heroOfSprite, heroResolverOf, heroTune, playHeroCue, type HeroResolver } from './hero-voice';

const HEROES = Object.keys(HERO_STYLE);
/** The table row of `id` (throws when missing, which the first test reports by name). */
function row(id: string): NonNullable<(typeof HERO_VOICES)[string]> {
  const t = HERO_VOICES[id];
  if (!t) throw new Error(`no voice row for ${id}`);
  return t;
}
function tune(id: string, cue: 'hurt' | 'ko'): NonNullable<ReturnType<typeof heroTune>> {
  const t = heroTune(id, cue);
  if (!t) throw new Error(`no tune for ${id}`);
  return t;
}

/** Fake context recording each oscillator's start frequency, layer end times and whether the bus node was fed. */
function fakeCtx() {
  const rec = { freqs: [] as number[], ends: [] as number[], dest: undefined as unknown };
  const dest = { name: 'sfx-bus' };
  const param = (log?: number[]) => ({ value: 0, setValueAtTime(v: number) { log?.push(v); }, exponentialRampToValueAtTime() {} });
  const node = () => ({ connect(d: unknown) { if (d === dest) rec.dest = d; }, disconnect() {} });
  const ctx = {
    currentTime: 0,
    sampleRate: 8,
    destination: {},
    createGain: () => ({ ...node(), gain: param() }),
    createBiquadFilter: () => ({ ...node(), type: '', frequency: param() }),
    createOscillator: () => ({ ...node(), type: '', frequency: param(rec.freqs), onended: null, start() {}, stop(e?: number) { rec.ends.push(e ?? 0); } }),
    createBufferSource: () => ({ ...node(), buffer: null, onended: null, start() {}, stop(e?: number) { rec.ends.push(e ?? 0); } }),
    createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) }),
  };
  return { ctx: ctx as unknown as SfxContext, rec, dest };
}

const who: HeroResolver = {
  ofEntity: (id) => (id === 7 ? 'quarrak' : id === 9 ? 'zephra' : undefined),
  ofTeam: (team) => (team === 1 ? 'abyssor' : undefined),
};
const ev = (kind: number, data: Record<string, number>): SimEvent => ({ kind, tick: 1, seq: 0, source: 0, ...data }) as unknown as SimEvent;

describe('HERO_VOICES table', () => {
  it('has an entry for every hero id and no stray ids', () => {
    for (const id of HEROES) expect(Object.keys(HERO_VOICES[id] ?? {}).sort(), id).toEqual(['decay', 'filter', 'pitch']);
    expect(Object.keys(HERO_VOICES).sort()).toEqual([...HEROES].sort());
    for (const id of HEROES) expect(CHARACTERS.some((c) => c.id === id), id).toBe(true);
  });

  it('has distinct entries with sane factors', () => {
    const seen = new Set<string>();
    for (const id of HEROES) {
      const t = row(id);
      for (const v of [t.pitch, t.filter, t.decay]) {
        expect(v).toBeGreaterThanOrEqual(0.4);
        expect(v).toBeLessThanOrEqual(1.8);
      }
      seen.add([t.pitch, t.filter, t.decay].join('/'));
    }
    expect(seen.size).toBe(HEROES.length);
    expect(new Set(HEROES.map((h) => row(h).pitch)).size).toBe(HEROES.length);
  });

  it('bends a KO lower and longer than a hurt', () => {
    const hurt = tune('curomo', 'hurt');
    const ko = tune('curomo', 'ko');
    expect(ko.pitch).toBeLessThan(hurt.pitch);
    expect(ko.decay).toBeGreaterThan(hurt.decay);
    expect(heroTune('nobody', 'hurt')).toBeUndefined();
  });
});

describe('cue routing', () => {
  it('routes hit, KO and tag-in events to the right hero', () => {
    expect(heroCueOf(ev(SimEventKind.hitConfirmed, { target: 7, attacker: 9 }), who)).toEqual({ hero: 'quarrak', cue: 'hurt' });
    expect(heroCueOf(ev(SimEventKind.ko, { team: 1 }), who)).toEqual({ hero: 'abyssor', cue: 'ko' });
    expect(heroCueOf(ev(SimEventKind.tagIn, { from: 7, to: 9, team: 0 }), who)).toEqual({ hero: 'zephra', cue: 'tagIn' });
  });

  it('ignores other events and unknown entities', () => {
    expect(heroCueOf(ev(SimEventKind.damage, { target: 7 }), who)).toBeUndefined();
    expect(heroCueOf(ev(SimEventKind.hitConfirmed, { target: 1 }), who)).toBeUndefined();
    expect(heroCueOf(ev(SimEventKind.ko, { team: -1 }), who)).toBeUndefined();
  });

  it('maps a sprite key to its hero id', () => {
    for (const id of HEROES) expect(heroOfSprite(getCharacter(characterId(id)).sprite), id).toBe(id);
    expect(heroOfSprite('dummyTarget')).toBeUndefined();
  });
});

describe('playHeroCue through the synth', () => {
  it('reaches the hero voice: element layers bent by that hero tune, on the given bus node', () => {
    const a = fakeCtx();
    expect(playHeroCue(createSynth(a.ctx, a.dest), 'quarrak', 'hurt')).toBe(true);
    expect(a.rec.dest).toBe(a.dest);
    const b = fakeCtx();
    expect(playHeroCue(createSynth(b.ctx, b.dest), 'hyalia', 'hurt')).toBe(true);
    const c = fakeCtx();
    playHeroCue(createSynth(c.ctx), 'quarrak', 'hurt');
    expect(c.rec.freqs).toEqual(a.rec.freqs);
    expect(b.rec.freqs).not.toEqual(a.rec.freqs);
    const firstOsc = VOICES.earth.hit.find((l) => l[0] !== 4) ?? VOICES.earth.hit[0];
    if (!firstOsc) throw new Error('no earth hit layer');
    expect(a.rec.freqs).toContain(firstOsc[1] * row('quarrak').pitch);
  });

  it('two heroes of one element differ, and a KO runs longer than a hurt', () => {
    const run = (hero: string, cue: 'hurt' | 'ko') => {
      const f = fakeCtx();
      playHeroCue(createSynth(f.ctx), hero, cue);
      return f.rec;
    };
    expect(run('curomo', 'hurt').freqs).not.toEqual(run('nykra', 'hurt').freqs);
    expect(Math.max(...run('curomo', 'ko').ends)).toBeGreaterThan(Math.max(...run('curomo', 'hurt').ends));
  });

  it('drops an unknown hero', () => {
    const f = fakeCtx();
    expect(playHeroCue(createSynth(f.ctx), 'nobody', 'hurt')).toBe(false);
  });
});

describe('heroResolverOf', () => {
  const [a, b] = HEROES;
  const sprite = (id: string | undefined): string => getCharacter(characterId(id ?? '')).sprite;
  const view = (arcade: { active(team: number): number } | undefined) => ({
    forEachCharacter: (visit: (c: { id: number; sprite: string }) => void) => {
      visit({ id: 3, sprite: sprite(a) });
      visit({ id: 7, sprite: sprite(b) });
      visit({ id: 9, sprite: 'dummyTarget' });
    },
    arcade: () => arcade,
  });

  it('ofEntity maps an entity to its hero through the sprite, and an unknown id or sprite to undefined', () => {
    const who = heroResolverOf(view(undefined));
    expect(who.ofEntity(3)).toBe(a);
    expect(who.ofEntity(7)).toBe(b);
    expect(who.ofEntity(9)).toBeUndefined();
    expect(who.ofEntity(42)).toBeUndefined();
  });

  it('ofTeam is undefined without an arcade view or an active fighter', () => {
    expect(heroResolverOf(view(undefined)).ofTeam(0)).toBeUndefined();
    expect(heroResolverOf(view({ active: () => undefined as unknown as number })).ofTeam(0)).toBeUndefined();
  });

  it('ofTeam resolves the active fighter of that team', () => {
    const who = heroResolverOf(view({ active: (team) => (team === 0 ? 3 : 7) }));
    expect(who.ofTeam(0)).toBe(a);
    expect(who.ofTeam(1)).toBe(b);
  });
});
