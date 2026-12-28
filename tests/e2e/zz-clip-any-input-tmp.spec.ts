import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors, waitForRoute } from './parity/helpers';
import { frames, waitFor } from './support/wait';

// Temporary: a clip recorded from a gamepad and an action-bar click holds both, one entry per fight tick.
const SHOT_DIR = process.env['SHOT_DIR'];

const shot = async (page: Page, name: string): Promise<void> => {
  if (!SHOT_DIR) return;
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: join(SHOT_DIR, `${name}.png`) });
};

const tick = (page: Page): Promise<number> => page.evaluate<number>('window.__TTE__.arena.tick');
const ticks = async (page: Page, n: number): Promise<void> => {
  const to = (await tick(page)) + n;
  await waitFor(page, `${String(n)} more ticks`, `window.__TTE__.arena.tick >= ${String(to)}`);
};
const xs = (page: Page): Promise<number[]> => page.evaluate<number[]>('window.__TTE__.arena.characters().map((c) => c.x)');
const hasCmd = (list: number, mask: number): string =>
  `[...document.querySelectorAll('#inputList${String(list)} li')].some((li) => (Number(li.dataset.cmd) & ${String(mask)}) !== 0)`;

test('a gamepad and an action-bar click land in the Training clip and the dummy plays them', async ({ page }) => {
  test.setTimeout(240_000); // six screenshots on software WebGL
  const errors = collectErrors(page);
  await page.addInitScript(`
    window.__PAD = { connected: true, index: 0, id: 'fake pad', mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.__PAD];
  `);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?seed=7#training');
  await waitForRoute(page, '#training');
  await waitFor(page, 'the training match to run 60 ticks', `!!window.__TTE__ && !!window.__TTE__.arena && window.__TTE__.arena.tick >= 60`);
  await page.locator('#trainingArena').scrollIntoViewIfNeeded();

  const start = await page.evaluate<number>(`(() => { const t = window.__TTE__.arena.tick; document.querySelector('[data-row=clipRecord]').click(); return t; })()`);
  const before = await xs(page);
  await page.evaluate('window.__PAD.axes[0] = 1');
  await ticks(page, 30);
  await page.evaluate('window.__PAD.axes[0] = 0');
  await ticks(page, 10);
  expect((await xs(page))[0] ?? 0, 'the pad stick moved the player right').toBeGreaterThan((before[0] ?? 0) + 8);

  await page.locator('#trainingArena').scrollIntoViewIfNeeded();
  const slot = await page.evaluate<{ x: number; y: number; size: number } | null>(`(() => {
    const i = window.__TTE__.arena.actionSlots().findIndex((s) => s.cmd === 32 && !s.disabled);
    return i < 0 ? null : window.__TTE__.arena.actionBarScreen()[i];
  })()`);
  expect(slot, 'the special box is on the action bar').not.toBeNull();
  const canvas = await page.locator('#trainingArena canvas').boundingBox();
  if (!canvas || !slot) throw new Error('no canvas or slot');
  const k = canvas.width / 1280;
  await page.mouse.click(canvas.x + (slot.x + slot.size / 2) * k, canvas.y + (slot.y + slot.size / 2) * k);
  expect(await page.evaluate<number[]>('window.__TTE__.arena.clicks()')).toContain(32);
  await shot(page, '1-recording-after-bar-click');
  await ticks(page, 30);

  await page.evaluate('window.__PAD.buttons[0] = { pressed: true, value: 1 }');
  await ticks(page, 10);
  await page.evaluate('window.__PAD.buttons[0] = { pressed: false, value: 0 }');
  await ticks(page, 10);

  const end = await page.evaluate<{ tick: number; cmds: number[] }>(`(() => {
    const t = window.__TTE__.arena.tick;
    const cmds = [...document.querySelectorAll('#inputList1 li')].map((li) => Number(li.dataset.cmd));
    document.querySelector('[data-row=clipStop]').click();
    return { tick: t, cmds };
  })()`);
  const status = await page.locator('[data-row=clipStatus]').innerText();
  console.log(`clip status "${status}", fight ticks ${String(end.tick - start)}, history ${JSON.stringify(end.cmds)}`);
  expect(status).toContain(`Dummy clip: ${String(end.tick - start)}f`);
  for (const [name, mask] of [['stick right', 8], ['bar special', 32], ['pad attack', 16]] as const) {
    expect(end.cmds.some((c) => (c & mask) !== 0), `${name} is in the input history`).toBe(true);
  }
  await shot(page, '2-stopped');

  const mode = page.locator('[data-row=dummyMode]');
  for (let i = 0; i < 8 && !/Playback/.test(await mode.innerText()); i++) await mode.click();
  await expect(mode).toContainText('Playback');
  await page.locator('#trainingArena').scrollIntoViewIfNeeded();
  const dummyStart = (await xs(page))[1] ?? 0;
  await waitFor(page, 'the dummy to walk left (mirrored stick)', `window.__TTE__.arena.characters()[1].x <= ${String(dummyStart - 8)}`);
  await shot(page, '3-dummy-walking');
  await waitFor(page, 'the dummy to press special (action-bar click)', hasCmd(2, 32));
  await frames(page);
  await shot(page, '4-dummy-special');
  await waitFor(page, 'the dummy to press attack (pad button)', hasCmd(2, 16));
  await frames(page);
  await shot(page, '5-dummy-attack');
  await page.locator('#inputDisplay').scrollIntoViewIfNeeded();
  await shot(page, '6-histories');
  if (errors.length > 0) throw new Error(errors.join('\n'));
});
