import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { mountStageNoise, NOISE_DEPTH, STAGE_NOISE } from './stage-noise';

interface Rec { flow: number; visible: boolean; alpha: number; endAlpha: number; depth: number; destroyed: boolean }

const configs: { noiseCells: number[] }[] = [];

function fakeScene(type = 2, withFactory = true, throws = false): { scene: Phaser.Scene; made: Rec[] } {
  const made: Rec[] = [];
  const noisesimplex2d = (config: { noiseCells: number[] }): unknown => {
    configs.push(config);
    if (throws) throw new Error('no shader');
    const r: Rec = { flow: 0, visible: false, alpha: 1, endAlpha: 1, depth: 0, destroyed: false };
    made.push(r);
    const self: Record<string, unknown> = {};
    Object.defineProperty(self, 'noiseFlow', { get: () => r.flow, set: (v: number) => { r.flow = v; } });
    self.setOrigin = () => self;
    // A Phaser Shader has no alpha: setAlpha is a NOOP, so only the alpha in the noise colours dims the layer.
    self.setNoiseColor = (a: number[], b: number[]) => ((r.alpha = a[3] ?? 1), (r.endAlpha = b[3] ?? 1), self);
    self.setDepth = (d: number) => ((r.depth = d), self);
    self.setVisible = (v: boolean) => ((r.visible = v), self);
    self.setAlpha = () => self;
    self.destroy = () => { r.destroyed = true; };
    return self;
  };
  const scene = { sys: { game: { renderer: { type } } }, add: withFactory ? { noisesimplex2d } : {} };
  return { scene: scene as unknown as Phaser.Scene, made };
}

describe('stage-noise', () => {
  it('pins alpha and flow speed per element', () => {
    expect(STAGE_NOISE.map((s) => [s.alpha, s.speed])).toEqual([[0.16, 0.06], [0.14, 0.04], [0.12, 0.01], [0.1, 0.08]]);
    for (const s of STAGE_NOISE) {
      expect(s.alpha).toBeLessThanOrEqual(0.2); // dim
      expect(s.speed).toBeLessThanOrEqual(0.1); // slow
    }
  });

  it('draws each element dim, scaled by the stage fade, behind the glow', () => {
    STAGE_NOISE.forEach((s, i) => {
      const { scene, made } = fakeScene();
      const n = mountStageNoise(scene, 1280, 720);
      n.update(i + 1, 0.5, 10_000, false);
      expect(made).toHaveLength(1);
      expect(made[0]?.depth).toBe(NOISE_DEPTH);
      expect(made[0]?.visible).toBe(true);
      expect(made[0]?.alpha).toBeCloseTo(s.alpha * 0.5); // arena-decor-layer-not-rendered: an opaque layer hid the floor, tiles and decor
      expect(made[0]?.endAlpha).toBeCloseTo(s.alpha * 0.5);
      expect(made[0]?.flow).toBeCloseTo(10 * s.speed);
    });
  });

  it('keeps the grain size when the layer reaches below the arena', () => {
    const { scene } = fakeScene();
    mountStageNoise(scene, 1920, 900).update(1, 1, 0, false);
    expect(configs.at(-1)?.noiseCells).toEqual([6, 5]);
  });

  it('holds still under reduced motion and swaps the object when the stage changes', () => {
    const { scene, made } = fakeScene();
    const n = mountStageNoise(scene, 1280, 720);
    n.update(1, 1, 5000, false);
    const f = n.probe().flow;
    n.update(1, 1, 9000, true);
    expect(n.probe().flow).toBe(f);
    n.update(1, 1, 9000, false);
    expect(n.probe().flow).toBeGreaterThan(f);
    n.update(2, 1, 9000, false);
    expect(made[0]?.destroyed).toBe(true);
    expect(made).toHaveLength(2);
    n.update(0, 1, 9000, false);
    expect(n.probe().visible).toBe(false);
  });

  it('is skipped cleanly without WebGL, without the factory, or when it throws', () => {
    for (const [type, fac, thr] of [[1, true, false], [2, false, false], [2, true, true]] as const) {
      const { scene, made } = fakeScene(type, fac, thr);
      const n = mountStageNoise(scene, 1280, 720);
      expect(() => { n.update(1, 1, 1000, false); n.update(1, 1, 2000, false); }).not.toThrow();
      expect(made.filter((m) => m.visible)).toHaveLength(0);
      expect(n.probe().visible).toBe(false);
      n.destroy();
    }
  });

  it('logs once at debug level when the factory throws, then stays off without retrying', () => {
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    try {
      const { scene } = fakeScene(2, true, true);
      const n = mountStageNoise(scene, 1280, 720);
      n.update(1, 1, 1000, false);
      n.update(1, 1, 2000, false);
      expect(debug).toHaveBeenCalledTimes(1);
      expect(debug.mock.calls[0]?.[0]).toBe('stage noise unavailable');
      expect(n.probe().made).toBe(false);
      n.destroy();
    } finally {
      debug.mockRestore();
    }
  });
});
