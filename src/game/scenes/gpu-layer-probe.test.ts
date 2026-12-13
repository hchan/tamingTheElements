import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { mountGpuLayerProbe } from './gpu-layer-probe';

interface Member { x: number; y: { base: number; amplitude: number; duration: number; delay: number; loop: boolean }; alpha: number; scaleY: number }

function fakeScene(texExists = false) {
  const members: Member[] = [];
  const ctx = { fillStyle: '', fillRect: vi.fn() };
  const tex = { getContext: () => ctx, refresh: vi.fn() };
  const layer = { setDepth: vi.fn(), addMember: (m: Member) => members.push(m), setVisible: vi.fn(), destroy: vi.fn() };
  const textures = {
    exists: vi.fn(() => texExists),
    createCanvas: vi.fn(() => tex),
    get: vi.fn((k: string) => ({ key: k })),
  };
  const scene = { textures, add: { spriteGPULayer: vi.fn(() => layer) } };
  return { scene: scene as unknown as Phaser.Scene, members, layer, textures, tex, ctx, add: scene.add };
}

describe('mountGpuLayerProbe', () => {
  it('adds exactly `count` members and exposes count', () => {
    const f = fakeScene();
    const probe = mountGpuLayerProbe(f.scene, 25);
    expect(probe.count).toBe(25);
    expect(f.members).toHaveLength(25);
    expect(f.add.spriteGPULayer).toHaveBeenCalledWith({ key: 'gpu-layer-probe-streak' }, 25);
    expect(f.layer.setDepth).toHaveBeenCalledWith(1000);
  });

  it('members stay in range and loop on the GPU', () => {
    const f = fakeScene();
    mountGpuLayerProbe(f.scene, 50);
    expect(f.members).toHaveLength(50);
    for (const m of f.members) {
      expect(m.x).toBeGreaterThanOrEqual(0);
      expect(m.x).toBeLessThan(1280);
      expect(m.y.base).toBe(-20);
      expect(m.y.amplitude).toBe(760);
      expect(m.y.loop).toBe(true);
      expect(m.y.duration).toBeGreaterThanOrEqual(700);
      expect(m.y.duration).toBeLessThan(1300);
      expect(m.y.delay).toBeLessThan(m.y.duration);
      expect(m.alpha).toBeGreaterThanOrEqual(0.35);
      expect(m.alpha).toBeLessThan(0.75);
      expect(m.scaleY).toBeGreaterThanOrEqual(1);
      expect(m.scaleY).toBeLessThan(2);
    }
  });

  it('layout is deterministic across mounts', () => {
    const a = fakeScene();
    const b = fakeScene();
    mountGpuLayerProbe(a.scene, 10);
    mountGpuLayerProbe(b.scene, 10);
    expect(a.members).toEqual(b.members);
  });

  it('creates the streak texture once, skips when it exists', () => {
    const a = fakeScene(false);
    mountGpuLayerProbe(a.scene, 1);
    expect(a.textures.createCanvas).toHaveBeenCalledWith('gpu-layer-probe-streak', 4, 16);
    expect(a.ctx.fillRect).toHaveBeenCalledWith(1, 0, 2, 16);
    expect(a.tex.refresh).toHaveBeenCalled();
    const b = fakeScene(true);
    mountGpuLayerProbe(b.scene, 1);
    expect(b.textures.createCanvas).not.toHaveBeenCalled();
  });

  it('handle forwards setVisible and destroy to the layer', () => {
    const f = fakeScene();
    const probe = mountGpuLayerProbe(f.scene, 1);
    probe.setVisible(false);
    expect(f.layer.setVisible).toHaveBeenCalledWith(false);
    probe.destroy();
    expect(f.layer.destroy).toHaveBeenCalledTimes(1);
  });
});
