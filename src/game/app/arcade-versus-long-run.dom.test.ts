// @vitest-environment happy-dom
// A long sitting of Versus: what the player chose in the picker survives the fights and visits that follow.
import { describe, expect, it, vi } from 'vitest';
import { ARCADE_CHANGE_ID, ARCADE_REMATCH_ID } from '@ui/screens/arcade-versus-results';
import type { Screen } from '@ui/screens/screen';
import { arcadeVersusScreen } from './arcade-versus';
import type { ArcadePick } from './arcade-pick';
import { flush } from './flow-kit';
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

const lastPick = (): ArcadePick => h.launches.at(-1)?.pick as ArcadePick;
/** Player 1's assist chips, lead first (hidden rows have none that show). */
const chips = (): HTMLButtonElement[] => [...ctx.host.querySelectorAll<HTMLButtonElement>('.vsSide1 .tsAssistPick')].filter((c) => !c.hidden);
const click = (selector: string): void => {
  const b = ctx.host.querySelector<HTMLElement>(selector);
  if (!b) throw new Error(selector);
  b.click();
};
const fight = async (): Promise<void> => {
  submit();
  await flush();
};
const finish = (outcome: 'win' | 'lose' | 'draw' = 'win'): void => {
  lastOpts().onResult(result({ outcome, pick: lastPick() }));
};

describe('the chosen partner assist stays chosen', () => {
  const chooseTwo = (): { screen: Screen; texts: string[] } => {
    const screen = arcadeVersusScreen(deps());
    screen.mount(ctx.host);
    setSel('arcadeSize', '3');
    chips()[0]?.click(); // Alpha -> Beta
    chips()[1]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); // Alpha -> Beta
    const texts = chips().map((c) => c.textContent);
    expect(texts[0]).toContain('Beta');
    expect(texts[1]).toContain('Beta');
    return { screen, texts };
  };

  it('through Rematch and Change fighters', async () => {
    const { texts } = chooseTwo();
    await fight();
    expect(lastPick().assist).toEqual([1, 1, 0]);
    finish('lose');
    click(`#${ARCADE_REMATCH_ID}`);
    await flush();
    expect(lastPick().assist).toEqual([1, 1, 0]);
    finish('draw');
    click(`#${ARCADE_CHANGE_ID}`);
    expect(chips().map((c) => c.textContent)).toEqual(texts);
    await fight();
    expect(lastPick().assist).toEqual([1, 1, 0]);
  });

  it('through leaving for the menu and coming back, without a fight in between', async () => {
    const { screen, texts } = chooseTwo();
    screen.unmount();
    ctx.host.replaceChildren();
    arcadeVersusScreen(deps()).mount(ctx.host);
    expect(chips().map((c) => c.textContent)).toEqual(texts);
    await fight();
    expect(lastPick().assist).toEqual([1, 1, 0]);
  });
});
