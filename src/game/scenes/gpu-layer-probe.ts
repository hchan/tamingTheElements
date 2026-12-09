import type Phaser from 'phaser';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../boot/viewport';

/**
 * Test-only probe (phaser4-effects step 2): a SpriteGPULayer "rain" of `count` streaks, all animated on the GPU
 * (Linear fall, looping). Mounted only from the dev/test `__TTE__.gpuLayer` hook; no production code path.
 * Returns a handle to show/hide or destroy the layer so e2e can compare frame cost with and without it.
 */
export interface GpuLayerProbe {
  readonly count: number;
  setVisible(v: boolean): void;
  destroy(): void;
}

const TEX = 'gpu-layer-probe-streak';
const W = LOGICAL_WIDTH;
const H = LOGICAL_HEIGHT;

/** Small deterministic LCG so the probe layout is stable (not sim code). */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function mountGpuLayerProbe(scene: Phaser.Scene, count: number): GpuLayerProbe {
  if (!scene.textures.exists(TEX)) {
    const tex = scene.textures.createCanvas(TEX, 4, 16);
    const ctx = tex?.getContext();
    if (ctx) {
      ctx.fillStyle = '#cfe8ff';
      ctx.fillRect(1, 0, 2, 16);
      tex?.refresh();
    }
  }
  const layer = scene.add.spriteGPULayer(scene.textures.get(TEX), count);
  layer.setDepth(1000);
  const rnd = lcg(12345);
  for (let i = 0; i < count; i++) {
    const dur = 700 + Math.floor(rnd() * 600);
    layer.addMember({
      x: Math.floor(rnd() * W),
      y: { base: -20, amplitude: H + 40, duration: dur, ease: 'Linear', loop: true, yoyo: false, delay: Math.floor(rnd() * dur) },
      alpha: 0.35 + rnd() * 0.4,
      scaleY: 1 + rnd(),
    });
  }
  return {
    count,
    setVisible: (v) => { layer.setVisible(v); },
    destroy: () => { layer.destroy(); },
  };
}
