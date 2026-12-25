// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { practicePointerWanted } from '../platform/practice-pointer';
import { arcadeVersusScreen } from './arcade-versus';
import { flush } from './flow-kit';
import { ctx, deps, installArcadeHooks, lastOpts, result, submit } from './arcade-versus-test-helpers';

vi.mock('../boot/webgl-check', async () => (await import('./arcade-versus-test-helpers')).webglMock());
vi.mock('../boot/phaser-config', async () => (await import('./arcade-versus-test-helpers')).phaserConfigMock());
vi.mock('./arcade-setup', async () => (await import('./arcade-versus-test-helpers')).arcadeSetupMock());

installArcadeHooks();
afterEach(() => {
  window.localStorage.clear();
});

const local = { local: true, player: 'sindarosa', enemy: 'pax', level: 'normal' } as never;

describe('a Versus fight and the main menu pointer for new players', () => {
  const fight = async (over: Parameters<typeof result>[0]): Promise<boolean> => {
    arcadeVersusScreen(deps()).mount(ctx.host);
    submit();
    await flush();
    expect(practicePointerWanted()).toBe(true);
    lastOpts().onResult(result(over));
    return practicePointerWanted();
  };

  it('a win ends it', async () => {
    expect(await fight({ outcome: 'win' })).toBe(false);
  });

  it('a loss or a draw against the computer keeps it', async () => {
    expect(await fight({ outcome: 'lose' })).toBe(true);
    lastOpts().onResult(result({ outcome: 'draw' }));
    expect(practicePointerWanted()).toBe(true);
  });

  it('with two players either winner ends it', async () => {
    expect(await fight({ outcome: 'lose', pick: local })).toBe(false);
  });
});
