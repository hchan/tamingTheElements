import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors, waitForRoute } from './parity/helpers';
import { INTRO, live, liveLog, recordLive, tag } from './support/arcade-tag';
import { framesN, waitForArena } from './support/wait';

// TEMPORARY picture spec for the day phase go-live branch. Removed after the pictures are read.
const DIR = process.env['SHOT_DIR'] ?? 'test-results/day-phase';
const URL12 = '/?manual=1&seed=12&ff=arcade';

test.use({ viewport: { width: 1280, height: 720 } });
test.beforeAll(() => {
  mkdirSync(DIR, { recursive: true });
});

const shot = async (page: Page, name: string): Promise<void> => {
  await framesN(page, 4);
  await page.screenshot({ path: `${DIR}/${name}.png` });
};
const idle = async (page: Page, ticks: number): Promise<void> => {
  for (let done = 0; done < ticks; done += 50) await page.evaluate(`window.__TTE__.arena.step(${String(Math.min(50, ticks - done))}, [0, 0])`);
};
const note = (name: string, text: string): void => {
  writeFileSync(`${DIR}/${name}.txt`, `${text}\n`);
  process.stdout.write(`NOTE ${name}: ${text}\n`);
};

async function fight(page: Page, team: '1' | '2'): Promise<void> {
  await page.goto(`${URL12}#arcade`);
  await page.getByLabel('Team').selectOption(team);
  await page.getByLabel('Your race').selectOption('sindarosa');
  if (team === '2') await page.getByLabel('Your partner (2v2)').selectOption('pax');
  await page.getByLabel('AI race').selectOption('fiara');
  await recordLive(page);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
}

test('chip in a 1v1, before and after a phase change', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await fight(page, '1');
  await idle(page, INTRO + 30);
  await shot(page, '01-1v1-opening');
  await idle(page, 700 - (INTRO + 30));
  await shot(page, '02-1v1-before-change');
  await idle(page, 200);
  await shot(page, '03-1v1-after-change');
  await page.waitForTimeout(2_000);
  note('03-live-lines', await liveLog(page));
  expect(errors).toEqual([]);
});

test('chip in a 2v2 beside the other status chips', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await fight(page, '2');
  await idle(page, INTRO + 30);
  await shot(page, '04-2v2-idle');
  await page.evaluate(`window.__TTE__.arena.setWeather(1, 0); window.__TTE__.arena.setWeatherCharge(1, 1000); window.__TTE__.arena.setMeter(0, 3000); window.__TTE__.arena.setMeter(1, 3000)`);
  await page.keyboard.down('Digit9');
  await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
  await page.keyboard.up('Digit9');
  await page.evaluate(`window.__TTE__.arena.step(20)`);
  await shot(page, '05-2v2-weather-tag');
  note('05-tag', JSON.stringify((await tag(page))?.lines));
  await page.evaluate(`window.__TTE__.arena.step(120)`);
  await shot(page, '06-2v2-fighting');
  note('06-live', await live(page));
  expect(errors).toEqual([]);
});

for (const [name, seed, stage] of [
  ['07-tour-card-small-hours', 12, 0],
  ['08-tour-card-last-stage', 7, 8],
] as const) {
  test(`World Tour card ${name}`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`${URL12}#main`);
    await page.evaluate(`localStorage.setItem('tte.tour.v1', '{"v":1,"seed":${String(seed)},"hero":["fiara","rokcore","curomo"],"stage":${String(stage)},"continues":3,"status":"playing"}')`);
    await page.goto(`/?manual=1&seed=7&ff=arcade#tour`);
    await page.getByRole('button', { name: 'Resume' }).click();
    const card = page.locator('#tourStage');
    await expect(card).toBeVisible();
    await shot(page, name);
    await card.screenshot({ path: `${DIR}/${name}-card.png` });
    note(name, await card.innerText());
    expect(errors).toEqual([]);
  });
}

test('Guide weather line and Help page height', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=7#help');
  await waitForRoute(page, '#help');
  const helpHeight = await page.evaluate<number>('document.documentElement.scrollHeight');
  await page.screenshot({ path: `${DIR}/09-help-full.png`, fullPage: true });
  await page.locator('#menu').getByRole('link', { name: 'Guide' }).click();
  await waitForRoute(page, '#guide');
  const heading = page.locator('#guideWeatherHeading');
  await heading.scrollIntoViewIfNeeded();
  await page.evaluate(`document.getElementById('guideWeatherHeading').scrollIntoView({ block: 'start' })`);
  await shot(page, '10-guide-weather');
  const size = await page.evaluate<string>(
    `(() => { const s = document.getElementById('guideWeatherHeading').closest('section'); const p = s.querySelector('p'); return JSON.stringify({ guideHeight: document.documentElement.scrollHeight, pageWidth: document.documentElement.scrollWidth, p: [p.scrollWidth, p.clientWidth, p.scrollHeight, p.clientHeight], text: p.textContent }); })()`,
  );
  note('10-sizes', `helpHeight ${String(helpHeight)} ${size}`);
  expect(helpHeight).toBeLessThanOrEqual(2100);
  expect(errors).toEqual([]);
});

test('hero panel numbers', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`/?manual=1&seed=7&ff=arcade#arcade`);
  for (const [i, hero] of ['Fiara', 'Sindarosa'].entries()) {
    await page.locator('.heroTile', { hasText: hero }).click();
    const details = page.locator('details.heroDetails').first();
    await details.scrollIntoViewIfNeeded();
    if ((await details.getAttribute('open')) === null) {
      await details.locator('summary.heroDetailsTitle').focus();
      await page.keyboard.press('Enter');
    }
    await expect(details).toHaveAttribute('open', '');
    await expect(details).toContainText('damage');
    await details.screenshot({ path: `${DIR}/1${String(i + 1)}-hero-${hero.toLowerCase()}.png` });
    note(`1${String(i + 1)}-hero-${hero.toLowerCase()}`, await details.innerText());
    await page.goto(`/?manual=1&seed=7&ff=arcade#arcade`);
  }
  expect(errors).toEqual([]);
});
