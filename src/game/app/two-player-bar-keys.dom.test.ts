// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { boundCodes, P2_BINDINGS, playerOneForLocalTwo } from '../input/local-two';
import { DEFAULT_BINDINGS, setBindings, SF_PRESET_BINDINGS } from '../platform/input/bindings';
import { arcadeVersusScreen } from './arcade-versus';
import { ctx, deps, installArcadeHooks, setSel, submit } from './arcade-versus-test-helpers';
import { flush } from './flow-kit';

vi.mock('../boot/webgl-check', async () => (await import('./arcade-versus-test-helpers')).webglMock());
vi.mock('../boot/phaser-config', async () => (await import('./arcade-versus-test-helpers')).phaserConfigMock());
vi.mock('./arcade-setup', async () => (await import('./arcade-versus-test-helpers')).arcadeSetupMock());
vi.mock('./download', async () => (await import('./arcade-versus-test-helpers')).downloadMock());

installArcadeHooks();

/** The keys a click on Player 1's action-bar button sends. */
function sentBy(id: string): string[] {
  const codes: string[] = [];
  const onKey = (e: KeyboardEvent): void => { codes.push(e.code); };
  window.addEventListener('keydown', onKey);
  const b = ctx.host.querySelector<HTMLButtonElement>(`#${id}`);
  expect(b, id).not.toBeNull();
  b?.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 1, cancelable: true }));
  b?.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
  window.removeEventListener('keydown', onKey);
  return codes;
}

describe('two players on one keyboard: a click on Player 1 action bar', () => {
  it('presses Player 1 keys of the fight, never a key of Player 2 (fighting-game layout)', async () => {
    setBindings(SF_PRESET_BINDINGS);
    try {
      arcadeVersusScreen(deps()).mount(ctx.host);
      setSel('arcadeMode', 'local');
      submit();
      await flush();
      const fight = playerOneForLocalTwo(SF_PRESET_BINDINGS);
      const theirs = new Set(boundCodes(P2_BINDINGS));
      for (const [id, action] of [['arcadeSuper', 'super'], ['arcadeGuard', 'guard'], ['arcadeDash', 'dash'], ['arcadeWeather', 'weather'], ['arcadeElement', 'elemental'], ['arcadeCleanse', 'cleanse']] as const) {
        const codes = sentBy(id);
        expect(codes, id).toEqual([fight[action][0]]);
        expect(theirs.has(codes[0] ?? ''), `${id} sends ${String(codes[0])}`).toBe(false);
      }
      // The button's name says the key it presses: Dash lost L to Player 2 and is on 7.
      expect(ctx.host.querySelector('#arcadeDash')?.getAttribute('aria-label')).toMatch(/^7 Dash/);
    } finally {
      setBindings(DEFAULT_BINDINGS);
    }
  });

  it('keeps pressing the key the fight started with when another tab rebinds it', async () => {
    arcadeVersusScreen(deps()).mount(ctx.host);
    submit();
    await flush();
    setBindings({ ...DEFAULT_BINDINGS, dash: ['KeyP'] });
    try {
      expect(sentBy('arcadeDash')).toEqual(['KeyE']);
    } finally {
      setBindings(DEFAULT_BINDINGS);
    }
  });
});
