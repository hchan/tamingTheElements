import { SimEventKind, type SimEvent } from '@core/index';
import { describe, expect, it } from 'vitest';
import { heroCueOf, heroResolverOf, heroTune, playHeroCue, type HeroResolver, type HeroView } from './hero-voice';

const ev = (kind: number, extra: Record<string, number> = {}): SimEvent => ({ kind, tick: 1, seq: 0, ...extra }) as SimEvent;

describe('hero voice audit', () => {
  it('a KO bends the row by exactly 0.6 / 0.7 / 2.5 and other cues return the row unchanged', () => {
    expect(heroTune('curomo', 'ko')).toEqual({ pitch: 0.6, filter: 0.7, decay: 2.5 });
    expect(heroTune('pax', 'hurt')).toEqual({ pitch: 0.92, filter: 0.8, decay: 1.1 });
    expect(heroTune('pax', 'tagIn')).toEqual({ pitch: 0.92, filter: 0.8, decay: 1.1 });
    expect(heroTune('nobody', 'ko')).toBeUndefined();
  });
  it('plays hit for hurt and ko, cast for tagIn, default gain 1', () => {
    const calls: unknown[][] = [];
    const synth = { play: (...a: unknown[]) => { calls.push(a); return true; } };
    expect(playHeroCue(synth, 'curomo', 'hurt')).toBe(true);
    playHeroCue(synth, 'curomo', 'ko', 0.5);
    playHeroCue(synth, 'curomo', 'tagIn');
    expect(calls.map((c) => [c[0], c[2]])).toEqual([['hit', 1], ['hit', 0.5], ['cast', 1]]);
    expect(calls[1]?.[3]).toEqual({ pitch: 0.6, filter: 0.7, decay: 2.5 });
    expect(playHeroCue({ play: () => false }, 'curomo', 'hurt')).toBe(false);
  });
  it('a missing target, team or to asks the resolver for -1, never 0', () => {
    const asked: string[] = [];
    const who: HeroResolver = { ofEntity: (e) => { asked.push("e" + String(e)); return e === 0 ? 'zero' : undefined; }, ofTeam: (t) => { asked.push("t" + String(t)); return t === 0 ? 'zero' : undefined; } };
    expect(heroCueOf(ev(SimEventKind.hitConfirmed), who)).toBeUndefined();
    expect(heroCueOf(ev(SimEventKind.ko), who)).toBeUndefined();
    expect(heroCueOf(ev(SimEventKind.tagIn), who)).toBeUndefined();
    expect(asked).toEqual(['e-1', 't-1', 'e-1']);
    expect(heroCueOf(ev(SimEventKind.hitConfirmed, { target: 0 }), who)).toEqual({ hero: 'zero', cue: 'hurt' });
  });
  it('the resolver treats team active id 0 as a real entity and no arcade as no hero', () => {
    const chars = [{ id: 0, sprite: 'fiara' }, { id: 1, sprite: 'unknown' }];
    const view = (active: number | undefined): HeroView => ({
      forEachCharacter: (f) => { chars.forEach(f); },
      arcade: () => (active === undefined ? undefined : { active: () => active }),
    });
    expect(heroResolverOf(view(0)).ofTeam(0)).toBe('fiara');
    expect(heroResolverOf(view(1)).ofTeam(0)).toBeUndefined();
    expect(heroResolverOf(view(undefined)).ofTeam(0)).toBeUndefined();
    expect(heroResolverOf(view(0)).ofEntity(0)).toBe('fiara');
    expect(heroResolverOf(view(0)).ofEntity(5)).toBeUndefined();
  });
});
