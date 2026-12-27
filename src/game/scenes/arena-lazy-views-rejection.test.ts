import { describe, it, expect, vi } from 'vitest';
import { onNotice } from '../platform/storage/notices';
import { mountLazyViews, type LazyViewDeps } from './arena-lazy-views';

const calls: string[] = [];
vi.mock('../platform/a11y/prefs', () => ({ getPrefs: () => ({ reduceMotion: false, highContrast: false }) }));
vi.mock('./Hud', () => ({ HUD_SCENE: 'hud' }));
// One failed chunk: the module factory throws, so its dynamic import() rejects.
vi.mock('../fx/danger-view', () => {
  throw new Error('chunk load failed');
});
vi.mock('../fx/status-fx-view', () => ({ mountStatusFxView: () => calls.push('status') }));
vi.mock('../fx/ability-aura-view', () => ({ mountAbilityAuraView: () => calls.push('aura') }));
vi.mock('../fx/ability-motion-view', () => ({ MotionSmoother: function MotionSmoother() {}, mountAbilityMotionView: () => calls.push('motion') }));
vi.mock('../fx/idle-aura-view', () => ({ mountIdleAuraView: () => calls.push('idle') }));
vi.mock('../fx/cc-view', () => ({ mountCcView: () => calls.push('cc') }));
vi.mock('../fx/cleanse-view', () => ({ mountCleanseView: () => calls.push('cleanse') }));
vi.mock('../views/pose-layer', () => ({ mountPoseLayer: () => calls.push('pose') }));

interface Proc {
  on: (e: string, f: (x: unknown) => void) => void;
  off: (e: string, f: (x: unknown) => void) => void;
}
const proc = (globalThis as unknown as { process: Proc }).process;

describe('mountLazyViews with a failing chunk', () => {
  it('raises no unhandled rejection and still mounts the other views', async () => {
    const unhandled: unknown[] = [];
    const notices: string[] = [];
    const stopNotices = onNotice((m) => notices.push(m));
    const onUnhandled = (e: unknown): void => void unhandled.push(e);
    proc.on('unhandledRejection', onUnhandled);
    const d = {
      scene: {},
      view: {},
      hud: undefined,
      pool: {},
      projPool: {},
      seed: 1,
      viewCurrent: () => true,
      hudCurrent: () => true,
      say: vi.fn(),
      frameAlpha: () => 0,
      framePos: () => 0,
      simPositionOf: () => undefined,
      setRounds: vi.fn(),
      setTerrain: vi.fn(),
      setPoses: vi.fn(),
      setCcFeed: vi.fn(),
      setCleanseFx: vi.fn(),
      setMotion: vi.fn(),
    } as unknown as LazyViewDeps;
    mountLazyViews(d);
    await new Promise((r) => setTimeout(r, 100));
    proc.off('unhandledRejection', onUnhandled);
    expect(unhandled).toEqual([]);
    expect(calls.sort()).toEqual(['aura', 'cc', 'cleanse', 'idle', 'motion', 'pose', 'status']);
    stopNotices();
    // A tab left open across an update loses these files: the player is told, not left with a half-drawn fight.
    expect(notices).toEqual(['Part of the game did not load. Reload the page to fix it.']);
  });
});
