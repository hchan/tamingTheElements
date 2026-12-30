// @vitest-environment happy-dom
// The Versus result card follows a fight by itself and Space and Enter are attack keys: a mashed one must not Rematch.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PAD_PRESS_EVENT } from '@ui/pad-nav';
import { ARCADE_REMATCH_ID } from '@ui/screens/arcade-versus-results';
import { arcadeVersusScreen } from './arcade-versus';
import { ctx, deps, h, installArcadeHooks, lastOpts, result, setSel, submit } from './arcade-versus-test-helpers';

vi.mock('../boot/webgl-check', async () => (await import('./arcade-versus-test-helpers')).webglMock());
vi.mock('../boot/phaser-config', async () => (await import('./arcade-versus-test-helpers')).phaserConfigMock());
vi.mock('./arcade-setup', async () => (await import('./arcade-versus-test-helpers')).arcadeSetupMock());

installArcadeHooks();
afterEach(() => { vi.restoreAllMocks(); });

describe('the Versus result card', () => {
  it.each(['Enter', ' '])('ignores a %j already being mashed as it appears, then listens', async (key) => {
    let now = 10_000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    arcadeVersusScreen(deps()).mount(ctx.host);
    setSel('arcadeMode', 'local');
    submit();
    await vi.waitFor(() => { expect(h.created.length).toBe(1); });
    lastOpts().onResult(result({ pick: { ...result().pick, local: true } }));
    const rematch = ctx.host.querySelector<HTMLElement>(`#${ARCADE_REMATCH_ID}`);
    expect(document.activeElement).toBe(rematch);
    const press = (): boolean => rematch?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })) ?? true;
    now += 200;
    expect(press()).toBe(false);
    now += 300;
    expect(press()).toBe(false);
    expect(rematch?.dispatchEvent(new Event(PAD_PRESS_EVENT, { cancelable: true }))).toBe(false);
    now += 500;
    expect(press()).toBe(true);
  });

  it('says who won on the focused Rematch, for a screen reader', async () => {
    arcadeVersusScreen(deps()).mount(ctx.host);
    submit();
    await vi.waitFor(() => { expect(h.created.length).toBe(1); });
    lastOpts().onResult(result());
    const ids = (document.activeElement?.getAttribute('aria-describedby') ?? '').split(' ');
    const said = ids.map((id) => document.getElementById(id)?.textContent ?? '').join('|');
    const word = ctx.host.querySelector('.matchEndWord')?.textContent ?? '?';
    const summary = ctx.host.querySelector('.matchEndSummary')?.textContent ?? '?';
    expect(said).toBe(`${word}|${summary}`);
  });
});
