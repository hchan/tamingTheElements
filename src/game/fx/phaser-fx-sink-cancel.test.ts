import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { createPhaserFxSink } from './phaser-fx-sink';

const spies = vi.hoisted(() => ({ cancelSuperCut: vi.fn(), cancelKoPunch: vi.fn(), cancelWash: vi.fn(), hide: vi.fn() }));
vi.mock('./super-view', () => ({ cancelSuperCut: spies.cancelSuperCut, superCut: vi.fn() }));
vi.mock('./arena-pan', () => ({ cancelKoPunch: spies.cancelKoPunch, koPunch: vi.fn() }));
vi.mock('./shock-view', () => ({ createShockLayer: () => ({ cancelWash: spies.cancelWash }) }));
vi.mock('./hyper-banner-view', () => ({ createHyperBanner: () => ({ hide: spies.hide }) }));

describe('createPhaserFxSink: what a rollback takes back', () => {
  it('reaches the cut-in, the K.O. wash and punch, and the HYPER call', async () => {
    const scene = { events: { on: () => undefined, once: () => undefined, off: () => undefined } } as unknown as Phaser.Scene;
    const sink = createPhaserFxSink(scene, () => undefined, () => undefined, () => false, () => 0);
    sink.cancelSuper?.();
    sink.cancelKo?.();
    sink.cancelBanner?.();
    await vi.waitFor(() => { expect(spies.cancelSuperCut).toHaveBeenCalledExactlyOnceWith(scene); });
    expect(spies.cancelKoPunch).toHaveBeenCalledExactlyOnceWith(scene);
    expect(spies.cancelWash).toHaveBeenCalledOnce();
    expect(spies.hide).toHaveBeenCalledOnce();
  });
});
