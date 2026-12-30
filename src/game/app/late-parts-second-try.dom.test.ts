// @vitest-environment happy-dom
// One dropped request for a part that loads late: the part still arrives, and nothing is said.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Requests seen per part; the first one of each is dropped. */
const net = vi.hoisted((): { requests: Record<string, number> } => ({ requests: {} }));
const calls = vi.hoisted(() => [] as string[]);

// Vitest wraps what a mock factory throws; hand the real helper the error a browser would give it.
vi.mock('../platform/retry-load', async (orig) => {
  const real = await orig<typeof import('../platform/retry-load')>();
  const bare = <T>(load: () => Promise<T>) => (): Promise<T> => load().catch((e: unknown) => { throw e instanceof Error && e.cause !== undefined ? e.cause : e; });
  return { ...real, retryLoad: <T>(load: () => Promise<T>): Promise<T> => real.retryLoad(bare(load)) };
});

/** Mocks a chunk whose first request fails. */
function dropOnce(path: string, module: () => Record<string, unknown>): void {
  vi.doMock(path, () => {
    net.requests[path] = (net.requests[path] ?? 0) + 1;
    if (net.requests[path] === 1) throw new TypeError(`Failed to fetch dynamically imported module: ${path}.js`);
    return module();
  });
}
const part = (name: string, ret?: unknown) => () => { calls.push(name); return ret; };

beforeEach(() => {
  vi.resetModules();
  net.requests = {};
  calls.length = 0;
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const arrives = (check: () => void): Promise<void> => vi.waitFor(check, { timeout: 3000 });

describe('one dropped request for a part that loads late', () => {
  it('a fight view still mounts, with no banner', async () => {
    vi.doMock('../platform/a11y/prefs', () => ({ getPrefs: () => ({ reduceMotion: false, highContrast: false }) }));
    vi.doMock('../scenes/Hud', () => ({ HUD_SCENE: 'hud' }));
    vi.doMock('../fx/ability-aura-view', () => ({ mountAbilityAuraView: part('aura') }));
    vi.doMock('../fx/ability-motion-view', () => ({ MotionSmoother: function MotionSmoother() {}, mountAbilityMotionView: part('motion') }));
    vi.doMock('../fx/idle-aura-view', () => ({ mountIdleAuraView: part('idle') }));
    vi.doMock('../fx/status-fx-view', () => ({ mountStatusFxView: part('status') }));
    vi.doMock('../fx/cc-view', () => ({ mountCcView: part('cc') }));
    vi.doMock('../fx/cleanse-view', () => ({ mountCleanseView: part('cleanse') }));
    vi.doMock('../views/pose-layer', () => ({ mountPoseLayer: part('pose') }));
    dropOnce('../fx/danger-view', () => ({ mountDangerView: part('danger') }));
    const notices: string[] = [];
    const { onNotice } = await import('../platform/storage/notices');
    const stop = onNotice((m) => notices.push(m));
    const { mountLazyViews } = await import('../scenes/arena-lazy-views');
    mountLazyViews({
      scene: {}, view: {}, hud: undefined, viewCurrent: () => true, hudCurrent: () => true,
      setPoses: () => undefined, setCcFeed: () => undefined, setCleanseFx: () => undefined, setMotion: () => undefined,
    } as never);
    await arrives(() => { expect(calls).toContain('danger'); });
    expect(notices).toEqual([]);
    stop();
  });

  it('the fight still gets its sounds', async () => {
    dropOnce('../audio/arcade-audio', () => ({ mountArcadeAudio: part('sounds') }));
    const { mountBattleSound } = await import('./battle-sound');
    mountBattleSound({} as never, {} as never);
    await arrives(() => { expect(calls).toEqual(['sounds']); });
  });

  it('Key Bindings still shows the gamepad section', async () => {
    dropOnce('@ui/screens/pad-bindings-section', () => ({
      padBindingsSection: () => { const node = document.createElement('section'); node.id = 'padStub'; return { node, dispose: () => undefined }; },
    }));
    const { keyBindingsScreen } = await import('@ui/screens/key-bindings');
    const screen = keyBindingsScreen();
    screen.mount(document.body);
    await arrives(() => { expect(document.getElementById('padStub')).not.toBeNull(); });
    screen.unmount();
  });

  it('the Training hitbox switch still has its overlay', async () => {
    const events = { on: vi.fn(), once: vi.fn() };
    vi.doMock('./training-setup', () => ({
      trainingSession: (_run: unknown, _seed: number, _o: unknown, onScene: (a: unknown, v: unknown, al: unknown) => void) => {
        onScene({ events }, {}, 1);
        return { setMode: () => undefined, setClip: () => undefined, setGhost: () => undefined, setInfiniteMeter: () => undefined, reset: () => undefined, start: () => undefined, dispose: () => undefined };
      },
    }));
    dropOnce('../fx/hitbox-overlay', () => ({ mountHitboxOverlay: part('hitboxes') }));
    const { createTrainingPage } = await import('./training');
    const page = createTrainingPage(document, () => ({ run: () => undefined, stop: () => undefined }), { list: () => Promise.resolve([]) });
    document.body.append(page.root);
    await arrives(() => { expect(calls).toEqual(['hitboxes']); });
    page.dispose();
  });

  it('a menu showcase without its stylesheet takes itself away, and the next visit asks again', async () => {
    // No stylesheet is loaded in happy-dom: stay quiet, so the test says which request fails.
    (window as unknown as { happyDOM: { settings: { handleDisabledFileLoadingAsSuccess: boolean } } }).happyDOM.settings.handleDisabledFileLoadingAsSuccess = true;
    const { MENU_SHOWCASE_ID, mountShowcase } = await import('@ui/screens/menu-showcase');
    const off = mountShowcase(document.body);
    document.getElementById('menuShowcaseCss')?.dispatchEvent(new Event('error'));
    expect(document.getElementById(MENU_SHOWCASE_ID)).toBeNull();
    expect(document.getElementById('menuShowcaseCss')).toBeNull();
    off();
    mountShowcase(document.body)();
  });

  it('the next cue brings the sampled sounds', async () => {
    const node = () => ({ gain: { value: 1 }, connect: () => undefined, disconnect: () => undefined });
    vi.stubGlobal('AudioContext', class {
      destination = {};
      createGain = node;
      resume = (): Promise<void> => Promise.resolve();
    });
    vi.doMock('../audio/element-sfx', () => ({ createSynth: () => ({ play: () => undefined }) }));
    dropOnce('../audio/sample-sfx', () => ({ fetchAsset: () => Promise.resolve(new ArrayBuffer(1)), createSampler: part('sampler', { play: () => false }) }));
    const { playSfx, primeSfx } = await import('../audio/sfx');
    primeSfx();
    window.dispatchEvent(new Event('pointerdown'));
    await arrives(() => { playSfx('hit', 'water'); expect(calls).toEqual(['sampler']); });
  });
});
