import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';

const mocks = vi.hoisted(() => ({ superCut: vi.fn(), showCutin: vi.fn(), shouldCutin: vi.fn() }));
vi.mock('./super-view', () => ({ superCut: mocks.superCut }));
vi.mock('./cutin-view', () => ({ showCutin: mocks.showCutin }));
vi.mock('./cutin-gate', () => ({ shouldCutin: mocks.shouldCutin }));

import { sceneLive, superCutFx } from './super-cut';

const { superCut, showCutin, shouldCutin } = mocks;
const scene = {} as Phaser.Scene;
const flush = async (): Promise<void> => {
  for (let i = 0; i < 50; i++) await Promise.resolve();
};
const run = (view: object | undefined, casterX: number | undefined): void => {
  superCutFx(scene, view, 'zephra', casterX, 10, 60, false, () => 10, () => false, 3);
};

describe('superCutFx', () => {
  let events = 0;
  const onCut = (): void => { events += 1; };
  beforeEach(() => { events = 0; vi.clearAllMocks(); shouldCutin.mockReturnValue(false); window.addEventListener('tte:super-cut', onCut); });
  afterEach(() => { window.removeEventListener('tte:super-cut', onCut); });

  it('dispatches tte:super-cut once per call, even without a view', async () => {
    run(undefined, 100);
    expect(events).toBe(1);
    run({}, 100);
    await flush();
    expect(events).toBe(2);
  });

  it('does not call superCut when the view is undefined', async () => {
    run(undefined, 100);
    await flush();
    expect(superCut).not.toHaveBeenCalled();
    expect(showCutin).not.toHaveBeenCalled();
  });

  it('calls superCut with the tick range when the view is set', async () => {
    const view = {};
    run(view, 100);
    await flush();
    expect(superCut).toHaveBeenCalledTimes(1);
    expect(superCut.mock.calls[0]?.slice(0, 5)).toEqual([scene, view, 10, 60, false]);
    expect(superCut.mock.calls[0]?.[7]).toBe(3);
  });

  it('shows the cut-in only when shouldCutin is true', async () => {
    run({}, 100);
    await flush();
    expect(showCutin).not.toHaveBeenCalled();
    shouldCutin.mockReturnValue(true);
    run({}, 100);
    await flush();
    expect(showCutin).toHaveBeenCalledTimes(1);
    expect(showCutin.mock.calls[0]?.[1]).toBe('zephra');
  });

  it('uses side -1 for casterX < 640 and +1 otherwise', async () => {
    shouldCutin.mockReturnValue(true);
    run({}, 639);
    run({}, 640);
    run({}, undefined);
    await flush();
    expect(showCutin.mock.calls.map((c: unknown[]) => c[4])).toEqual([-1, 1, 1]);
  });

  it('skips the lazy chunks when the scene was destroyed before they resolved', async () => {
    shouldCutin.mockReturnValue(true);
    const dead = { sys: { settings: { status: 9 }, displayList: null } } as unknown as Phaser.Scene;
    superCutFx(dead, {}, 'zephra', 100, 10, 60, false, () => 10, () => false, 3);
    await flush();
    expect(superCut).not.toHaveBeenCalled();
    expect(showCutin).not.toHaveBeenCalled();
  });

  it('sceneLive: running scene live, shut down or null display list dead', () => {
    const mk = (status: number, displayList: unknown): Phaser.Scene => ({ sys: { settings: { status }, displayList } }) as unknown as Phaser.Scene;
    expect(sceneLive(mk(5, {}))).toBe(true);
    expect(sceneLive(mk(8, {}))).toBe(false);
    expect(sceneLive(mk(5, null))).toBe(false);
  });
});
