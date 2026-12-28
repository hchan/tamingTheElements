import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { START, characters, collectErrors } from './parity/helpers';
import { framesN, waitForArena } from './support/wait';

// Temporary: pictures for two-pads-one-computer-1227 with scripted gamepads. Removed before the branch is handed over.
const SHOT_DIR = process.env['SHOT_DIR'] ?? 'test-results';

const PADS = `(() => {
  const make = (index) => ({ index, id: 'Test pad ' + index, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
  window.__pads = [];
  window.__plug = (n) => { window.__pads = Array.from({ length: n }, (_, i) => make(i)); };
  navigator.getGamepads = () => window.__pads.map((p) => ({ index: p.index, id: p.id, connected: true, mapping: p.mapping, axes: [...p.axes], buttons: p.buttons.map((b) => ({ ...b })) }));
})()`;

const set = (page: Page, pad: number, button: number, on: boolean): Promise<unknown> =>
  page.evaluate(`(() => { const b = window.__pads[${String(pad)}].buttons[${String(button)}]; b.pressed = ${String(on)}; b.value = ${on ? '1' : '0'}; })()`);
const tap = async (page: Page, pad: number, button: number): Promise<void> => {
  await set(page, pad, button, true);
  await framesN(page, 4);
  await set(page, pad, button, false);
  await framesN(page, 4);
};
const shot = async (page: Page, name: string): Promise<void> => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: `${SHOT_DIR}/${name}.png` });
};
const stepLive = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.stepLive(${String(n)})`);
const toFight = async (page: Page): Promise<void> => {
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(91)`);
  await stepLive(page, 200);
  await framesN(page, 4);
};
const open = async (page: Page, pads: number): Promise<void> => {
  await page.addInitScript(PADS);
  await page.addInitScript(`window.__plug(${String(pads)})`);
  await page.goto(`${START}&ff=arcade#arcade`);
  await expect(page.getByLabel('Who plays')).toBeVisible();
};

test('two pads: the controls hint names pad buttons for both players', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, 2);
  await page.getByLabel('Who plays').selectOption('local');
  await page.getByLabel('Team').selectOption('1');
  await tap(page, 0, 8);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await toFight(page);
  const hint = page.locator('#arcadeKeysHint');
  await expect(hint).toContainText('Player 1: left stick move, A attack');
  await expect(hint).toContainText('Player 2: left stick move, A attack');
  await expect(page.locator('#firstRunHint')).toContainText('Move with the left stick');
  await shot(page, 'two-pads-hint');
  expect(errors).toEqual([]);
});

test('keyboard Player 1: a friend joins with the only pad and plays with it', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, 1);
  await page.getByLabel('Team').selectOption('1');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await toFight(page);
  await page.keyboard.press('KeyD');
  const prompt = page.locator('#joinIn');
  await expect(prompt).toContainText('Press to join in (J, or Start on a gamepad)');
  await shot(page, 'two-pads-join-prompt');
  await set(page, 0, 9, true);
  await framesN(page, 6);
  await expect(prompt).toContainText('Pick your hero');
  await expect(page.locator('#pauseOverlay')).toBeHidden();
  await set(page, 0, 9, false);
  await framesN(page, 4);
  await tap(page, 0, 15);
  await shot(page, 'two-pads-join-picker');
  await tap(page, 0, 0);
  await expect(page.locator('#arcadeKeysHint')).toBeAttached();
  await toFight(page);
  const hint = page.locator('#arcadeKeysHint');
  await expect(hint).toContainText('Player 2: left stick move, A attack');
  await expect(hint).not.toContainText('Player 1: left stick');
  const [a] = await characters(page, 0);
  const [b] = await characters(page, 1);
  if (!a || !b) throw new Error('both fighters must be in the arena');
  await page.evaluate(`(() => { const s = window.__TTE__.arena; s.place(${String(a.id)}, 500, 360, 0); s.place(${String(b.id)}, 800, 360, 4); })()`);
  const at = async (id: number): Promise<{ x: number; hp: number }> => {
    const c = (await page.evaluate<{ id: number; x: number; hp: number }[]>(`window.__TTE__.arena.characters()`)).find((k) => k.id === id);
    if (!c) throw new Error('missing fighter');
    return c;
  };
  const before = { a: await at(a.id), b: await at(b.id) };
  await page.evaluate('window.__pads[0].axes[0] = -1');
  await stepLive(page, 25);
  await page.evaluate('window.__pads[0].axes[0] = 0');
  const moved = { a: await at(a.id), b: await at(b.id) };
  expect(moved.b.x).toBeLessThan(before.b.x);
  expect(moved.a.x).toBe(before.a.x);
  // Button 1 (B) is Player 2's fireball; A is Fiara's heal.
  await set(page, 0, 1, true);
  await stepLive(page, 20);
  await framesN(page, 4);
  await shot(page, 'two-pads-fight-after-join');
  await stepLive(page, 40);
  await set(page, 0, 1, false);
  await stepLive(page, 60);
  expect((await at(a.id)).hp).toBeLessThan(before.a.hp);
  expect(errors).toEqual([]);
});
