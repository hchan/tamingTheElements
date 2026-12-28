import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { isCollectedConsoleMessage } from './parity/console-filter';
import { framesN, waitFor, waitForArena } from './support/wait';

// TEMPORARY measurement spec (idea fight-window-changes-1227): window, full screen and zoom changes during a live fight.
const DIR = '.scratch/winchange';

test.describe.configure({ timeout: 420_000, mode: 'default' });
test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });

const MEASURE = `(async () => {
  const t = window.__TTE__, a = t.arena;
  const box = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
  const cv = document.querySelector('#game canvas');
  const dom = [...document.querySelectorAll('button, a, [role=dialog], #game > :not(canvas), #battle > :not(#game), [role=status], [role=alert]')]
    .filter((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.opacity !== '0'; })
    .map((e) => ({ id: e.id || e.className || e.tagName, at: box(e) }));
  const cam = await a.camera();
  const viewW = 720 * cv.width / cv.height;
  const chars = a.characters().map((c) => ({ id: c.id, team: c.team, x: Math.round(c.x), y: Math.round(c.y), w: c.w, hp: c.hp }));
  const left = cam.scrollX, right = cam.scrollX + viewW / cam.camZoom;
  const rate = await new Promise((r) => { const t0 = a.tick, s = performance.now(); let n = 30; const f = () => (--n <= 0 ? r({ ticks: a.tick - t0, ms: Math.round(performance.now() - s) }) : requestAnimationFrame(f)); requestAnimationFrame(f); });
  return {
    win: [innerWidth, innerHeight, devicePixelRatio],
    scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
    canvas: box(cv), backing: [cv.width, cv.height], host: box(document.querySelector('#game')),
    fullscreen: !!document.fullscreenElement,
    active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null,
    dom, bars: t.hudBars ? t.hudBars() : null, actions: a.actionBarScreen().map((s) => [Math.round(s.x), Math.round(s.y), Math.round(s.size)]),
    cam: { centerX: Math.round(cam.centerX), camZoom: Number(cam.camZoom.toFixed(3)), view: [Math.round(left), Math.round(right)] },
    chars, inView: chars.every((c) => c.x + c.w > left && c.x < right),
    state: { tick: a.tick, paused: a.paused, scene: t.scene }, rate,
  };
})()`;

interface Measure {
  win: number[];
  canvas: number[];
  backing: number[];
  fullscreen: boolean;
  active: string | null;
  inView: boolean;
  state: { tick: number; paused: boolean; scene: string };
  rate: { ticks: number; ms: number };
}

const log: unknown[] = [];
function note(entry: Record<string, unknown>): void {
  log.push(entry);
  console.log(`MEASURE ${JSON.stringify(entry)}`);
}

async function snap(page: Page, name: string): Promise<Measure> {
  await framesN(page, 40);
  const m = await page.evaluate<Measure>(MEASURE);
  note({ name, ...m });
  await page.screenshot({ path: `${DIR}/${name}.png` });
  mkdirSync(DIR, { recursive: true });
  writeFileSync(`${DIR}/${test.info().title.split(' ')[0] ?? 'x'}.json`, JSON.stringify(log, null, 1));
  return m;
}

const healAll = (page: Page): Promise<unknown> => page.evaluate(`(() => { const a = window.__TTE__.arena; for (const c of a.characters()) a.setHp(c.id, c.maxHp); })()`);
const heroX = (page: Page): Promise<number> => page.evaluate<number>(`Math.round(window.__TTE__.arena.characters().find((c) => c.team === 0).x)`);
/** Hero to x=800 on the floor, foe far to the right, both at full life. */
const reset = async (page: Page): Promise<void> => {
  await healAll(page);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const me = a.characters().find((c) => c.team === 0); const foe = a.characters().find((c) => c.team !== 0); a.place(me.id, 800, me.y, 0); a.place(foe.id, 1750, foe.y, 4); })()`);
};

/** Holds `key` for `n` frames and returns how far the hero moved. */
async function moveWith(page: Page, key: string, n = 15): Promise<number> {
  const x0 = await heroX(page);
  await page.keyboard.down(key);
  await framesN(page, n);
  await page.keyboard.up(key);
  return (await heroX(page)) - x0;
}

/** Holds right across `change`, then releases: does the hero still walk while held, stop after release, and answer a new press? */
async function heldAcross(page: Page, name: string, change: () => Promise<unknown>): Promise<void> {
  await reset(page);
  await page.keyboard.down('ArrowRight');
  await framesN(page, 6);
  await change();
  const x0 = await heroX(page);
  await framesN(page, 8);
  const whileHeld = (await heroX(page)) - x0;
  await page.keyboard.up('ArrowRight');
  await framesN(page, 12);
  const x1 = await heroX(page);
  await framesN(page, 10);
  const afterRelease = (await heroX(page)) - x1;
  const newPress = await moveWith(page, 'ArrowLeft');
  note({ name: `keys ${name}`, whileHeld, afterRelease, newPress });
}

async function enterFight(page: Page): Promise<string[]> {
  const errors = collectErrors(page);
  page.on('console', (m) => {
    if (m.type() === 'warning' && !isCollectedConsoleMessage(m.type(), m.text())) note({ name: 'console-warning', text: m.text().slice(0, 200) });
  });
  await page.goto('/?seed=7&ff=arcade#arcade');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await waitFor(page, 'round intro over', `window.__TTE__.arena.tick > 120`);
  log.length = 0;
  mkdirSync(DIR, { recursive: true });
  return errors;
}

test('resize the window during a live fight', async ({ page }) => {
  const errors = await enterFight(page);
  await healAll(page);
  await snap(page, 'r0-1280x720');
  for (const [w, h] of [[1920, 1080], [900, 700], [2200, 800], [1280, 720]] as const) {
    await healAll(page);
    await heldAcross(page, `resize to ${String(w)}x${String(h)}`, () => page.setViewportSize({ width: w, height: h }));
    await healAll(page);
    await snap(page, `r-${String(w)}x${String(h)}`);
  }
  // Paused, then resized: the dialog and the picture.
  await page.keyboard.press('Escape');
  await waitFor(page, 'paused', `window.__TTE__.state().paused === true`);
  note({ name: 'pause dialog controls', controls: await page.evaluate(`[...document.querySelectorAll('[role=dialog] button, [role=dialog] a, [role=dialog] select, [role=dialog] input')].map((e) => e.textContent.trim())`) });
  for (const [w, h] of [[900, 700], [2200, 800], [1280, 720]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await snap(page, `r-paused-${String(w)}x${String(h)}`);
  }
  await page.locator('#pauseResume').click();
  await waitFor(page, 'resumed', `window.__TTE__.state().paused === false`);
  await heldAcross(page, 'after pause and resize', () => framesN(page, 1));
  expect.soft(errors).toEqual([]);
});

test('fullscreen with the game control during a live fight', async ({ page }) => {
  const errors = await enterFight(page);
  const isFull = (): Promise<boolean> => page.evaluate<boolean>(`!!document.fullscreenElement`);
  const settle = async (what: string): Promise<void> => {
    await framesN(page, 20);
    note({ name: what, fullscreen: await isFull(), active: await page.evaluate(`document.activeElement.id || document.activeElement.tagName`), paused: await page.evaluate(`window.__TTE__.state().paused`) });
  };
  await healAll(page);
  await snap(page, 'f0-windowed');
  await page.locator('#fullscreenToggle').click();
  await settle('after button click');
  await snap(page, 'f1-full');
  await page.keyboard.press('Space');
  await settle('after Space (attack) following the button');
  if (!(await isFull())) await page.keyboard.press('KeyF');
  await settle('full again');
  await page.keyboard.press('Enter');
  await settle('after Enter (second attack)');
  if (!(await isFull())) await page.keyboard.press('KeyF');
  await settle('full again 2');
  try {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await snap(page, 'f2-full-1920x1080');
  } catch (e) {
    note({ name: 'viewport while fullscreen', error: String(e).slice(0, 200) });
  }
  await page.keyboard.press('Escape');
  await framesN(page, 10);
  await snap(page, 'f3-full-paused');
  if (await page.evaluate<boolean>(`window.__TTE__.state().paused`)) await page.locator('#pauseResume').click();
  await settle('after resume');
  await heldAcross(page, 'F out of fullscreen', () => page.keyboard.press('KeyF'));
  await settle('after F out');
  try {
    await page.setViewportSize({ width: 1280, height: 720 });
  } catch (e) {
    note({ name: 'viewport restore', error: String(e).slice(0, 200) });
  }
  await snap(page, 'f4-windowed');
  await heldAcross(page, 'F into fullscreen', () => page.keyboard.press('KeyF'));
  await settle('after F in');
  await heldAcross(page, 'button out of fullscreen', () => page.locator('#fullscreenToggle').click());
  await settle('after button out');
  await page.keyboard.press('Space');
  await settle('Space after leaving by the button');
  expect.soft(errors).toEqual([]);
});

test('zoom the browser during a live fight', async ({ page }) => {
  const errors = await enterFight(page);
  const cdp = await page.context().newCDPSession(page);
  await healAll(page);
  await snap(page, 'z0-100');
  for (const [name, width, height, deviceScaleFactor] of [['z-150', 853, 480, 1.5], ['z-200', 640, 360, 2], ['z-67', 1920, 1080, 0.67], ['z-back', 1280, 720, 1]] as const) {
    await healAll(page);
    await heldAcross(page, name, () => cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false }));
    await healAll(page);
    await snap(page, name);
  }
  expect.soft(errors).toEqual([]);
});
