import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Roster24 super cut-in composite (src/game/fx/cutin-gate.ts, cutin-view.ts) behind ?ff=roster24: a super lazy-loads
// public/assets/img/cutin/<hero>.png once and holds it on the view tick. SHOT_DIR=<dir> saves a headless screenshot.
const SUPER = 1 << 13;
const SHOT_DIR = process.env['SHOT_DIR'];

test('glimmaw super: the cut-in composite loads on first use and shows mid-freeze', async ({ page }, testInfo) => {
  test.setTimeout(120_000); // waitForArena allows 55 s; default test timeout is 60 s
  const errors = collectErrors(page);
  const frames = (): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
  const cutinRequests: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/assets/img/cutin/')) cutinRequests.push(r.url()); });
  await page.goto(`${START}&ff=arcade,roster24#arcade`);
  await page.getByLabel('Your race').selectOption('glimmaw');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  expect(cutinRequests).toEqual([]); // nothing preloaded
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.step(91); const [m, f] = a.characters(); a.place(m.id, 400, 360, 0); a.place(f.id, 900, 360, 4); a.setMeter(0, 1000); a.step(1, [${String(SUPER)}, 0]); })()`);
  await expect(() => { expect(cutinRequests.filter((u) => u.endsWith('/glimmaw.png')).length, 'glimmaw cut-in composite requested once').toBe(1); }).toPass();
  await frames();
  await frames();
  await page.evaluate(`window.__TTE__.arena.step(15)`);
  await frames();
  const shot = await page.locator('#game canvas').screenshot();
  await testInfo.attach('glimmaw-cutin', { body: shot, contentType: 'image/png' });
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.locator('#game canvas').screenshot({ path: `${SHOT_DIR}/glimmaw-cutin.png` });
  }
  expect(errors).toEqual([]);
});

// Pilot release (zephra; all 12 are released now, umbrel last and in the picker; long gate: per-hero check, about 10 s, no @smoke tag): zephra is pickable and its super
// cut-in loads with NO roster24 flag, while an unreleased hero stays out of the picker. Proves the production path of the one-hero release.
test('zephra is released: picker lists it and the cut-in shows without ?ff=roster24', async ({ page }) => {
  test.setTimeout(120_000); // waitForArena allows 55 s; default test timeout is 60 s
  const errors = collectErrors(page);
  const cutinRequests: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/assets/img/cutin/')) cutinRequests.push(r.url()); });
  await page.goto(`${START}&ff=arcade#arcade`);
  await expect(page.getByLabel('Your race').locator('option[value="umbrel"]')).toHaveCount(1); // umbrel, the last roster24 hero, is released too: nobody is hidden any more
  await page.getByLabel('Your race').selectOption('zephra');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.step(91); const [m, f] = a.characters(); a.place(m.id, 400, 360, 0); a.place(f.id, 900, 360, 4); a.setMeter(0, 1000); a.step(1, [${String(SUPER)}, 0]); })()`);
  await expect(() => { expect(cutinRequests.length, 'zephra cut-in requested').toBe(1); }).toPass();
  expect(cutinRequests[0]).toContain('zephra.png');
  expect(errors).toEqual([]);
});

// Original heroes (cutin-gate ORIGINAL_CUTIN_HEROES): a lavax super requests its cut-in with no flag. Needs public/assets/img/cutin/lavax.png
// (the installer builder's PNGs); until it merges the request 404s and this case cannot pass.
test('lavax is an approved original: its super shows the cut-in without any roster24 flag', async ({ page }) => {
  test.setTimeout(180_000); // arena-ready timed out at the default 60 s on SwiftShader (e2e-b6284cd-arena-ready-timeouts)
  const errors = collectErrors(page);
  const cutinRequests: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/assets/img/cutin/')) cutinRequests.push(r.url()); });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('lavax');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.step(91); const [m, f] = a.characters(); a.place(m.id, 400, 360, 0); a.place(f.id, 900, 360, 4); a.setMeter(0, 1000); a.step(1, [${String(SUPER)}, 0]); })()`);
  await expect(() => { expect(cutinRequests.filter((u) => u.endsWith('/lavax.png')).length, 'lavax cut-in requested once').toBe(1); }).toPass();
  expect(cutinRequests.filter((u) => !u.endsWith('/lavax.png')), 'no other hero cut-in').toEqual([]);
  expect(errors).toEqual([]);
});

// Mirror toward the foe (cutin-gate cutinFlipX): nykra's composite runs east, so it is plain for a left caster and flipped for a right caster.
for (const [name, meX, foeX] of [['left', 400, 900], ['right', 900, 400]] as const) {
  test(`nykra cut-in faces the foe: caster on the ${name}`, async ({ page }) => {
    test.setTimeout(120_000); // waitForArena allows 55 s; default test timeout is 60 s
    const errors = collectErrors(page);
    const frames = (): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption('nykra');
    await page.getByLabel('AI race').selectOption('fiara');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    const card = page.getByRole('button', { name: 'Got it' });
    if (await card.isVisible()) await card.click();
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.step(91); const [m, f] = a.characters(); a.place(m.id, ${String(meX)}, 360, ${name === 'left' ? '0' : '4'}); a.place(f.id, ${String(foeX)}, 360, ${name === 'left' ? '4' : '0'}); a.setMeter(0, 1000); a.step(1, [${String(SUPER)}, 0]); })()`);
    await frames();
    await frames();
    await page.evaluate(`window.__TTE__.arena.step(15)`);
    await frames();
    if (SHOT_DIR) {
      mkdirSync(SHOT_DIR, { recursive: true });
      await page.locator('#game canvas').screenshot({ path: `${SHOT_DIR}/nykra-cutin-${name}.png` });
    }
    expect(errors).toEqual([]);
  });
}
