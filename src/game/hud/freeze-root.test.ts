import {
  characterId, Cmd, createMatch, createRenderView, DEFAULT_SIM_FLAGS, FREEZE_TICKS, ROUND_INTRO_TICKS, SIM_VERSION, SimEventKind, SnagEvent, SNAG_ROOT_TICKS, step,
  type RenderView, type SimEvent, type SimWorld,
} from '@core/index';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../audio/sfx', () => ({ playSfx: vi.fn() }));
vi.mock('../scenes/Hud', () => ({ HUD_SCENE: 'Hud' }));
vi.mock('phaser', () => ({ default: {} }));

import { feedCleanse } from '../scenes/arena-feeds';
import { FreezeRoots, freezeRootsOf } from './freeze-root';
import { collectStatusChips } from './status-icons';

/** A real 1v1 match past the round intro, the water hero (team 0) close enough to its foe (entity 1) to Freeze it. */
function duel(withMagic: boolean): { world: SimWorld; view: RenderView } {
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('curomo'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  });
  for (let i = 0; i < ROUND_INTRO_TICKS + 600; i++) step(world, [0, 0]); // the magic pool refills to a Freeze
  world.state.x[0] = 300; world.state.y[0] = 300; world.state.x[1] = 500; world.state.y[1] = 300;
  return { world, view: createRenderView(world) };
}

/** The foe's root chip as the HUD draws it. */
const rootChip = (view: RenderView): ReturnType<typeof collectStatusChips>[number] | undefined =>
  collectStatusChips(view, 1, 1, 'earth', 0).find((c) => c.key === 'root');

/** A view whose hero is half way through a rope root, with the match's magic field as given. */
const ropeRooted = (magicCleanse: RenderView['magicCleanse']): RenderView => ({
  tick: 0,
  magicCleanse,
  forEachStatus: () => undefined,
  actionBar: () => ({ tick: 0 }),
  arcade: () => ({
    rooted: () => true, rootLeft: () => SNAG_ROOT_TICKS / 2, rootImmuneLeft: () => 0, stunned: () => false, stunLeft: () => 0,
    mireLeft: () => 0, guarding: () => false, invulnerable: () => false, weather: 0, weatherLeft: 0,
  }),
}) as unknown as RenderView;

const snag = (reason: number, seq = 0): SimEvent => ({ tick: 5, sourceId: 0, kind: SimEventKind.snag, seq, id: 1, reason });
const cast = (element: number, seq = 1, sourceId = 0): SimEvent => ({ tick: 5, sourceId, kind: SimEventKind.elementalCast, seq, element, team: 0, cleared: 0 });

describe('a Freeze root on the status chips', () => {
  it('reads FREEZE, with the meter over the Freeze length, fed by the arena tick feed', () => {
    const { world, view } = duel(true);
    const events = step(world, [Cmd.elemental, 0]);
    expect(events.filter((e) => e.kind === SimEventKind.elementalCast)).toHaveLength(1);
    feedCleanse(view, events, false, undefined, undefined);
    expect(rootChip(view)).toMatchObject({ label: 'FREEZE', hostile: true, remaining: (FREEZE_TICKS - 1) / FREEZE_TICKS }); // drawn one tick after the cast
    for (let i = 0; i < FREEZE_TICKS / 2; i++) feedCleanse(view, step(world, [0, 0]), false, undefined, undefined);
    expect(rootChip(view)).toMatchObject({ label: 'FREEZE', remaining: (FREEZE_TICKS / 2 - 1) / FREEZE_TICKS });
  });

  it('leaves a Snag root SNAGGED on the Snag length, with magic on or off', () => {
    for (const magicCleanse of [{ lockTicks: 1, gameTick: 0 }, undefined]) {
      const view = ropeRooted(magicCleanse);
      freezeRootsOf(view).consume([snag(SnagEvent.rooted)]);
      expect(rootChip(view), String(magicCleanse !== undefined)).toMatchObject({ label: 'SNAGGED', remaining: 0.5 });
    }
  });

  it('with magic off a water cast beside a rope root is a self Cleanse, so the chip stays SNAGGED', () => {
    const off = new FreezeRoots(() => false);
    off.consume([snag(SnagEvent.rooted), cast(2)]);
    expect(off.has(1)).toBe(false);
  });

  it('takes only the water cast that follows the root from the same caster', () => {
    const on = new FreezeRoots(() => true);
    for (const events of [[snag(SnagEvent.rooted)], [snag(SnagEvent.rooted), cast(1)], [snag(SnagEvent.rooted), cast(2, 2)], [snag(SnagEvent.rooted), cast(2, 1, 3)]]) {
      on.consume(events);
      expect(on.has(1), JSON.stringify(events)).toBe(false);
    }
    on.consume([snag(SnagEvent.rooted), cast(2)]);
    expect(on.has(1)).toBe(true);
  });

  it('forgets the Freeze when that root ends or a rope takes over, not when a guard wastes a rope', () => {
    const on = new FreezeRoots(() => true);
    for (const reason of [SnagEvent.freed, SnagEvent.expired, SnagEvent.rooted]) {
      on.consume([snag(SnagEvent.rooted), cast(2)]);
      on.consume([snag(SnagEvent.guarded)]);
      expect(on.has(1)).toBe(true);
      on.consume([snag(reason)]);
      expect(on.has(1), String(reason)).toBe(false);
    }
  });
});
