import { expect, test } from '@playwright/test';
import { framesN, waitFor } from './support/wait';

// TEMPORARY (controller-whole-game-1227): one continuous gamepad-only session. No keyboard, no mouse after load.

const A = 0, B = 1, DOWN = 13;

const PAD_SCRIPT = `
  window.__pad = { connected: true, buttons: new Array(17).fill(false), axes: [0, 0, 0, 0] };
  const snap = () => ({ index: 0, id: 'Test pad (STANDARD GAMEPAD)', connected: true, mapping: 'standard', axes: window.__pad.axes.slice(),
    buttons: window.__pad.buttons.map((p) => ({ pressed: p, touched: p, value: p ? 1 : 0 })) });
  navigator.getGamepads = () => [window.__pad.connected ? snap() : null, null, null, null];
  window.__padPlug = (on) => {
    const gamepad = snap();
    window.__pad.connected = on;
    const e = new Event(on ? 'gamepadconnected' : 'gamepaddisconnected');
    Object.defineProperty(e, 'gamepad', { value: gamepad });
    window.dispatchEvent(e);
  };
`;

test('TEMP: leaving the story with B puts focus on the Help heading', async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await page.addInitScript(PAD_SCRIPT);
  await page.goto('/?seed=7#help');
  await waitFor(page, 'help', `window.__TTE__ && window.__TTE__.ready && window.__TTE__.state().mountedRoute === '#help'`);
  const ev = <T>(expr: string): Promise<T> => page.evaluate<T>(expr);
  const press = async (b: number): Promise<void> => {
    await ev(`window.__pad.buttons[${String(b)}] = true`);
    await framesN(page, 3);
    await ev(`window.__pad.buttons[${String(b)}] = false`);
    await framesN(page, 3);
  };
  await framesN(page, 30);
  for (let i = 0; i < 40 && !(await ev<boolean>(`(document.activeElement.textContent || '').trim() === 'Watch the story'`)); i++) await press(DOWN);
  await press(A);
  await waitFor(page, 'story', `!!window.__TTE__.cinematic`, { timeout: 60_000 });
  await framesN(page, 120);
  await press(B);
  await waitFor(page, 'back on help', `!window.__TTE__.cinematic && window.__TTE__.state().mountedRoute === '#help'`);
  await ev(`window.__TTE__.settled()`);
  await framesN(page, 30);
  const focus = await ev<string>(`document.activeElement.tagName + ' ' + document.activeElement.textContent.trim().slice(0, 30)`);
  console.log(`PADLOG focus after story: ${focus}`);
  await page.screenshot({ path: '.scratch/shots/95-help-after-story.png' });
  expect(focus).toBe('H1 Help');
});
