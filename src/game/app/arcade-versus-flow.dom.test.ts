// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { ARCADE_CHANGE_ID, ARCADE_REMATCH_ID, DOWNLOAD_REPLAY_ID } from '@ui/screens/arcade-versus-results';
import { expectTabWraps } from '@ui/tab-wrap-kit';
import { resetSplashIndexCache } from '../platform/splash-art';
import { flushMicrotasks, stubIndexFetch } from '@ui/screens/splash-backdrop-testkit';
import { ARCADE_KEYS_HINT_ID } from './arcade-keys-hint';
import { arcadeVersusScreen, unmountArcade } from './arcade-versus';
import { flush, flushMacrotask } from './flow-kit';
import { ctx, deps, h, installArcadeHooks, lastOpts, result, setSel, submit } from './arcade-versus-test-helpers';

vi.mock('../boot/webgl-check', async () => (await import('./arcade-versus-test-helpers')).webglMock());
vi.mock('../boot/phaser-config', async () => (await import('./arcade-versus-test-helpers')).phaserConfigMock());
vi.mock('./arcade-setup', async () => (await import('./arcade-versus-test-helpers')).arcadeSetupMock());
vi.mock('./download', async () => (await import('./arcade-versus-test-helpers')).downloadMock());
vi.mock('../fx/victory-still', async (orig) => (await import('./arcade-versus-test-helpers')).fxMock(orig));
vi.mock('../fx/ko-fallback', async (orig) => (await import('./arcade-versus-test-helpers')).fxMock(orig));
vi.mock('../fx/ko-still', async (orig) => (await import('./arcade-versus-test-helpers')).fxMock(orig));
vi.mock('../fx/ko-collapse', async (orig) => (await import('./arcade-versus-test-helpers')).fxMock(orig));

installArcadeHooks();

describe('arcade versus screen: picker, loading and results', () => {
  it('Tab wraps inside the picker', () => {
    arcadeVersusScreen(deps()).mount(ctx.host);
    expectTabWraps(ctx.host);
  });

  it('mounts the picker and Escape goes back to the main menu, except inside a select', () => {
    arcadeVersusScreen(deps()).mount(ctx.host);
    expect(ctx.host.querySelector('#arcadePick')).not.toBeNull();
    const sel = ctx.host.querySelector('select') as HTMLSelectElement;
    sel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(ctx.navigate).not.toHaveBeenCalled();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(ctx.navigate).not.toHaveBeenCalled();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(ctx.navigate).toHaveBeenCalledWith('main');
  });

  it('leaves Escape to a fight that has its own pause menu (a Board contest)', () => {
    arcadeVersusScreen(deps()).mount(ctx.host);
    const overlay = document.createElement('div');
    overlay.id = 'pauseOverlay';
    document.body.append(overlay);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    overlay.remove();
    expect(ctx.navigate).not.toHaveBeenCalled();
  });

  it('shows the WebGL error when WebGL is missing', async () => {
    h.webgl = false;
    arcadeVersusScreen(deps()).mount(ctx.host);
    submit();
    await flush();
    expect(ctx.host.textContent).toContain('WebGL is required');
    expect(h.created).toHaveLength(0);
  });

  it('Loading heading gets the loading splash when the index has art, and the WebGL error path has none', async () => {
    resetSplashIndexCache();
    stubIndexFetch({ loading: { fire: 'img/splash/loading-fire.webp' } });
    arcadeVersusScreen(deps()).mount(ctx.host);
    submit();
    const heading = ctx.host.querySelector('#battle h1') as HTMLElement;
    await flushMicrotasks(12);
    expect(heading.dataset['splash']).toBe('loading');
    expect(heading.style.getPropertyValue('--splash-bg')).toContain('loading-fire.webp');
    unmountArcade();
    ctx.host.replaceChildren();
    h.webgl = false;
    arcadeVersusScreen(deps()).mount(ctx.host);
    submit();
    await flushMicrotasks(12);
    expect(ctx.host.querySelector('#battle [data-splash]')).toBeNull();
    vi.unstubAllGlobals();
    resetSplashIndexCache();
  });

  it('Loading heading wears the intro art for a chosen stage, and Random keeps the loading splash', async () => {
    resetSplashIndexCache();
    stubIndexFetch({ intro: { fire: 'img/splash/intro-fire.webp' }, loading: { air: 'img/splash/loading-air.webp' } });
    arcadeVersusScreen(deps()).mount(ctx.host);
    setSel('arcadeStage', 'fire');
    submit();
    const heading = ctx.host.querySelector('#battle h1') as HTMLElement;
    await flushMicrotasks(12);
    expect(heading.dataset['splash']).toBe('intro');
    expect(heading.style.getPropertyValue('--splash-bg')).toContain('intro-fire.webp');
    unmountArcade();
    ctx.host.replaceChildren();
    arcadeVersusScreen(deps()).mount(ctx.host);
    setSel('arcadeStage', '');
    submit();
    const h2 = ctx.host.querySelector('#battle h1') as HTMLElement;
    await flushMicrotasks(12);
    expect(h2.dataset['splash']).toBe('loading');
    vi.unstubAllGlobals();
    resetSplashIndexCache();
  });

  it('starts a battle: seed from now(), touch buttons, record flag, then shows results', async () => {
    arcadeVersusScreen(deps()).mount(ctx.host);
    submit();
    expect(ctx.host.querySelector('#battle h1')?.textContent).toBe('Loading...');
    await flush();
    expect(h.launches).toHaveLength(1);
    expect(h.launches[0]?.seed).toBe(1234);
    expect(h.created).toHaveLength(1);
    expect(ctx.host.querySelector('#battle #game')).not.toBeNull();
    expect(ctx.host.querySelector(`#${ARCADE_KEYS_HINT_ID}`)).toBeNull();
    expect(lastOpts().cheats).toBe(false);
    expect(lastOpts().record).toBe(false);
    expect(lastOpts().replays.add).toBeTypeOf('function');
    expect(() => lastOpts().onView?.({} as never)).not.toThrow();
    lastOpts().onResult(result({ rounds: [2, 1] }));
    expect(ctx.host.querySelector('#arcadeResults h1')?.textContent).toBe('Victory!');
    expect(ctx.host.textContent).toContain('AI Hard');
    expect(ctx.host.textContent).toContain('Rounds 2-1');
    expect(ctx.host.querySelector(`#${DOWNLOAD_REPLAY_ID}`)).toBeNull();
    await flush();
    expect(h.created[0]?.destroyed).toBe(true);
  });

  it('uses the seed flag and record flag when set', async () => {
    arcadeVersusScreen(deps({ flags: { ...DEFAULT_UI_FLAGS, seed: 77, record: true } })).mount(ctx.host);
    submit();
    await flush();
    expect(h.launches[0]?.seed).toBe(77);
    expect(lastOpts().record).toBe(true);
  });

  it('ignores a result from an old battle', async () => {
    arcadeVersusScreen(deps()).mount(ctx.host);
    submit();
    await flush();
    const opts = lastOpts();
    opts.onResult(result({ outcome: 'lose' }));
    expect(ctx.host.querySelector('#arcadeResults h1')?.textContent).toBe('Defeat');
    opts.onResult(result({ outcome: 'draw' }));
    expect(ctx.host.querySelector('#arcadeResults h1')?.textContent).toBe('Defeat');
  });

  it('a failed result-art or download chunk is no unhandled rejection and the results still render', async () => {
    const proc = (globalThis as unknown as { process: { on(e: string, f: (x: unknown) => void): void; off(e: string, f: (x: unknown) => void): void } }).process;
    const seen: unknown[] = [];
    const on = (e: unknown): void => void seen.push(e);
    proc.on('unhandledRejection', on);
    try {
      h.fxFail = true;
      h.dlFail = true;
      arcadeVersusScreen(deps()).mount(ctx.host);
      submit();
      await flush();
      lastOpts().onResult(result({ outcome: 'lose', replay: { header: {} } as never }));
      expect(ctx.host.querySelector('#arcadeResults h1')?.textContent).toBe('Defeat');
      (ctx.host.querySelector(`#${DOWNLOAD_REPLAY_ID}`) as HTMLElement).click();
      await flush();
      await flushMacrotask();
      expect(seen).toEqual([]);
    } finally {
      proc.off('unhandledRejection', on);
    }
  });

  it('results: team summary, download, rematch and change fighters', async () => {
    arcadeVersusScreen(deps()).mount(ctx.host);
    submit();
    await flush();
    const replay = { header: {} } as never;
    lastOpts().onResult(
      result({
        outcome: 'draw',
        replay,
        heroes: [
          { race: 'sindarosa', team: 0, pct: 45 },
          { race: 'pax', team: 1, pct: 0 },
        ] as never,
      }),
    );
    expect(ctx.host.textContent).toContain('Your team: Sindarosa (fire) 45% left');
    expect(ctx.host.textContent).toContain('knocked out');
    // QA r120 N1: the team summary stays short so the buttons fit 720 px.
    expect(ctx.host.textContent).toContain('AI (');
    expect(ctx.host.textContent).not.toContain("The AI's team");
    (ctx.host.querySelector(`#${DOWNLOAD_REPLAY_ID}`) as HTMLElement).click();
    expect(h.downloads).toEqual([replay]);
    expect(document.activeElement?.id).toBe(ARCADE_REMATCH_ID);
    (ctx.host.querySelector(`#${ARCADE_REMATCH_ID}`) as HTMLElement).click();
    await flush();
    expect(h.launches).toHaveLength(2);
    lastOpts().onResult(result({ outcome: 'win' }));
    (ctx.host.querySelector(`#${ARCADE_CHANGE_ID}`) as HTMLElement).click();
    expect(ctx.host.querySelector('#arcadePick')).not.toBeNull();
    expect(ctx.host.querySelector('#arcadeResults')).toBeNull();
  });

  it('Escape on the results screen goes to the main menu; after Rematch it does not', async () => {
    arcadeVersusScreen(deps()).mount(ctx.host);
    submit();
    await flush();
    lastOpts().onResult(result({ outcome: 'win' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(ctx.navigate).toHaveBeenCalledWith('main');
    ctx.navigate.mockClear();
    (ctx.host.querySelector(`#${ARCADE_REMATCH_ID}`) as HTMLElement).click();
    await flush();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(ctx.navigate).not.toHaveBeenCalled();
  });
});
