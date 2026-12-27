import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mountLazyViews, type LazyViewDeps } from './arena-lazy-views';

const calls: string[] = [];
const rec = (name: string, ret?: unknown) =>
  vi.fn((...a: unknown[]) => {
    calls.push(name);
    return ret ?? a;
  });

vi.mock('../platform/a11y/prefs', () => ({ getPrefs: () => ({ reduceMotion: false, highContrast: false }) }));
vi.mock('./Hud', () => ({ HUD_SCENE: 'hud' }));
vi.mock('../hud/round-view', () => ({ mountRoundView: rec('round', 'ROUND') }));
vi.mock('../fx/terrain-view', () => ({ mountTerrainView: rec('terrain', 'TERRAIN') }));
vi.mock('../views/void-stage', () => ({ mountVoidStage: rec('void') }));
vi.mock('../fx/ambient-weather-view', () => ({ mountAmbientWeatherView: rec('weather') }));
vi.mock('../fx/trap-view', () => ({ mountTrapView: rec('trap', 'TRAP') }));
vi.mock('../fx/gem-view', () => ({ mountGemView: rec('gem', 'GEM') }));
vi.mock('../hud/luminance-chip-view', () => ({ mountLuminanceChip: rec('luminance') }));
vi.mock('../fx/hazard-view', () => ({ mountHazardView: rec('hazard') }));
vi.mock('../fx/ambient-overlays-view', () => ({ mountAmbientOverlays: rec('overlays') }));
vi.mock('../fx/own-element-view', () => ({ mountOwnElementView: rec('own') }));
vi.mock('../fx/danger-view', () => ({ mountDangerView: rec('danger') }));
vi.mock('../fx/ability-aura-view', () => ({ mountAbilityAuraView: rec('aura') }));
vi.mock('../fx/ability-motion-view', () => ({
  MotionSmoother: class {
    constructor(public o: unknown) {
      calls.push('smoother');
    }
  },
  mountAbilityMotionView: rec('motion'),
}));
vi.mock('../fx/idle-aura-view', () => ({ mountIdleAuraView: rec('idle') }));
vi.mock('../fx/status-fx-view', () => ({ mountStatusFxView: rec('status') }));
vi.mock('../fx/cc-view', () => ({ mountCcView: rec('cc', 'CC') }));
vi.mock('../fx/cleanse-view', () => ({ mountCleanseView: rec('cleanse', 'CLEANSE') }));
vi.mock('../views/pose-layer', () => ({ mountPoseLayer: rec('pose', 'POSE') }));

const ALWAYS = ['danger', 'aura', 'motion', 'idle', 'status', 'cc', 'cleanse', 'pose'];
const HUD_ONLY = ['round', 'terrain', 'void', 'weather', 'trap', 'gem', 'hazard', 'overlays', 'own', 'luminance'];

function deps(over: Partial<LazyViewDeps> = {}): LazyViewDeps {
  return {
    scene: { scene: { get: () => ({}) } },
    view: {},
    stageView: { stage: true },
    hud: {},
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
    gems: [],
    setGemFx: vi.fn(),
    setTrapFx: vi.fn(),
    setPoses: vi.fn(),
    setCcFeed: vi.fn(),
    setCleanseFx: vi.fn(),
    setMotion: vi.fn(),
    ...over,
  } as unknown as LazyViewDeps;
}
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 50));

describe('mountLazyViews', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it('mounts every chunk when a HUD model exists and hands feeds back', async () => {
    const d = deps();
    mountLazyViews(d);
    await settle();
    expect(calls.filter((c) => c !== 'smoother').sort()).toEqual([...ALWAYS, ...HUD_ONLY].sort());
    expect(d.setRounds).toHaveBeenCalledWith('ROUND');
    // The day-phase chip is fed the match seed: the sim's day starts from it.
    const chip = await import('../hud/luminance-chip-view');
    expect(vi.mocked(chip.mountLuminanceChip).mock.lastCall?.[3]).toBe(1);
    expect(d.setTerrain).toHaveBeenCalledWith('TERRAIN');
    expect(d.setGemFx).toHaveBeenCalledWith('GEM');
    expect(d.setTrapFx).toHaveBeenCalledWith('TRAP');
    expect(d.setCcFeed).toHaveBeenCalledWith('CC');
    expect(d.setCleanseFx).toHaveBeenCalledWith('CLEANSE');
    expect(d.setPoses).toHaveBeenCalledWith('POSE');
    expect(d.setMotion).toHaveBeenCalledTimes(1);
  });

  it('hands the pose layer the stage view, so a called assist partner is posed', async () => {
    const { mountPoseLayer } = await import('../views/pose-layer');
    const d = deps();
    mountLazyViews(d);
    await settle();
    expect(vi.mocked(mountPoseLayer).mock.calls.at(-1)?.[1]).toBe(d.stageView);
  });

  it('skips the HUD-only chunks without a HUD model', async () => {
    mountLazyViews(deps({ hud: undefined }));
    await settle();
    for (const n of HUD_ONLY) expect(calls).not.toContain(n);
    for (const n of ALWAYS) expect(calls).toContain(n);
  });

  it('drops late view chunks once the view is no longer current', async () => {
    const d = deps({ viewCurrent: () => false });
    mountLazyViews(d);
    await settle();
    expect(calls.filter((c) => ALWAYS.includes(c) || c === 'smoother')).toEqual([]);
    expect(d.setPoses).not.toHaveBeenCalled();
    expect(d.setMotion).not.toHaveBeenCalled();
    expect([...calls].sort()).toEqual([...HUD_ONLY].sort());
  });

  it('drops HUD chunks once the HUD model is stale', async () => {
    const d = deps({ hudCurrent: () => false });
    mountLazyViews(d);
    await settle();
    for (const n of HUD_ONLY) expect(calls).not.toContain(n);
    expect(d.setRounds).not.toHaveBeenCalled();
    expect(calls).toContain('pose');
  });
});
