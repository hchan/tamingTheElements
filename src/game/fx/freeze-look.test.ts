import {
  characterId, Cmd, createMatch, createRenderView, DEFAULT_SIM_FLAGS, FREEZE_TICKS, ROUND_INTRO_TICKS, SIM_VERSION, SimEventKind, SnagEvent, step,
  type SimEvent, type SimWorld,
} from '@core/index';
import type Phaser from 'phaser';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { arcadeAudioState, mountArcadeAudio } from '../audio/arcade-audio';
import { fakeCtx } from '../audio/arcade-audio-testkit';
import { AudioManager } from '../audio/audio-manager';
import { BREAK_COLOR, CHIP_SPARKS, DefenceFx, FREED_WORD, FREEZE_WORD, ICE_COLOR, ROOTED_WORD, ROPE_COLOR, SPARK_TICKS, type DefenceSink } from './defence-fx';
import { ev, mount, state } from './defence-view-rig';

/** Freeze (water's Element with magic on) must not look or sound like a Snag rope; a real Snag keeps both. Real sim casts. */

const hex = (c: number): string => c.toString(16);
const snags = (batch: readonly SimEvent[]): SimEvent[] => batch.filter((e) => e.kind === SimEventKind.snag);

/** A match past the round intro (magic pools refilled), Curomo (water, holds Snag) next to Pax (entity 1). */
function duel(withMagic: boolean): SimWorld {
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('curomo'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  });
  for (let i = 0; i < ROUND_INTRO_TICKS + 600; i++) step(world, [0, 0]);
  const s = world.state;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = 450; s.y[1] = 300; s.dir[1] = 4;
  return world;
}

/** Steps with `first` pressed, then idle, until a batch holds a snag event (at most `ticks`). */
function untilSnag(world: SimWorld, first: readonly [number, number], ticks: number): SimEvent[] {
  for (let i = 0; i < ticks; i++) {
    const batch = [...step(world, i === 0 ? [...first] : [0, 0])];
    if (snags(batch).length > 0) return batch;
  }
  throw new Error('no snag event');
}

const freezeCast = (world: SimWorld): SimEvent[] => untilSnag(world, [Cmd.elemental, 0], 1);
const ropeCast = (world: SimWorld): SimEvent[] => untilSnag(world, [Cmd.secondary, 0], 120);
const expiry = (world: SimWorld): SimEvent[] => untilSnag(world, [0, 0], FREEZE_TICKS * 4);
/** The frozen or roped foe Cleanses, which frees the root (`snag` freed). A rope's hit stuns first, so wait that out. */
const cleanse = (world: SimWorld, wait = 0): SimEvent[] => {
  for (let i = 0; i < wait; i++) step(world, [0, 0]);
  return untilSnag(world, [0, Cmd.cleanse], 1);
};
const ROPE_WAIT = 30;

/** The defence effects of `batches`, in order, with magic on or off. */
function effects(magic: boolean, batches: readonly (readonly SimEvent[])[], reduced = false): string[] {
  const log: string[] = [];
  const sink: DefenceSink = {
    ghosts: () => log.push('ghosts'),
    sparks: (id, n, c, ticks) => log.push(`sparks${String(id)}x${String(n)}:${hex(c)}/${String(ticks)}`),
    ring: (id, c, flat) => log.push(`ring${String(id)}:${hex(c)}${flat ? 'r' : ''}`),
    flash: () => log.push('flash'),
    pop: (id, word, c, flat) => log.push(`pop${String(id)}:${word}:${hex(c)}${flat ? 'r' : ''}`),
    say: (line) => log.push(`say:${line.text}`),
  };
  const fx = new DefenceFx(sink, { reducedMotion: () => reduced, teamOf: (id) => id, magic: () => magic });
  for (const b of batches) fx.consume(b.filter((e) => e.kind === SimEventKind.snag || e.kind === SimEventKind.elementalCast));
  return log;
}

const icy = (flat = ''): string[] => [`ring1:${hex(ICE_COLOR)}${flat}`, `pop1:${FREEZE_WORD}:${hex(ICE_COLOR)}${flat}`];
const ROPED = [`ring1:${hex(ROPE_COLOR)}`, `pop1:${ROOTED_WORD}:${hex(ROPE_COLOR)}`, 'say:Enemy rooted.'];
const FREED = [`sparks1x${String(CHIP_SPARKS)}:${hex(BREAK_COLOR)}/${String(SPARK_TICKS)}`, `pop1:${FREED_WORD}:${hex(BREAK_COLOR)}`];

describe('Freeze look: ring, pop word and end', () => {
  it('rings and pops FREEZE in ice, and a Cleanse that ends it shows no rope break', () => {
    const world = duel(true);
    const cast = freezeCast(world);
    const freed = cleanse(world);
    expect(snags(freed).map((e) => e['reason'])).toEqual([SnagEvent.freed]);
    expect(effects(true, [cast, freed])).toEqual(icy());
  });

  it('is the same still ring and word with reduced motion, and shows nothing when it runs out', () => {
    const world = duel(true);
    const cast = freezeCast(world);
    const over = expiry(world);
    expect(snags(over).map((e) => e['reason'])).toEqual([SnagEvent.expired]);
    expect(effects(true, [cast, over], true)).toEqual(icy('r'));
  });

  it('keeps the rope ring, ROOTED and the FREE pop for a real Snag with magic on', () => {
    const world = duel(true);
    const cast = ropeCast(world);
    expect(effects(true, [cast, cleanse(world, ROPE_WAIT)])).toEqual([...ROPED, ...FREED]);
  });

  it('leaves a Snag unchanged with magic off', () => {
    const world = duel(false);
    const cast = ropeCast(world);
    expect(effects(false, [cast, cleanse(world, ROPE_WAIT)])).toEqual([...ROPED, ...FREED]);
  });

  it('is a rope again for a Snag after a Freeze', () => {
    const world = duel(true);
    const cast = freezeCast(world);
    const over = expiry(world);
    const later = (over[0]?.tick ?? 0) + 500;
    const rope = [ev(SimEventKind.snag, later, 0, { id: 1, reason: SnagEvent.rooted })];
    const freed = [ev(SimEventKind.snag, later + 10, 0, { id: 1, reason: SnagEvent.freed })];
    expect(effects(true, [cast, over, rope, freed])).toEqual([...icy(), ...ROPED, ...FREED]);
  });
});

describe('Freeze look: what is drawn on the rooted fighter', () => {
  /** The view fed one real root cast, its victim marked rooted. */
  function rooted(magic: boolean, batch: readonly SimEvent[], reduced = false): ReturnType<typeof mount> {
    const m = mount(reduced);
    if (magic) Object.assign(m.view, { magicCleanse: { lockTicks: 100, gameTick: 100 } });
    m.rooted[1] = true;
    m.feed(batch[0]?.tick ?? 0, [...batch]);
    m.frame();
    return m;
  }

  for (const reduced of [false, true]) {
    it(`draws frost and no rope for a Freeze${reduced ? ' with reduced motion' : ''}`, () => {
      const m = rooted(true, freezeCast(duel(true)), reduced);
      expect(state(m.scene)).toMatchObject({ frosts: 1, roots: 0, rootBack: 0, rootFront: 0, pops: [FREEZE_WORD] });
    });
  }

  it('draws the rope and no frost for a Snag, with magic on or off', () => {
    for (const magic of [true, false]) {
      const st = state(rooted(magic, ropeCast(duel(magic)), true).scene);
      expect(st, String(magic)).toMatchObject({ frosts: 0, roots: 1, pops: [ROOTED_WORD] });
      expect(st.rootBack).toBeGreaterThan(0);
    }
  });

  it('drops the frost when the root ends', () => {
    const m = rooted(true, freezeCast(duel(true)));
    m.rooted[1] = false;
    m.frame();
    expect(state(m.scene)).toMatchObject({ frosts: 0, roots: 0 });
  });
});

describe('Freeze look: sound', () => {
  beforeAll(() => { vi.stubGlobal('document', { hidden: false }); });

  /** The Arcade audio layers on the world's view, as the launch mounts them; returns the cues one batch plays. */
  function mountAudio(world: SimWorld): (batch: readonly SimEvent[]) => number {
    const { ctx } = fakeCtx();
    const audio = new AudioManager({ ctx, buffers: new Map() });
    void audio.unlock();
    const events = { once() { return this; }, off() { return this; } };
    const held = { audio, dispose: () => undefined };
    mountArcadeAudio({ events, audio: held } as unknown as Phaser.Scene & { audio: typeof held }, held, undefined, undefined, createRenderView(world));
    return (batch) => {
      const before = arcadeAudioState(audio).played;
      ctx.currentTime += 1; // past the gap between two plays of one cue
      audio.consume(batch);
      return arcadeAudioState(audio).played - before;
    };
  }

  it('plays only the cast cue for a Freeze, and no rope sound when a Cleanse ends it', () => {
    const world = duel(true);
    const play = mountAudio(world);
    const cast = freezeCast(world).filter((e) => e.kind === SimEventKind.elementalCast || e.kind === SimEventKind.snag);
    expect(cast.map((e) => e.kind)).toEqual([SimEventKind.snag, SimEventKind.elementalCast]);
    expect(play(cast)).toBe(1);
    expect(play(snags(cleanse(world)))).toBe(0);
  });

  it('keeps the rope sound on a real Snag, at the root and the break, with magic on or off', () => {
    for (const magic of [true, false]) {
      const world = duel(magic);
      const play = mountAudio(world);
      expect(play(snags(ropeCast(world))), String(magic)).toBe(1);
      expect(play(snags(cleanse(world, ROPE_WAIT))), String(magic)).toBe(1);
    }
  });
});
