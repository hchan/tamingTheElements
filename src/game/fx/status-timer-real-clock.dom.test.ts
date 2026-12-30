import type Phaser from 'phaser';
import { LEGACY_RACES, collectCommands, createMatch, createRenderView, step, type CharacterId } from '@core/index';
import { describe, expect, it, vi } from 'vitest';
import { arcadeBot, arcadeSetup } from '../app/arcade-setup';
import { mountStatusFxView } from './status-fx-view';

// A real match: hit-stop holds the game clock, so the world tick runs ahead of it. Status timers are on the game clock.

const seen = vi.hoisted(() => ({ ring: [] as { now: number; start: number; expire: number }[], loop: [] as number[] }));
vi.mock('phaser', () => ({ default: {} }));
vi.mock('./status-fx', async (load) => {
  const real = await load<typeof import('./status-fx')>();
  return {
    ...real,
    ringFraction: (now: number, start: number, expire: number) => { seen.ring.push({ now, start, expire }); return real.ringFraction(now, start, expire); },
    loopAlpha: (age: number, left: number, reduced: boolean) => { seen.loop.push(left); return real.loopAlpha(age, left, reduced); },
  };
});

function fakeScene(): { scene: Phaser.Scene; draw: () => void } {
  const thing = (): object => { const t: object = new Proxy({}, { get: () => () => t }); return t; };
  const handlers: (() => void)[] = [];
  const events: object = new Proxy({}, { get: (_o, k) => (n: string, f: () => void) => { if (k === 'on' && n === 'postupdate') handlers.push(f); return events; } });
  const load: object = new Proxy({}, { get: (_o, k) => () => k === 'isLoading' ? true : load });
  const scene = { add: { graphics: thing, image: thing }, textures: { exists: () => false }, load, events };
  return { scene: scene as unknown as Phaser.Scene, draw: () => { for (const f of handlers) f(); } };
}

describe('status rings and loops in a real fight', () => {
  it('measure the time left on the sim game clock, not the world tick', () => {
    const wrong: string[] = [];
    let rings = 0;
    let loops = 0;
    let lag = 0;
    for (let i = 0; i < LEGACY_RACES.length && (rings < 200 || loops < 200); i++) {
      const setup = arcadeSetup({ player: LEGACY_RACES[i] as CharacterId, enemy: LEGACY_RACES[(i + 1) % LEGACY_RACES.length] as CharacterId, level: 'hard' }, 7);
      const world = createMatch(setup);
      const view = createRenderView(world);
      const fake = fakeScene();
      mountStatusFxView(fake.scene, view, () => false, () => undefined);
      const bots = [arcadeBot(setup, 0, 2), arcadeBot(setup, 1, 2)] as const;
      for (let tick = 0; tick < 4000; tick++) {
        step(world, collectCommands(world, bots));
        seen.ring.length = 0;
        seen.loop.length = 0;
        fake.draw();
        const clock = view.gameClock?.tick ?? 0;
        lag = Math.max(lag, view.tick - clock);
        const left: number[] = [];
        view.forEachCharacter((c) => { view.forEachStatus(c.id, (s) => left.push(s.expireTick - clock), true); });
        for (const r of seen.ring) {
          rings++;
          if (r.now !== clock) wrong.push(`ring ${String(tick)}: measured at ${String(r.now)}, game clock ${String(clock)}`);
        }
        for (const l of seen.loop) {
          loops++;
          if (!left.includes(l)) wrong.push(`loop ${String(tick)}`);
        }
      }
    }
    expect(lag).toBeGreaterThan(0);
    expect(rings).toBeGreaterThan(0);
    expect(loops).toBeGreaterThan(0);
    expect({ count: wrong.length, first: wrong.slice(0, 3) }).toEqual({ count: 0, first: [] });
  });
});
