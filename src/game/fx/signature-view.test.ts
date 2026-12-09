import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { SIGNATURE_MS, createSignatureLayer, easeOut, hasSignature, signatureAlpha, signatureT } from './signature-view';

describe('signature-view helpers', () => {
  it('has a signature for every element but water', () => {
    expect(['fire', 'earth', 'air', 'void'].every((e) => hasSignature(e as never))).toBe(true);
    expect(hasSignature('water')).toBe(false);
    expect(hasSignature(undefined)).toBe(false);
  });
  it('maps age to progress and ends the burst', () => {
    expect(signatureT(0)).toBe(0);
    expect(signatureT(SIGNATURE_MS / 2)).toBeCloseTo(0.5);
    expect(signatureT(SIGNATURE_MS)).toBe(-1);
    expect(signatureT(-1)).toBe(-1);
  });
  it('holds solid then fades to zero', () => {
    expect(signatureAlpha(0.2)).toBe(1);
    expect(signatureAlpha(0.99)).toBeLessThan(0.05);
    expect(signatureAlpha(1)).toBe(0);
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
  });
});

describe('createSignatureLayer (stub scene)', () => {
  type Fn = (...a: number[]) => void;
  function stub() {
    const handlers = new Map<string, Fn[]>();
    const calls = { clear: 0, draws: 0, created: 0 };
    const g: Record<string, unknown> = {};
    for (const m of ['lineStyle', 'fillStyle', 'beginPath', 'strokePath']) g[m] = () => g;
    for (const m of ['strokeCircle', 'fillCircle', 'fillTriangle', 'strokeEllipse', 'fillEllipse', 'arc']) {
      g[m] = () => {
        calls.draws++;
        return g;
      };
    }
    g.clear = () => {
      calls.clear++;
      return g;
    };
    g.setDepth = () => g;
    const scene = {
      events: {
        on: (e: string, f: Fn) => handlers.set(e, [...(handlers.get(e) ?? []), f]),
        once: (e: string, f: Fn) => handlers.set(e, [...(handlers.get(e) ?? []), f]),
        off: (e: string, f: Fn) => handlers.set(e, (handlers.get(e) ?? []).filter((h) => h !== f)),
      },
      add: {
        graphics: () => {
          calls.created++;
          return g;
        },
      },
    };
    const update = (dt: number): void => { (handlers.get('update') ?? []).slice().forEach((h) => { h(0, dt); }); };
    return { scene: scene as unknown as Phaser.Scene, calls, handlers, update };
  }

  it('does nothing on update with no bursts', () => {
    const s = stub();
    const layer = createSignatureLayer(s.scene, () => false);
    s.update(16);
    expect(layer.live()).toBe(0);
    expect(s.calls).toEqual({ clear: 0, draws: 0, created: 0 });
  });

  it('ignores water, and draws a burst immediately with one clear', () => {
    const s = stub();
    const layer = createSignatureLayer(s.scene, () => false);
    layer.burst(0, 0, 10, 'water');
    expect(layer.live()).toBe(0);
    expect(s.calls.created).toBe(0);
    layer.burst(0, 0, 10, 'void');
    expect(layer.live()).toBe(1);
    expect(s.calls.created).toBe(1);
    expect(s.calls.clear).toBe(1);
    // void: 2 rings + 2 discs + 8 shards
    expect(s.calls.draws).toBe(12);
    expect(s.handlers.get('update')).toHaveLength(1);
  });

  it('redraws on update, then ends: clears, empties and detaches', () => {
    const s = stub();
    const layer = createSignatureLayer(s.scene, () => false);
    layer.burst(0, 0, 10, 'void');
    const d = s.calls.draws;
    s.update(100);
    expect(s.calls.draws).toBe(2 * d);
    expect(layer.live()).toBe(1);
    s.update(SIGNATURE_MS);
    expect(layer.live()).toBe(0);
    expect(s.calls.draws).toBe(2 * d);
    expect(s.handlers.get('update')).toHaveLength(0);
    // final tick draws an empty frame then clears again
    expect(s.calls.clear).toBe(4);
  });

  it('holds while paused() (no age, no draw)', () => {
    const s = stub();
    let paused = true;
    const layer = createSignatureLayer(s.scene, () => paused);
    layer.burst(0, 0, 10, 'fire');
    const snap = { ...s.calls };
    s.update(SIGNATURE_MS * 3);
    expect(s.calls).toEqual(snap);
    expect(layer.live()).toBe(1);
    paused = false;
    s.update(SIGNATURE_MS);
    expect(layer.live()).toBe(0);
  });

  it('keeps at most 5 bursts, dropping the oldest', () => {
    const s = stub();
    const layer = createSignatureLayer(s.scene, () => false);
    for (let i = 0; i < 7; i++) layer.burst(i, 0, 10, 'air');
    expect(layer.live()).toBe(5);
    expect(s.calls.created).toBe(1);
  });
});
