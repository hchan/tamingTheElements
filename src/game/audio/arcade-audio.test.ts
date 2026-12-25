import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { LOCAL_TWO_KEY } from '../platform/local-side';
import { SimEventKind, type SimEvent } from '@core/index';
import { addArcadeLayer, arcadeAudioState, mountArcadeAudio, type RefusalAudio } from './arcade-audio';
import { KO_CUT_MS, KO_DUCK_MS, MAX_VOICES } from './arcade-cues';
import { OUT, SOUNDS, ev, fakeCtx, setup, synthSources, type FakeNode } from './arcade-audio-testkit';
import type { ArenaAudio } from './arena-audio';
import { AudioManager, DUCK_GAIN, DUCK_MS } from './audio-manager';
import { cueFor } from './sound-map';

const ARCADE_MATCH: SimEvent[] = [
  ev(SimEventKind.roundStarted, { round: 1 }, 1),
  ev(SimEventKind.fight, {}, 91),
  ev(SimEventKind.hitConfirmed, { strength: 1, combo: 1 }, 120),
  ev(SimEventKind.damage, { amount: 5 }, 120, 1),
  ev(SimEventKind.superStarted, { caster: 2 }, 200),
  ev(SimEventKind.ko, { team: 1, perfect: 0 }, 300),
  ev(SimEventKind.matchEnded, { winner: 0 }, 500),
];

describe('Classic sound map', () => {
  it('is unchanged: the same cue, bus and duck for every event kind', () => {
    const table = Object.fromEntries(
      Object.entries(SimEventKind).map(([n, k]) => [n, cueFor({ ...ev(k), winner: 0 }) ?? null]),
    );
    expect(table).toEqual({
      moved: null, blocked: null, damage: { id: 'damage', bus: 'sfx', duck: false }, died: null,
      swapped: { id: 'swap', bus: 'sfx', duck: false }, captured: { id: 'capture', bus: 'sfx', duck: true },
      captureFailed: { id: 'evilLaugh', bus: 'sfx', duck: true }, matchEnded: { id: 'victory', bus: 'sfx', duck: true },
      hitStop: null, hitConfirmed: null, comboEnded: null, guarded: null, parried: null, guardBroken: null, dashed: null,
      perfectDodge: null, clash: null, meterLevel: null, superStarted: { id: 'whoosh', bus: 'sfx', duck: true },
      superEnded: null, tagIn: null, roundStarted: null, fight: null, ko: null, timeOver: null, roundEnded: null, recovered: null,
      weatherChanged: null, weatherEnded: null, terrainChanged: null, terrainSwap: null, patchEntered: null, patchLeft: null,
      patchHeal: null, projectileBlocked: null, blastBlocked: null, gemTaken: null, apocalypse: null, projectileDiverted: null, assistCalled: null, assistCast: null, assistEnded: null, luminancePhase: null, chargeStarted: null, chargeEnded: null, snag: null, trapPlaced: null, trapArmed: null, trapTriggered: null,
      elementalCast: null, elementalEnded: null, cleanse: null, hazardWarn: null, hazardStrike: null, hazardHit: null, ccStarted: null, ccEnded: null, ccResisted: null, otPulse: null, otEnded: null, runStarted: null, runEnded: null,
    });
    expect(cueFor({ ...ev(SimEventKind.matchEnded), winner: 1 })?.id).toBe('death');
  });

  it('plays the same samples with the Arcade layers on as without them', () => {
    const plain = fakeCtx();
    const startedPlain: unknown[] = [];
    const src = plain.ctx.createBufferSource.bind(plain.ctx);
    (plain.ctx as { createBufferSource: () => unknown }).createBufferSource = () => {
      const n = src() as unknown as FakeNode;
      n.start = () => { startedPlain.push(n.buffer); };
      return n;
    };
    const a = new AudioManager({ ctx: plain.ctx, buffers: new Map(SOUNDS.map((s) => [s, s])) });
    void a.unlock();
    a.consume(ARCADE_MATCH);
    const layered = setup();
    layered.audio.consume(ARCADE_MATCH);
    expect(layered.started).toEqual(startedPlain);
    expect(startedPlain).toEqual(['damage', 'whoosh', 'victory']);
    layered.dispose();
  });
});

describe('Arcade audio layers', () => {
  it('synthesises every cue into the sfx bus, on top of the samples', () => {
    const s = setup();
    s.audio.consume(ARCADE_MATCH);
    const voices = synthSources(s.nodes);
    expect(voices).toHaveLength(16);
    // Every voice runs source -> filter -> envelope -> the layers' output gain -> the sfx bus.
    const out = s.nodes[OUT];
    expect(out?.outs.has(s.audio.buses.sfx)).toBe(true);
    for (const v of voices) {
      const [filter] = [...v.outs] as FakeNode[];
      const [env] = [...(filter?.outs ?? [])] as FakeNode[];
      expect(filter?.kind).toBe('filter');
      expect(env?.outs.has(out)).toBe(true);
    }
    // Round, fight, thump, super, KO and match stingers: six cues, sixteen layers (the thump has a crack and a body layer, QA r34).
    expect(arcadeAudioState(s.audio)).toMatchObject({ mounted: true, played: 6, voices: 16 });
    s.dispose();
  });

  it('stays silent before the first gesture, while muted and while the tab is hidden', () => {
    for (const opts of [{ unlock: false }, { muted: true }]) {
      const s = setup(opts);
      s.audio.consume(ARCADE_MATCH);
      expect(s.nodes.filter((n) => n.kind === 'osc')).toEqual([]);
      s.dispose();
    }
    const s = setup();
    s.hide(true);
    s.audio.consume(ARCADE_MATCH);
    expect(s.nodes.filter((n) => n.kind === 'osc')).toEqual([]);
    s.hide(false);
    s.audio.consume([ev(SimEventKind.parried, {}, 600)]);
    expect(s.nodes.filter((n) => n.kind === 'osc')).toHaveLength(2);
    s.dispose();
  });

  it('plays the denied buzz for a refused action, silent when muted or hidden, and is gone after teardown', () => {
    const buzz = (s: ReturnType<typeof setup>): number => {
      (s.audio as { refuse?: () => void }).refuse?.();
      return s.nodes.filter((n) => n.kind === 'osc').length;
    };
    const s = setup();
    expect(buzz(s)).toBe(2);
    s.hide(true);
    expect(buzz(s)).toBe(2);
    s.dispose();
    expect((s.audio as { refuse?: () => void }).refuse).toBeUndefined();
    const m = setup({ muted: true });
    expect(buzz(m)).toBe(0);
    m.dispose();
  });

  it('caps the voices: a burst of hits and defence cues never sounds more than MAX_VOICES at once', () => {
    const s = setup();
    const burst: SimEvent[] = [];
    const kinds = [SimEventKind.hitConfirmed, SimEventKind.guarded, SimEventKind.parried, SimEventKind.guardBroken, SimEventKind.dashed, SimEventKind.perfectDodge, SimEventKind.clash, SimEventKind.superStarted];
    for (let i = 0; i < 40; i++) burst.push(ev(kinds[i % kinds.length] ?? SimEventKind.dashed, { strength: 2, combo: 1 + i, weather: 1 + (i % 5) }, 100, i));
    s.audio.consume(burst);
    const state = arcadeAudioState(s.audio);
    expect(state.voices).toBeLessThanOrEqual(MAX_VOICES);
    expect(state.played).toBeLessThan(burst.length);
    expect(synthSources(s.nodes)).toHaveLength(state.voices);
    // Stingers still come through a full pool.
    s.audio.consume([ev(SimEventKind.roundStarted, { round: 2 }, 101)]);
    expect(arcadeAudioState(s.audio).played).toBe(state.played + 1);
    s.dispose();
  });

  it('cuts the music on a KO, then brings it back ducked, then full', () => {
    const s = setup();
    const music = s.audio.buses.music.gain;
    s.audio.consume([ev(SimEventKind.ko, { team: 1, perfect: 0 }, 300)]);
    expect(music.value).toBe(0);
    expect(arcadeAudioState(s.audio).musicCut).toBe(true);
    s.ctx.currentTime = (KO_CUT_MS - 1) / 1000;
    s.audio.consume([]);
    expect(music.value).toBe(0);
    s.ctx.currentTime = (KO_CUT_MS + 1) / 1000;
    s.audio.consume([]);
    expect(music.value).toBe(DUCK_GAIN);
    s.ctx.currentTime = (KO_DUCK_MS + 1) / 1000;
    s.audio.consume([]);
    expect(music.value).toBe(1);
    expect(KO_DUCK_MS).toBe(DUCK_MS);
    s.dispose();
  });

  it('teardown disconnects every node it made and gives the manager back its own consume', () => {
    const s = setup();
    s.audio.consume(ARCADE_MATCH);
    s.audio.consume([ev(SimEventKind.ko, { team: 1 }, 600)]);
    expect(arcadeAudioState(undefined).nodes).toBeGreaterThan(0);
    const before = s.nodes.length;
    s.dispose();
    // Everything after the manager's own gains, except the sampled cues' sources (the manager's, as in Classic).
    const made = s.nodes.slice(OUT).filter((n) => !(n.kind === 'buffer' && typeof n.buffer === 'string'));
    expect(made.length).toBeGreaterThan(20);
    expect(made.filter((n) => n.outs.size > 0)).toEqual([]);
    expect(arcadeAudioState(undefined).nodes).toBe(0);
    expect(arcadeAudioState(s.audio).mounted).toBe(false);
    // The music comes back from the cut at once, and Arcade events make no more synth voices.
    expect(s.audio.buses.music.gain.value).toBe(DUCK_GAIN);
    s.audio.consume([ev(SimEventKind.parried, {}, 900), ev(SimEventKind.damage, {}, 900, 1)]);
    expect(s.nodes.length).toBe(before + 1);
    expect(s.started.at(-1)).toBe('damage');
  });
});

/** Minimal scene events (on, once, off, emit) that count listeners. */
class Emitter {
  private readonly ls: { name: string; fn: () => void }[] = [];
  once(name: string, fn: () => void): this {
    this.ls.push({ name, fn });
    return this;
  }
  off(name: string, fn: () => void): this {
    const i = this.ls.findIndex((l) => l.name === name && l.fn === fn);
    if (i >= 0) this.ls.splice(i, 1);
    return this;
  }
  emit(name: string): void {
    for (const l of this.ls.filter((x) => x.name === name)) {
      this.off(name, l.fn);
      l.fn();
    }
  }
  get count(): number {
    return this.ls.length;
  }
}

describe('reload chime on the sim clock', () => {
  it('stays silent while the audio clock runs on but the sim tick does not (pause, hidden tab)', () => {
    let tick = 100;
    const s = setup({ tick: () => tick });
    s.audio.consume([ev(SimEventKind.elementalCast, { team: 0, element: 1, cleared: 0 }, 100)]);
    const before = arcadeAudioState(s.audio).played;
    s.ctx.currentTime = 40;
    s.audio.consume([]);
    expect(arcadeAudioState(s.audio).played).toBe(before);
    tick = 100 + 1750;
    s.audio.consume([]);
    expect(arcadeAudioState(s.audio).played).toBe(before + 1);
    s.dispose();
  });
});

describe('two players at one screen', () => {
  it('gives Player 2 a reload chime too', () => {
    const chimes = (both: boolean): number => {
      let tick = 100;
      const s = setup({ tick: () => tick, both });
      s.audio.consume([ev(SimEventKind.elementalCast, { team: 1, element: 1, cleared: 0 }, 100)]);
      const before = arcadeAudioState(s.audio).played;
      tick = 100 + 1750;
      s.audio.consume([]);
      const after = arcadeAudioState(s.audio).played;
      s.dispose();
      return after - before;
    };
    expect(chimes(true)).toBe(1);
    expect(chimes(false)).toBe(0);
  });

  it('leaves the low-life heartbeat out, as it cannot say whose life is low', () => {
    vi.stubGlobal('document', { hidden: false });
    const beats = (two: boolean): number => {
      const { ctx } = fakeCtx();
      const held: ArenaAudio = { audio: new AudioManager({ ctx, buffers: new Map() }), dispose: () => undefined };
      void held.audio.unlock();
      const events = new Emitter();
      const arena = { events, audio: held, registry: { get: (k: string) => two && k === LOCAL_TWO_KEY } };
      mountArcadeAudio(arena as unknown as Phaser.Scene & { audio?: ArenaAudio }, held, undefined, () => 0.1);
      held.audio.consume([]);
      const played = arcadeAudioState(held.audio).played;
      events.emit('shutdown');
      return played;
    };
    expect(beats(false)).toBe(1);
    expect(beats(true)).toBe(0);
    vi.unstubAllGlobals();
  });
});

describe('hero voice teardown', () => {
  it('disconnects every node the hero synth made, in-flight voices included', () => {
    const { ctx, nodes } = fakeCtx();
    const audio = new AudioManager({ ctx, buffers: new Map(SOUNDS.map((s) => [s, s])) });
    void audio.unlock();
    const dispose = addArcadeLayer(audio, () => false, undefined, undefined, { ofEntity: () => 'fiara', ofTeam: () => 'fiara' });
    const before = nodes.length;
    audio.consume([ev(SimEventKind.hitConfirmed, { strength: 1, combo: 1, target: 2 }, 120)]);
    expect(nodes.length).toBeGreaterThan(before);
    dispose();
    expect(nodes.length).toBeGreaterThan(OUT);
    for (const n of nodes.slice(OUT)) expect(n.outs.size, n.kind).toBe(0);
  });
});

describe('mountArcadeAudio', () => {
  const arenaWith = (audio: ArenaAudio | undefined) => {
    const events = new Emitter();
    return { arena: { events, audio } as unknown as Phaser.Scene & { audio?: ArenaAudio }, events };
  };

  it('mounts on the Arena audio it was given and comes off on shutdown with no listener left', () => {
    const { ctx } = fakeCtx();
    const held: ArenaAudio = { audio: new AudioManager({ ctx, buffers: new Map() }), dispose: () => undefined };
    const { arena, events } = arenaWith(held);
    mountArcadeAudio(arena, held);
    expect(arcadeAudioState(held.audio).mounted).toBe(true);
    expect(events.count).toBe(2);
    events.emit('shutdown');
    expect(events.count).toBe(0);
    expect(arcadeAudioState(held.audio).mounted).toBe(false);
    expect(arcadeAudioState(undefined).nodes).toBe(0);
  });

  it('does nothing when the Arena no longer holds that audio (a later battle) or has none', () => {
    const { ctx } = fakeCtx();
    const old: ArenaAudio = { audio: new AudioManager({ ctx, buffers: new Map() }), dispose: () => undefined };
    const now: ArenaAudio = { audio: new AudioManager({ ctx, buffers: new Map() }), dispose: () => undefined };
    const { arena, events } = arenaWith(now);
    mountArcadeAudio(arena, old);
    mountArcadeAudio(arena, undefined);
    expect(events.count).toBe(0);
    expect(arcadeAudioState(old.audio).mounted).toBe(false);
    expect(arcadeAudioState(now.audio).mounted).toBe(false);
  });
});


describe('the rising tone of a Super hold', () => {
  const hold = (audio: unknown, p: number | undefined): void => { (audio as RefusalAudio).holdRise?.(p); };
  const oscs = (nodes: readonly FakeNode[]): FakeNode[] => nodes.filter((n) => n.kind === 'osc');
  const pitch = (o: FakeNode): number => o.frequency.events.at(-1)?.[1] ?? 0;

  it('starts one tone, raises its pitch with the fill and stops it on undefined', () => {
    const t = setup();
    hold(t.audio, 0.1);
    const [o] = oscs(t.nodes);
    expect(o?.started).toBe(0);
    const low = pitch(o as FakeNode);
    t.ctx.currentTime = 0.1;
    hold(t.audio, 0.6);
    expect(oscs(t.nodes)).toHaveLength(1);
    expect(pitch(o as FakeNode)).toBeGreaterThan(low);
    hold(t.audio, undefined);
    expect(o?.stopped).toBe(0);
    expect(o?.outs.size).toBe(0);
    t.dispose();
  });

  it('dies by itself when frames stop coming (a hidden tab): the stop is always scheduled just ahead', () => {
    const t = setup();
    hold(t.audio, 0.1);
    t.ctx.currentTime = 0.1;
    hold(t.audio, 0.2);
    expect(oscs(t.nodes)[0]?.stopped).toBeCloseTo(0.3);
    t.ctx.currentTime = 2;
    hold(t.audio, 0.3);
    expect(oscs(t.nodes)).toHaveLength(2);
    t.dispose();
  });

  it('is silent once full, while muted, locked or hidden, and dispose stops a running one', () => {
    for (const t of [setup({ muted: true }), setup({ unlock: false })]) {
      hold(t.audio, 0.5);
      expect(oscs(t.nodes)).toHaveLength(0);
      t.dispose();
    }
    const t = setup();
    t.hide(true);
    hold(t.audio, 0.5);
    t.hide(false);
    hold(t.audio, 1);
    expect(oscs(t.nodes)).toHaveLength(0);
    const nodes = arcadeAudioState(t.audio).nodes;
    hold(t.audio, 0.5);
    t.dispose();
    expect(oscs(t.nodes)[0]?.outs.size).toBe(0);
    expect(oscs(t.nodes)[0]?.stopped).toBe(0);
    expect((t.audio as RefusalAudio).holdRise).toBeUndefined();
    expect(arcadeAudioState(t.audio).nodes).toBeLessThan(nodes);
  });
});
