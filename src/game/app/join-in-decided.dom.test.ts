// @vitest-environment happy-dom
// A decided Versus fight keeps its result: during the K.O. banner the second player cannot restart it, and joins from the results page.
import { describe, expect, it, vi } from 'vitest';
import { ARCADE_REMATCH_ID } from '@ui/screens/arcade-versus-results';
import { arcadeVersusScreen } from './arcade-versus';
import { DEFAULT_PICK } from './arcade-pick';
import { flush } from './flow-kit';
import { ctx, deps, h, installArcadeHooks, lastOpts, result, submit } from './arcade-versus-test-helpers';

vi.mock('../boot/webgl-check', async () => (await import('./arcade-versus-test-helpers')).webglMock());
vi.mock('../boot/phaser-config', async () => (await import('./arcade-versus-test-helpers')).phaserConfigMock());
vi.mock('./arcade-setup', async () => (await import('./arcade-versus-test-helpers')).arcadeSetupMock());
vi.mock('./download', async () => (await import('./arcade-versus-test-helpers')).downloadMock());

installArcadeHooks();

const pressJoin = (): void => {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', code: 'KeyJ', bubbles: true, cancelable: true }));
};
const box = (): HTMLElement | null => ctx.host.querySelector<HTMLElement>('#joinIn');
const tiles = (): HTMLButtonElement[] => [...ctx.host.querySelectorAll<HTMLButtonElement>('#joinIn button')];
const offered = (): boolean => box() !== null && box()?.style.visibility !== 'hidden';
const fight = async (): Promise<void> => {
  arcadeVersusScreen(deps()).mount(ctx.host);
  submit();
  await flush();
};
const decide = (): void => { lastOpts().onDecided?.(); };

describe('join-in once the fight is decided', () => {
  it('withdraws the prompt, so the join key cannot restart the fight', async () => {
    await fight();
    expect(offered()).toBe(true);
    decide();
    expect(offered()).toBe(false);
    pressJoin();
    expect(tiles()).toHaveLength(0);
    expect(h.launches).toHaveLength(1);
  });

  it('closes a picker already open, and offers the join again on the results page', async () => {
    await fight();
    pressJoin();
    expect(tiles().length).toBeGreaterThan(0);
    decide();
    expect(offered()).toBe(false);
    expect(tiles()).toHaveLength(0);
    expect(box()?.getAttribute('aria-modal')).toBeNull();
    lastOpts().onResult(result({ outcome: 'win', pick: DEFAULT_PICK }));
    expect(ctx.host.querySelector(`#${ARCADE_REMATCH_ID}`)).not.toBeNull();
    expect(offered()).toBe(true);
    pressJoin();
    tiles()[0]?.click();
    await flush();
    expect(h.launches).toHaveLength(2);
  });
});
