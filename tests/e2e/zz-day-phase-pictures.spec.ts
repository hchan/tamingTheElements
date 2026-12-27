import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { INTRO } from './support/arcade-tag';
import { framesN, waitForArena } from './support/wait';

// TEMPORARY picture spec (round 2) for the day phase go-live branch. Removed after the pictures are read.
const DIR = process.env['SHOT_DIR'] ?? 'test-results/day-phase';
const URL12 = '/?manual=1&seed=12&ff=arcade,fastAnnounce';

test.use({ viewport: { width: 1280, height: 720 } });
test.beforeAll(() => {
  mkdirSync(DIR, { recursive: true });
});

const shot = async (page: Page, name: string): Promise<void> => {
  await framesN(page, 4);
  await page.screenshot({ path: `${DIR}/${name}.png` });
};
const idle = async (page: Page, ticks: number): Promise<void> => {
  for (let done = 0; done < ticks; done += 25) {
    await page.evaluate(`window.__TTE__.arena.step(${String(Math.min(25, ticks - done))}, [0, 0])`);
    await framesN(page, 6);
  }
};
const note = (name: string, text: string): void => {
  writeFileSync(`${DIR}/${name}.txt`, `${text}\n`);
  process.stdout.write(`NOTE ${name}: ${text}\n`);
};
const spoken = (page: Page): Promise<string> => page.evaluate<string>(`window.__TTE__.announcer.history().join(' | ')`);

test('intro without the chip, chip after it, spoken phase line', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.goto(`${URL12}#arcade`);
  await page.getByLabel('Team').selectOption('1');
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(10, [0, 0])`);
  await shot(page, '20-intro-cards');
  await idle(page, INTRO + 20);
  await shot(page, '21-after-intro');
  await idle(page, 800);
  await expect.poll(() => spoken(page)).toContain('Dawn: Air favoured.');
  note('22-spoken', await spoken(page));
  expect(errors).toEqual([]);
});

test('Fiara hero panel numbers', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`/?manual=1&seed=7&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('fiara');
  const details = page.locator('details.heroDetails').first();
  await details.scrollIntoViewIfNeeded();
  if ((await details.getAttribute('open')) === null) {
    await details.locator('summary.heroDetailsTitle').focus();
    await page.keyboard.press('Enter');
  }
  await expect(details).toHaveAttribute('open', '');
  await expect(details).toContainText('Fireball');
  await details.screenshot({ path: `${DIR}/23-hero-fiara.png` });
  note('23-hero-fiara', await details.innerText());
  expect(errors).toEqual([]);
});
