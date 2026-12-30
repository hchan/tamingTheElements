import type Phaser from 'phaser';
import type { RenderView, SimEvent } from '@core/index';
import type { ArenaAudio } from './arena-audio';
import type { AudioManager } from './audio-manager';
import { whiteNoise } from './white-noise';
import { createSynth, type SfxContext, type Synth } from './element-sfx';
import { heroCueOf, playHeroCue, heroResolverOf, type HeroResolver, type HeroView } from './hero-voice';
import { onSceneEnd } from '../views/scene-end';
import { FreezeRoots } from '../hud/freeze-root';
import { localSideOf, localTwoOf, teamFor } from '../platform/local-side';
import { CUES, KO, ELEMENTAL_CAST, READY_PITCH, READY_TEAM, ROUND_STARTED, TIME_OVER, ReloadChime, KO_CUT_MS, KO_DUCK_MS, SUPER_STARTED, SUPER_DUCK_MS, BEAT_DUCK_MS, NOISE, heartbeatGap, ChimeRippleWatch, MovedStingers, Voices, WAVES, pickCues, type CueName, type IsRolling, type IsSuperJump, type Layer, type RippleTrap, type ChimeRingView, chimeRipples } from './arcade-cues';

/**
 * Web Audio side of the Arcade audio layers (WP-arcade-audio-layers, FUN-DESIGN section 3): short synthesised cues
 * (oscillators and band-passed noise, no audio files) on top of the sound map's cues, and the KO music cut. Its own lazy
 * chunk `arcade-audio`, loaded with a local or an online fight (`app/battle-sound.ts`); Classic never downloads it
 * and its sound map is unchanged. It wraps the battle AudioManager's `consume`, so it hears exactly the events the sound
 * map does (each live tick once; replays play no sound), plays into the same `sfx` bus (bus volume, master and Ctrl-M
 * mute apply), stays silent until audio is unlocked, while muted, held (window out of focus) or hidden, and comes
 * off with the Arena. Imports are type-only except `arcade-cues`, so the chunk needs no preload list.
 */

interface Param {
  value: number;
  setValueAtTime(v: number, t: number): unknown;
  exponentialRampToValueAtTime(v: number, t: number): unknown;
}
interface AudioNodeLike {
  connect(dest: unknown): unknown;
  disconnect(): void;
}
interface Source extends AudioNodeLike {
  start(when?: number): void;
  stop(when?: number): void;
}

/** The slice of `AudioContext` the synth uses (Phaser's context; a battle without Web Audio has no manager), so tests can fake it. */
interface SynthContext {
  readonly currentTime: number;
  readonly sampleRate: number;
  createGain(): AudioNodeLike & { gain: Param };
  createOscillator(): Source & { type: string; frequency: Param };
  createBufferSource(): Source & { buffer: unknown };
  createBiquadFilter(): AudioNodeLike & { type: string; frequency: Param };
  createBuffer(channels: number, length: number, rate: number): { getChannelData(channel: number): Float32Array };
}

/** Level of the synth layers on the sfx bus (the sampled cues play at 1). */
const LEVEL = 0.5;
const QUIET = 0.0001;

/** Nodes the layers hold connected, over every battle (0 after teardown; test probe). */
let liveNodes = 0;

/** The refusal cue the layers hang on the manager while mounted (the Arena reads it without importing this chunk). */
export type RefusalAudio = AudioManager & { refuse?: () => void; /** Ability ready chime for `team` (pitch by team). */ abilityReady?: (team: number) => void; /** Heal chime (the view saw a heal); `mine` is the player's side (full gain), else quieter. */ healed?: (mine: boolean) => void; /** The rising tone of a Super hold, once a frame with its progress 0..1; undefined (or full) stops it. */ holdRise?: (progress: number | undefined) => void };

export interface ArcadeAudioState {
  readonly mounted: boolean;
  readonly played: number;
  readonly voices: number;
  readonly nodes: number;
  readonly musicCut: boolean;
}

/** Test and dev builds only: the state of the layers on each manager. */
const states = new WeakMap<AudioManager, () => ArcadeAudioState>();

/** The layers on `audio` (test probe); `mounted` false without them. */
export function arcadeAudioState(audio: AudioManager | undefined): ArcadeAudioState {
  return (audio && states.get(audio)?.()) ?? { mounted: false, played: 0, voices: 0, nodes: liveNodes, musicCut: false };
}

function ramp(p: Param, from: number, to: number, t: number, end: number): void {
  p.setValueAtTime(from, t);
  p.exponentialRampToValueAtTime(to, end);
}

/** The filter, envelope and source of one layer (see `voice` in `addArcadeLayer`). */
function buildVoiceNodes(
  synth: SynthContext,
  wave: number,
  f0: number,
  f1: number,
  gain: number,
  t: number,
  end: number,
  noiseBuffer: () => unknown,
): { f: ReturnType<SynthContext['createBiquadFilter']>; env: ReturnType<SynthContext['createGain']>; src: Source } {
    const f = synth.createBiquadFilter();
    const env = synth.createGain();
    let src: Source;
    if (wave === NOISE) {
      const b = synth.createBufferSource();
      b.buffer = noiseBuffer();
      f.type = 'bandpass';
      ramp(f.frequency, f0, f1, t, end);
      src = b;
    } else {
      const o = synth.createOscillator();
      o.type = WAVES[wave] as string;
      ramp(o.frequency, f0, f1, t, end);
      ramp(f.frequency, f0 * 4, f1 * 4, t, end);
      src = o;
    }
    ramp(env.gain, gain, QUIET, t, end);
  return { f, env, src };
}

function wireVoice(src: Source, f: AudioNodeLike, env: AudioNodeLike, out: AudioNodeLike, t: number, end: number): void {
  src.connect(f);
  f.connect(env);
  env.connect(out);
  src.start(t);
  src.stop(end);
}

function installRefusals(audio: AudioManager, synth: SynthContext, stamp: () => void, hidden: () => boolean, play: (name: CueName, pitch: number, gain: number) => void, side: 0 | 1): void {
  /** The Arena calls this for an action the sim will refuse; silent while muted, locked, held or hidden like the other cues. */
  (audio as RefusalAudio).refuse = (): void => {
    stamp();
    if (audio.canPlay && !hidden()) play('denied', 1, 1);
  };

  (audio as RefusalAudio).abilityReady = (team: number): void => {
    stamp();
    // `team` is the sim's (read off the action bars): the player's own chime is the bright one on either side.
    if (audio.canPlay && !hidden()) play('readyAbility', READY_PITCH[teamFor(team, side)] ?? 1, 1);
  };

  (audio as RefusalAudio).healed = (mine: boolean): void => {
    stamp();
    if (audio.canPlay && !hidden()) play('heal', mine ? 1 : 0.8, mine ? 1 : 0.5);
  };
}

/** The hold tone: its pitch climbs two octaves over the hold, and it stops itself `HOLD_TAIL_S` after the last frame. */
const HOLD_HZ = 220;
const HOLD_GAIN = 0.2;
const HOLD_ATTACK_S = 0.05;
const HOLD_TAIL_S = 0.2;

/** Hangs `holdRise` on `audio` and returns its stop (for teardown). One oscillator per hold, always scheduled to end, so a hidden tab or a stall cannot leave it sounding. */
function installHoldRise(audio: AudioManager, synth: SynthContext, out: AudioNodeLike, hidden: () => boolean): () => void {
  let tone: { o: ReturnType<SynthContext['createOscillator']>; env: AudioNodeLike; end: number } | undefined;
  const stop = (): void => {
    if (!tone) return;
    tone.o.stop();
    tone.o.disconnect();
    tone.env.disconnect();
    liveNodes -= 2;
    tone = undefined;
  };
  (audio as RefusalAudio).holdRise = (progress: number | undefined): void => {
    if (progress === undefined || progress >= 1 || !audio.canPlay || hidden()) {
      stop();
      return;
    }
    const t = synth.currentTime;
    if (tone && t >= tone.end) stop();
    if (!tone) {
      const o = synth.createOscillator();
      const env = synth.createGain();
      o.type = 'triangle';
      ramp(env.gain, QUIET, HOLD_GAIN, t, t + HOLD_ATTACK_S);
      o.connect(env);
      env.connect(out);
      o.start(t);
      liveNodes += 2;
      tone = { o, env, end: t };
    }
    tone.end = t + HOLD_TAIL_S;
    tone.o.frequency.setValueAtTime(HOLD_HZ * (1 + 3 * progress), t);
    tone.o.stop(tone.end);
  };
  return stop;
}

/** Adds the layers to `audio` and returns their teardown. `hidden` reads whether the tab is hidden; `side` is the sim team at this screen. */
export function addArcadeLayer(audio: AudioManager, hidden: () => boolean, sudden: () => boolean = () => false, life: () => number = () => 1, heroes?: HeroResolver, jumping?: IsSuperJump, rolling?: IsRolling, chimeTraps?: () => readonly RippleTrap[] | undefined, leech: boolean = false, tusks: boolean = false, urchin: boolean = false, maw: boolean = false, simTick?: () => number, gameClock?: () => RenderView['gameClock'], magic?: () => boolean, both: () => boolean = () => false, side: 0 | 1 = 0): () => void {
  const synth = audio.ctx as unknown as SynthContext;
  const out = synth.createGain();
  out.gain.value = LEVEL;
  out.connect(audio.buses.sfx);
  liveNodes++;
  const voices = new Voices();
  let noise: unknown;
  let played = 0;
  let nextBeat = 0;
  const moved = new MovedStingers();
  // One reload chime per player: Player 2's is armed only when two people share the screen (`both`).
  const reloads = [new ReloadChime(), new ReloadChime()];
  const lavaPools = new Set<number>();
  let lastEventTick = 0;
  const ripple = new ChimeRippleWatch();
  // A Freeze root (magic on) is no rope: its cast has its own cue, so the rope sound stays off its start and end.
  const freezes = new FreezeRoots(() => magic?.() === true);
  let now = 0;

  /**
   * One layer: an oscillator (through a low-pass four times its pitch, which softens the square and saw) or the noise
   * (through a band-pass at the layer's frequency), into a gain decaying from `gain` (above 0), into `out`. The pool
   * disconnects it once it has ended (or at teardown).
   */
  const voice = (wave: number, f0: number, f1: number, ms: number, gain: number, delay: number): void => {
    const t = now + delay / 1000;
    const end = t + ms / 1000;
    const { f, env, src } = buildVoiceNodes(synth, wave, f0, f1, gain, t, end, () => (noise ??= whiteNoise(synth)));
    wireVoice(src, f, env, out, t, end);
    liveNodes += 3;
    voices.add(() => {
      for (const n of [src, f, env]) n.disconnect();
      liveNodes -= 3;
    }, end * 1000);
  };

  const play = (name: CueName, pitch: number, gain: number): void => {
    const cue: readonly Layer[] = CUES[name];
    if (!voices.admit(name, cue.length, now * 1000)) return;
    played++;
    for (const [w, f0, f1, ms, g, delay = 0] of cue) voice(w, f0 * pitch, f1 * pitch, ms, g * gain, delay);
  };

  const heroVoice: Synth | undefined = heroes ? createSynth(synth as unknown as SfxContext, out) : undefined;
  installRefusals(audio, synth, () => (now = synth.currentTime), hidden, play, side);
  const stopHoldRise = installHoldRise(audio, synth, out, hidden);

  const base = audio.consume.bind(audio);
  audio.consume = (events: readonly SimEvent[]): void => {
    base(events);
    now = synth.currentTime;
    const ms = now * 1000;
    const on = audio.canPlay && !hidden();
    for (const e of events) lastEventTick = Math.max(lastEventTick, e.tick);
    // The reload chime counts the view's game clock, as the sim's lock does; without one (no view) the sim tick, or the
    // newest event tick without a provider.
    const clock = gameClock?.();
    const tick = clock?.tick ?? (simTick ? simTick() : lastEventTick);
    for (const e of events) {
      if (moved.repeat(e)) continue;
      if (e.kind === KO) {
        audio.cutUntil = ms + KO_CUT_MS;
        audio.duckUntil = Math.max(audio.duckUntil, ms + KO_DUCK_MS);
      }
      // The cut-in freezes the sim longer than the manager's own duck lasts: hold the dip through it.
      if (e.kind === SUPER_STARTED) audio.duckUntil = Math.max(audio.duckUntil, ms + SUPER_DUCK_MS);
      const reload = e.kind === ELEMENTAL_CAST && (e['team'] === READY_TEAM || (e['team'] === 1 && both())) ? reloads[e['team']] : undefined;
      if (reload) {
        // Read by the caster's id: a tag on the cast tick has already changed the active hero.
        if (clock) reload.armAt(clock.elementalReadyAt(e.sourceId), e.sourceId);
        else reload.arm(e['element'] ?? 0, e.tick);
      } else if (e.kind === ROUND_STARTED || e.kind === KO || e.kind === TIME_OVER) for (const r of reloads) r.reset(); // the round is over: nothing left to be ready for
      const freeze = freezes.record(e, events); // kept while muted too, so an unmuted end of a Freeze stays silent
      if (on && !freeze) pickCues(e, play, sudden, jumping, rolling, leech, heroes && ((id) => heroes.ofEntity(id)), tusks, urchin, maw, lavaPools);
      // Per-hero signature (hurt, KO, tag-in) over the element's voice, on the same sfx bus node.
      const hc = on && heroes && heroVoice ? heroCueOf(e, heroes) : undefined;
      if (hc && heroVoice) playHeroCue(heroVoice, hc.hero, hc.cue, hc.cue === 'hurt' ? 0.7 : 1);
    }
    // Reload chime: a player's elemental is ready again (spent, not queued, while silenced by mute, lock or hidden tab).
    // Player 2's sounds lower, as their ability-ready chime does.
    reloads.forEach((r, team) => {
      if (r.due(tick, clock && ((id) => clock.elementalReadyAt(id))) && on) play('ready', READY_PITCH[team] ?? 1, 1);
    });
    // Resonance Chime stage 2 (view-detected; the provider is optional and a flag-off match never reports a stage).
    if (chimeTraps && ripple.step(chimeTraps()) && on) play('chimeRipple', 1, 1);
    // Low-life heartbeat: the gap shortens as the active hero's life runs down (`life` reads 1 outside a fight).
    const gap = on ? heartbeatGap(life()) : 0;
    if (gap > 0 && ms >= nextBeat) {
      play('heartbeat', 1, 1);
      nextBeat = ms + gap;
      // The music dips under each beat and returns before the next.
      audio.duckUntil = Math.max(audio.duckUntil, ms + BEAT_DUCK_MS);
    }
    // Apply the extended windows and the KO cut (volume slider included).
    audio.updateDuck();
  };
  if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
    states.set(audio, () => {
      const ms = synth.currentTime * 1000;
      return { mounted: true, played, voices: voices.active(ms), nodes: liveNodes, musicCut: ms < audio.cutUntil };
    });
  }
  return () => {
    // The manager plays the sound map alone again.
    audio.consume = base;
    delete (audio as RefusalAudio).refuse;
    delete (audio as RefusalAudio).abilityReady;
    delete (audio as RefusalAudio).healed;
    stopHoldRise();
    delete (audio as RefusalAudio).holdRise;
    states.delete(audio);
    voices.clear();
    heroVoice?.dispose();
    out.disconnect();
    liveNodes--;
    audio.cutUntil = 0;
    audio.updateDuck();
  };
}

/**
 * Mounts the layers on the Arena's battle audio if `held` (read when the battle mounted its Arcade view) is still the
 * Arena's when the chunk arrives, and takes them off when the Arena shuts down or is destroyed.
 */
export function mountArcadeAudio(arena: Phaser.Scene & { readonly audio?: ArenaAudio }, held: ArenaAudio | undefined, sudden?: () => boolean, life?: () => number, heroView?: HeroView & Partial<Pick<RenderView, 'gameClock' | 'magicCleanse'>>, jumping?: IsSuperJump, rolling?: IsRolling, chimeView?: () => ChimeRingView | undefined, leech: boolean = false, tusks: boolean = false, urchin: boolean = false, maw: boolean = false, simTick?: () => number): void {
  if (!held || arena.audio !== held) return;
  // Two players at one screen: the heartbeat cannot say whose life is low, so it is left out.
  const two = localTwoOf(arena);
  const side = localSideOf(arena);
  // The events reach the layers as this side hears them (0 is "mine"); the view still counts in sim teams.
  const named = heroView && heroResolverOf(heroView);
  const heroes: HeroResolver | undefined = named && { ofEntity: (id) => named.ofEntity(id), ofTeam: (team) => named.ofTeam(teamFor(team, side)) };
  const dispose = addArcadeLayer(held.audio, () => document.hidden, sudden, two ? undefined : life, heroes, jumping, rolling, chimeView && (() => chimeRipples(chimeView())), leech, tusks, urchin, maw, simTick, () => heroView?.gameClock, () => heroView?.magicCleanse !== undefined, () => two, side);
  const off = (): void => {
    arena.events.off('shutdown', off).off('destroy', off);
    dispose();
  };
  onSceneEnd(arena, off);
}
