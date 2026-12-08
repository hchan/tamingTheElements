import { CHARACTERS, SimEventKind, type Element, type SimEvent } from '@core/index';
import type { SfxKind, Tune } from './element-sfx';

/**
 * Per-hero synth signature (ideas/brainstorm/audio-and-music.md, slice per-hero SFX). A hero's hurt, KO and tag-in cue is
 * its element's voice (`element-sfx` VOICES) bent by this fixed table: a pitch factor, a filter factor (the low-pass
 * on oscillator layers) and an envelope factor (layer length). No audio files; view-only, the sim never reads it.
 */
export type HeroCue = 'hurt' | 'ko' | 'tagIn';
export type HeroTune = Tune;

/** Table keyed by hero id (every key of `HERO_STYLE`); rows are distinct and within a clamp the synth also applies. */
export const HERO_VOICES: Readonly<Record<string, HeroTune>> = {
  curomo: { pitch: 1.0, filter: 1.0, decay: 1.0 },
  pax: { pitch: 0.92, filter: 0.8, decay: 1.1 },
  treenoc: { pitch: 0.7, filter: 0.6, decay: 1.4 },
  echo: { pitch: 1.18, filter: 1.3, decay: 0.9 },
  wispera: { pitch: 1.3, filter: 1.5, decay: 0.8 },
  kindrel: { pitch: 1.12, filter: 1.1, decay: 0.85 },
  nykra: { pitch: 0.96, filter: 0.9, decay: 1.2 },
  quarrak: { pitch: 0.62, filter: 0.5, decay: 1.3 },
  hyalia: { pitch: 1.4, filter: 1.7, decay: 1.05 },
  brazgor: { pitch: 0.66, filter: 0.7, decay: 1.25 },
  glimmaw: { pitch: 1.06, filter: 0.7, decay: 1.15 },
  durrok: { pitch: 0.76, filter: 0.55, decay: 1.0 },
  zephra: { pitch: 1.5, filter: 1.6, decay: 0.7 },
  ouroth: { pitch: 0.8, filter: 1.2, decay: 1.5 },
  abyssor: { pitch: 0.58, filter: 0.65, decay: 1.45 },
  vortigal: { pitch: 1.24, filter: 1.0, decay: 0.95 },
  umbrel: { pitch: 0.84, filter: 0.85, decay: 1.35 },
  fiara: { pitch: 1.08, filter: 1.4, decay: 0.75 },
  lavax: { pitch: 0.72, filter: 1.1, decay: 1.2 },
  sindarosa: { pitch: 1.2, filter: 0.95, decay: 1.1 },
  ishimi: { pitch: 1.34, filter: 0.75, decay: 0.85 },
  morblass: { pitch: 0.88, filter: 1.25, decay: 1.3 },
  rokcore: { pitch: 0.68, filter: 0.45, decay: 1.15 },
  cyclonius: { pitch: 1.45, filter: 1.35, decay: 1.0 },
};

/** Element-voice kind each hero cue is built on, and the extra bend a KO adds (lower, longer). */
const BASE: Readonly<Record<HeroCue, SfxKind>> = { hurt: 'hit', ko: 'hit', tagIn: 'cast' };
const KO_BEND: HeroTune = { pitch: 0.6, filter: 0.7, decay: 2.5 };

/** The tune a cue plays with: the hero's row, a KO bent further down and out. Undefined for an unknown hero. */
export function heroTune(heroId: string, cue: HeroCue): HeroTune | undefined {
  const t = HERO_VOICES[heroId];
  if (!t) return undefined;
  return cue === 'ko' ? { pitch: t.pitch * KO_BEND.pitch, filter: t.filter * KO_BEND.filter, decay: t.decay * KO_BEND.decay } : t;
}

/** The synth slice a hero cue needs (`Synth.play` of element-sfx). */
export interface HeroSynth {
  play(kind: SfxKind, element: Element, gain: number, tune?: HeroTune): boolean;
}

/** Plays hero `heroId`'s cue: its element's voice with its own tune. False when the hero is unknown or the synth dropped it. */
export function playHeroCue(synth: HeroSynth, heroId: string, cue: HeroCue, gain = 1): boolean {
  const tune = heroTune(heroId, cue);
  const def = CHARACTERS.find((c) => c.id === heroId);
  return tune !== undefined && def !== undefined && synth.play(BASE[cue], def.element, gain, tune);
}

/** Hero id of a sprite key (the view knows characters by sprite), or undefined. */
export function heroOfSprite(sprite: string): string | undefined {
  return sprite in HERO_VOICES ? CHARACTERS.find((c) => c.sprite === sprite)?.id : undefined;
}

/** How the view names the hero behind an entity id or a team's active hero. */
export interface HeroResolver {
  ofEntity(entity: number): string | undefined;
  ofTeam(team: number): string | undefined;
}

/** Which hero cue (and hero) a sim event asks for: a landed hit hurts its target, a KO the loser's hero, a tag-in the incoming one. */
export function heroCueOf(e: SimEvent, who: HeroResolver): { readonly hero: string; readonly cue: HeroCue } | undefined {
  let cue: HeroCue;
  let hero: string | undefined;
  if (e.kind === SimEventKind.hitConfirmed) { cue = 'hurt'; hero = who.ofEntity(e['target'] ?? -1); }
  else if (e.kind === SimEventKind.ko) { cue = 'ko'; hero = who.ofTeam(e['team'] ?? -1); }
  else if (e.kind === SimEventKind.tagIn) { cue = 'tagIn'; hero = who.ofEntity(e['to'] ?? -1); }
  else return undefined;
  return hero === undefined ? undefined : { hero, cue };
}

/** The slice of the render view the resolver reads. */
export interface HeroView {
  forEachCharacter(visit: (c: { readonly id: number; readonly sprite: string }) => void): void;
  arcade(): { active(team: number): number } | undefined;
}

/** Names the hero behind an entity, or a team's active hero, from the view's sprite keys. */
export function heroResolverOf(v: HeroView): HeroResolver {
  const ofEntity = (entity: number): string | undefined => {
    let hero: string | undefined;
    v.forEachCharacter((c) => { if (c.id === entity) hero = heroOfSprite(c.sprite); });
    return hero;
  };
  return { ofEntity, ofTeam: (team) => { const id = v.arcade()?.active(team); return id === undefined ? undefined : ofEntity(id); } };
}
