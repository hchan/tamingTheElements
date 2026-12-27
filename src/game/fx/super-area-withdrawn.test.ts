import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { SimEventKind, type RenderCharacter, type RenderView, type SimEvent } from '@core/index';
import { rollbackPlayOnce } from '../net/withdrawn';
import { mountSuperAreaView } from './super-area-view';
import { Emitter } from './terrain-view-testkit';

vi.mock('./super-area-art', () => ({ createSuperAreaArt: () => ({ want: () => undefined, warm: () => undefined, texture: () => undefined }) }));

const caster = { id: 3, x: 300, y: 400, w: 80, h: 80, dir: 0, element: 'fire', sprite: 'fiara' } as unknown as RenderCharacter;
const cast = { tick: 100, sourceId: 3, kind: SimEventKind.superStarted, seq: 1, superId: 0, caster: 3 } as SimEvent;

function harness() {
  const clock = { tick: 10 };
  const view = { gameClock: clock, forEachCharacter: (fn: (c: RenderCharacter) => void) => { fn(caster); } } as unknown as RenderView;
  let drawn = 0;
  const g: unknown = new Proxy({}, {
    get: (_t, name: string) => () => {
      if (name === 'clear') drawn = 0;
      else drawn++;
      return g;
    },
  });
  const events = new Emitter();
  const scene = { events, add: { graphics: () => g } } as unknown as Phaser.Scene;
  const areas = mountSuperAreaView(scene, view, () => ({ reduceMotion: false, highContrast: false }));
  const once = rollbackPlayOnce(scene, () => undefined);
  /** One online step; true when a damage area is drawn after it. */
  const step = (list: SimEvent[] = [], retracted: SimEvent[] = []): boolean => {
    areas.consume(once.fresh(list, retracted));
    clock.tick++;
    areas.consume([]);
    areas.frame();
    return drawn > 0;
  };
  return { step, areas, events };
}

describe('a super area whose cast an online rollback takes back', () => {
  it('comes down at once, and is drawn again if the super returns', () => {
    const { step } = harness();
    expect(step([cast])).toBe(true);
    expect(step([], [cast])).toBe(false);
    expect(step([cast])).toBe(true);
  });

  it('stays up when the same super only moves to another tick', () => {
    const { step } = harness();
    step([cast]);
    expect(step([{ ...cast, tick: 104 }], [cast])).toBe(true);
  });

  it('stops listening with the view', () => {
    const { areas, events } = harness();
    const before = events.count;
    areas.destroy();
    expect(events.count).toBe(before - 1);
  });
});
