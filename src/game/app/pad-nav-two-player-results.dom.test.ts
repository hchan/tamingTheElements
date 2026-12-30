// @vitest-environment happy-dom
// After a two-player Versus fight the result card and the next fight's loading screen are both players' gamepads.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPadNav } from '@ui/pad-nav';
import { ARCADE_REMATCH_ID } from '@ui/screens/arcade-versus-results';
import type { PadSnapshot } from '../platform/input/pad-select';
import { forgetJoinedPad } from '../platform/input/pad-join';
import { arcadeVersusScreen } from './arcade-versus';
import { ctx, deps, h, installArcadeHooks, lastOpts, result, setSel, submit } from './arcade-versus-test-helpers';
import { watchLoadingViews } from './loading-back';

vi.mock('../boot/webgl-check', async () => (await import('./arcade-versus-test-helpers')).webglMock());
vi.mock('../boot/phaser-config', async () => (await import('./arcade-versus-test-helpers')).phaserConfigMock());
vi.mock('./arcade-setup', async () => (await import('./arcade-versus-test-helpers')).arcadeSetupMock());

const A = 0;
const B = 1;
const DOWN = 13;

let pads: PadSnapshot[] = [];
let poll: (nowMs: number) => boolean;
let now = 0;
let screen: ReturnType<typeof arcadeVersusScreen> | undefined;

const pad = (index: number, ...down: number[]): PadSnapshot => ({
  index,
  connected: true,
  axes: [0, 0],
  buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.includes(i) })),
});

/** One frame with Player 2's pad holding `down`; Player 1's rests. */
const two = (...down: number[]): void => {
  pads = [pad(0), pad(1, ...down)];
  now += 1000;
  vi.spyOn(performance, 'now').mockReturnValue(now);
  poll(now);
};
const tap = (button: number): void => {
  two(button);
  two();
  two();
};

/** A two-player Versus fight from the picker, ended. */
async function fought(): Promise<void> {
  forgetJoinedPad();
  pads = [pad(0), pad(1)];
  vi.stubGlobal('navigator', { getGamepads: () => pads });
  screen = arcadeVersusScreen(deps());
  screen.mount(ctx.host);
  setSel('arcadeMode', 'local');
  submit();
  await vi.waitFor(() => { expect(h.created.length).toBe(1); });
  poll = createPadNav(document);
  two();
  lastOpts().onResult(result({ pick: { ...result().pick, local: true } }));
  await vi.waitFor(() => { expect(ctx.host.querySelector('#battle')).toBeNull(); });
  two();
  two();
}

installArcadeHooks();
afterEach(() => {
  screen?.unmount(); // or its Escape listener takes the next test's B
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Player 2's pad after a two-player fight", () => {
  it('moves off Rematch and picks Change fighters', async () => {
    await fought();
    expect(document.activeElement?.id).toBe(ARCADE_REMATCH_ID);
    tap(DOWN);
    expect(document.activeElement?.textContent).toBe('Change fighters');
    tap(A);
    expect(ctx.host.querySelector('#arcadePick')).not.toBeNull();
  });

  it('goes back to the main menu with B', async () => {
    await fought();
    tap(B);
    expect(ctx.navigate).toHaveBeenCalledWith('main');
  });

  it('starts a Rematch with A, and B leaves that loading screen', async () => {
    window.location.hash = '#arcade';
    const unwatch = watchLoadingViews(document);
    await fought();
    tap(A);
    // Still loading: the game is not on the page until the modules resolve.
    await Promise.resolve();
    expect(ctx.host.querySelector('[data-loading-back]')).not.toBeNull();
    two(B);
    two();
    expect(window.location.hash).toBe('#main');
    unwatch();
  });
});
