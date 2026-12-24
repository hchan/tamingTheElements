import {
  characterId, CHARACTERS, createMatch, createRenderView, DEFAULT_SIM_FLAGS, MAGIC_SPELLS, MagicSpell, ROUND_INTRO_TICKS,
  SIM_VERSION, SimEventKind, step, type RenderView,
} from '@core/index';
import type Phaser from 'phaser';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { arcadeAudioState, mountArcadeAudio } from './arcade-audio';
import { ELEMENTAL_READY_TICKS } from './arcade-cues';
import { ev, fakeCtx } from './arcade-audio-testkit';
import { AudioManager } from './audio-manager';

const CAST_AT = 1000;

/** A real 1v1 view after the round intro, the player's hero of `element`. */
function viewOf(element: string, withMagic: boolean): RenderView {
  const hero = CHARACTERS.find((c) => c.element === element)?.id ?? '';
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(hero), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  });
  for (let i = 0; i <= ROUND_INTRO_TICKS; i++) step(world, [0, 0]);
  return createRenderView(world);
}

/** Mounts the layers as the Arcade launch does (the render view is the hero view) on a sim clock the test sets. */
function mount(view: Parameters<typeof mountArcadeAudio>[4]) {
  const { ctx } = fakeCtx();
  const audio = new AudioManager({ ctx, buffers: new Map() });
  void audio.unlock();
  const held = { audio, dispose: () => undefined };
  const events = { once() { return this; }, off() { return this; } };
  const clock = { tick: CAST_AT };
  mountArcadeAudio({ events, audio: held } as unknown as Phaser.Scene & { audio: typeof held }, held,
    undefined, undefined, view, undefined, undefined, undefined, false, false, false, false, () => clock.tick);
  const played = (): number => arcadeAudioState(audio).played;
  /** Feeds one tick's batch at `tick` and returns how many cues it played. */
  const feed = (tick: number, batch: Parameters<AudioManager['consume']>[0] = []): number => {
    const before = played();
    clock.tick = tick;
    audio.consume(batch);
    return played() - before;
  };
  return { feed };
}

const cast = (element: number) => ev(SimEventKind.elementalCast, { team: 0, element, cleared: 0 }, CAST_AT);

describe('reload chime with the lock the sim applies', () => {
  beforeAll(() => { vi.stubGlobal('document', { hidden: false }); });
  afterAll(() => { vi.unstubAllGlobals(); });

  const cases: readonly [string, number, MagicSpell][] = [
    ['fire', 1, MagicSpell.Ember],
    ['water', 2, MagicSpell.Freeze],
    ['earth', 3, MagicSpell.Stoneskin],
    ['air', 4, MagicSpell.Gale],
  ];

  it.each(cases)('%s: due after the magic lock with magic on', (element, kind, spell) => {
    const { feed } = mount(viewOf(element, true));
    const lock = MAGIC_SPELLS[spell].lockTicks;
    feed(CAST_AT, [cast(kind)]);
    expect(feed(CAST_AT + lock - 1)).toBe(0);
    expect(feed(CAST_AT + lock)).toBe(1);
  });

  it.each(cases)('%s: due after the elemental cooldown with magic off', (element, kind) => {
    const { feed } = mount(viewOf(element, false));
    const cooldown = ELEMENTAL_READY_TICKS[kind] ?? 0;
    feed(CAST_AT, [cast(kind)]);
    expect(feed(CAST_AT + cooldown - 1)).toBe(0);
    expect(feed(CAST_AT + cooldown)).toBe(1);
  });

  it('keeps the caster lock when a tag on the cast tick has already changed the active hero', () => {
    let slot = { name: 'Ember', kind: 1, cooldownTicks: 750, readyTick: 0, activeUntil: 0 };
    const { feed } = mount({
      forEachCharacter: () => undefined,
      arcade: () => undefined,
      actionBar: () => ({ elemental: slot }) as unknown as ReturnType<RenderView['actionBar']>,
    });
    feed(CAST_AT - 1);
    slot = { name: 'Tidecall', kind: 2, cooldownTicks: 500, readyTick: 0, activeUntil: 0 };
    feed(CAST_AT, [cast(1)]);
    expect(feed(CAST_AT + 749)).toBe(0);
    expect(feed(CAST_AT + 750)).toBe(1);
  });
});
