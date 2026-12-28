import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { frames, waitFor, waitForArena } from './support/wait';

// TEMPORARY (join-picker-look-1228): real-game pictures and measurements of the friend's hero picker. Removed after the run.

const SHOT_DIR = process.env['SHOT_DIR'];
const SUPER = 1 << 13;
const INTRO = 71;
const KO_TO_ROUND_END = 30 + 120 + 60;

interface Rect { x: number; y: number; w: number; h: number }
interface Measure { box: Rect; today: Rect; tiles: number; outside: string[]; clipped: string[] }

// "today" is the box this change replaces, rebuilt from the same inline style: one paragraph and a plain button per hero.
const MEASURE = `(() => {
  const root = document.getElementById('joinIn');
  const rect = (n) => { const b = n.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
  const tiles = [...root.querySelectorAll('button')];
  const rb = root.getBoundingClientRect();
  const outside = tiles.filter((t) => { const b = t.getBoundingClientRect(); return b.left < Math.max(0, rb.left) || b.right > Math.min(innerWidth, rb.right) + 0.5 || b.top < rb.top || b.bottom > Math.min(innerHeight, rb.bottom) + 0.5; }).map((t) => t.getAttribute('aria-label'));
  const clipped = tiles.map((t) => t.querySelector('.joinInName')).filter((n) => n.scrollWidth > n.clientWidth).map((n) => n.textContent);
  const old = document.createElement('div');
  old.style.cssText = root.style.cssText;
  const p = document.createElement('p');
  p.textContent = 'Pick your hero';
  old.append(p, ...tiles.map((t) => { const b = document.createElement('button'); b.textContent = t.getAttribute('aria-label'); return b; }));
  root.parentElement.append(old);
  const today = rect(old);
  old.remove();
  return { box: rect(root), today, tiles: tiles.length, outside, clipped };
})()`;

const FOCUSED = `document.activeElement ? (document.activeElement.getAttribute('aria-label') || document.activeElement.id || document.activeElement.tagName) : ''`;

async function shot(page: Page, name: string): Promise<void> {
  await frames(page);
  if (!SHOT_DIR) return;
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: `${SHOT_DIR}/${name}.png` });
}

async function koFoe(page: Page): Promise<void> {
  const [me] = await characters(page, 0);
  const [foe] = await characters(page, 1);
  if (!me || !foe) throw new Error('both fighters must be in the arena');
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(me.id)}, 300, 360, 0); a.place(${String(foe.id)}, 900, 360, 4); a.setMeter(0, 1000); a.setHp(${String(foe.id)}, 1); a.step(1, [${String(SUPER)}, 0]); a.step(${String(90 + KO_TO_ROUND_END)}); })()`);
}

async function openPicker(page: Page, label: string): Promise<Measure> {
  await page.keyboard.press('j');
  await expect(page.locator('#joinIn button.joinInTile')).toHaveCount(24);
  await frames(page);
  const m = await page.evaluate<Measure>(MEASURE);
  console.log(`${label}: ${JSON.stringify(m)}`);
  expect.soft(m.outside, `${label}: tiles outside the box or the window`).toEqual([]);
  expect.soft(m.clipped, `${label}: clipped names`).toEqual([]);
  return m;
}

for (const [width, height] of [[1280, 720], [900, 700], [800, 1000]] as const) {
  const size = `${String(width)}x${String(height)}`;
  test(`join picker look at ${size}`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption('sindarosa');
    await page.getByLabel('AI race').selectOption('rokcore');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await page.evaluate(`window.__TTE__.arena.step(${String(INTRO + 60)})`);
    await expect(page.locator('#joinIn')).toContainText('Press to join in');
    await frames(page);
    const prompt = await page.locator('#joinIn').boundingBox();
    console.log(`${size} prompt: ${JSON.stringify(prompt)}`);
    await shot(page, `prompt-${size}`);
    const before = await page.evaluate<string>(FOCUSED);

    await openPicker(page, `${size} fight`);
    const first = await page.evaluate<string>(FOCUSED);
    await shot(page, `fight-${size}`);
    await page.locator('#joinIn button.joinInTile').nth(11).hover();
    await page.keyboard.press('Tab');
    const second = await page.evaluate<string>(FOCUSED);
    expect(second).not.toBe(first);
    await shot(page, `fight-hover-tab-${size}`);
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate<string>(FOCUSED)).toBe(first);
    await page.mouse.move(2, height - 2);
    await page.keyboard.press('Escape');
    await expect(page.locator('#joinIn')).toContainText('Press to join in');
    console.log(`${size} focus: before=${before} open=${first} tab=${second} closed=${await page.evaluate<string>(FOCUSED)}`);
    console.log(`${size} modal after Escape: ${String(await page.locator('[aria-modal="true"]:visible').count())}`);

    await koFoe(page);
    await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
    await koFoe(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Victory!' })).toBeVisible();
    await waitFor(page, 'Phaser teardown settled', 'window.__TTE__.settled()');
    await expect(page.locator('#joinIn')).toContainText('Press to join in');
    await shot(page, `results-prompt-${size}`);
    const rematch = await page.evaluate<string>(FOCUSED);
    await openPicker(page, `${size} results`);
    await shot(page, `results-${size}`);
    await page.keyboard.press('Escape');
    await expect(page.locator('#joinIn')).toContainText('Press to join in');
    expect(await page.evaluate<string>(FOCUSED)).toBe(rematch);

    // Enter on a focused tile (keyboard pick) in one size, a mouse click in the others: the match restarts with two players.
    await openPicker(page, `${size} pick`);
    if (width === 900) await page.keyboard.press('Enter');
    else await page.locator('#joinIn button[aria-label="Echo (air)"]').click();
    await waitForArena(page);
    await expect(page.locator('#joinIn')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
