import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { createShockLayer, shockSeek, shockState } from './shock-view';

// Moved from tests/e2e/ko-fx-shot.spec.ts (wash/split/ring state walk) and tests/e2e/manual-fx-age.spec.ts (pops hold while paused, age out once unpaused).
vi.mock('./chromatic-filter-impl', () => ({ addChromaticSplit: () => ({ amount: 0, active: false }) }));

type Handler = (...a: unknown[]) => void;

function fakeScene(): { scene: Phaser.Scene; frame: (delta: number) => void; filter: { active: boolean; sat: number[] } } {
  const handlers = new Map<string, Handler[]>();
  const text = (): unknown => {
    const t: Record<string, unknown> = { text: '', visible: true, x: 0, y: 0, alpha: 1, displayWidth: 60, displayHeight: 40, originX: 0.5, originY: 0.5 };
    const chain: unknown = new Proxy(t, {
      get: (o, k: string) => (k in o ? o[k] : (...a: unknown[]) => {
        if (k === 'setText') o['text'] = a[0];
        if (k === 'setVisible') o['visible'] = a[0];
        return chain;
      }),
    });
    return chain;
  };
  const filter = { active: false, sat: [] as number[], colorMatrix: { reset: () => undefined, saturate: (s: number) => { filter.sat.push(s); } } };
  const gfx: unknown = new Proxy({}, { get: () => () => gfx });
  const scene = {
    add: { text, graphics: () => gfx },
    cameras: { main: { filters: { external: { addColorMatrix: () => filter } } } },
    registry: { get: () => undefined, set: () => undefined, remove: () => undefined },
    events: {
      on: (e: string, f: Handler) => { handlers.set(e, [...(handlers.get(e) ?? []), f]); },
      once: (e: string, f: Handler) => { handlers.set(e, [...(handlers.get(e) ?? []), f]); },
      off: (e: string, f: Handler) => { handlers.set(e, (handlers.get(e) ?? []).filter((h) => h !== f)); },
    },
    scale: { width: 1280 },
  } as unknown as Phaser.Scene;
  return { scene, frame: (d) => { for (const f of [...(handlers.get('update') ?? [])]) f(0, d); }, filter };
}

describe('KO wash and split on the shock layer', () => {
  it('starts at age 0, peaks at 200 ms, and the split is gone by 400 ms', async () => {
    const { scene, filter } = fakeScene();
    const layer = createShockLayer(scene, () => false);
    expect(shockState(scene)?.washAge).toBe(-1);
    layer.wash();
    expect(shockState(scene)?.washAge).toBe(0);
    expect(filter.active).toBe(true);
    await vi.waitFor(() => { shockSeek(scene, 40); expect(shockState(scene)?.split).toBeGreaterThan(0.002); });
    shockSeek(scene, 200);
    expect(shockState(scene)?.wash).toBeGreaterThan(0.3);
    shockSeek(scene, 400);
    expect(shockState(scene)?.split).toBe(0);
    shockSeek(scene, 1200);
    expect(shockState(scene)?.washAge).toBe(-1);
    expect(filter.active).toBe(false);
  });

  it('cancelWash takes the wash and split off at once (a K.O. a rollback took back)', async () => {
    const { scene, frame, filter } = fakeScene();
    const layer = createShockLayer(scene, () => false);
    layer.wash();
    await vi.waitFor(() => { shockSeek(scene, 40); expect(shockState(scene)?.split).toBeGreaterThan(0.002); });
    layer.cancelWash();
    expect(shockState(scene)).toMatchObject({ washAge: -1, wash: 0, split: 0 });
    expect(filter.active).toBe(false);
    frame(16);
    expect(shockState(scene)?.washAge).toBe(-1);
  });

  it('a KO ring is live until it ages out', () => {
    const { scene } = fakeScene();
    const layer = createShockLayer(scene, () => false);
    layer.ring(300, 300, 0xff0000, 4);
    expect(shockState(scene)?.rings).toBe(1);
    shockSeek(scene, 5000);
    expect(shockState(scene)?.rings).toBe(0);
  });
});

describe('white pop holds while the sim is paused', () => {
  it('stays live over 10 frames when paused, then ages out within 640 ms of unpaused frames', () => {
    const { scene, frame } = fakeScene();
    let paused = true;
    const layer = createShockLayer(scene, () => paused);
    layer.pop(400, 300, 12, 40);
    expect(shockState(scene)?.pops).toBe(1);
    for (let i = 0; i < 10; i++) frame(16.7);
    expect(shockState(scene)?.pops).toBe(1);
    paused = false;
    for (let i = 0; i < 37; i++) frame(16.7); // 37 x 16.7 = 618 ms < 640
    expect(shockState(scene)?.pops).toBe(1);
    for (let i = 0; i < 3; i++) frame(16.7); // 40 x 16.7 = 668 ms >= 640
    expect(shockState(scene)?.pops).toBe(0);
  });
});
