import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compareAxeModerate, type AxeCounts } from './helpers/axe-ratchet';
import {
  characters,
  collectErrors,
  fixture,
  goToHash,
  killEnemy,
  seedViaGameMaster,
  skipCinematic,
  START,
  startBattle,
  waitForRoute,
} from './parity/helpers';

const MODERATE: AxeCounts = JSON.parse(readFileSync(fileURLToPath(new URL('./fixtures/axe-moderate.json', import.meta.url)), 'utf8')) as AxeCounts;

/** Runs axe over the current page: zero serious or critical violations, and moderate findings may not rise (ratchet). */
async function audit(page: Page, name: string): Promise<void> {
  const result = await new AxeBuilder({ page }).analyze();
  const moderate = result.violations.filter((v) => v.impact === 'moderate');
  const count = moderate.reduce((n, v) => n + v.nodes.length, 0);
  const ratchet = compareAxeModerate(MODERATE, name, count);
  const ids = moderate.map((v) => v.id).join(', ');
  console.log(`axe-moderate ${JSON.stringify(name)}: ${String(count)} [${ids}]`);
  await test.info().attach(`axe-moderate ${name}`, { body: `${String(count)}\n${ids}\n${ratchet.hints.join('\n')}`, contentType: 'text/plain' });
  expect(ratchet.failures, `${name}: ${ids}`).toEqual([]);
  const bad = result.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${String(v.impact)}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
  expect(bad, `${name}: ${bad.join('\n')}`).toEqual([]);
}

async function show(page: Page, hash: string): Promise<void> {
  await goToHash(page, hash);
  await page.locator('#menu .menuPage').waitFor();
}

test.describe('axe-core audit of every DOM screen', () => {
  let errors: string[] = [];
  test.beforeEach(({ page }) => {
    errors = collectErrors(page);
  });
  test.afterEach(() => {
    expect(errors).toEqual([]);
  });

  test('document has a language and a title', async ({ page }) => {
    await page.goto('/');
    expect(await page.evaluate<string>(`document.documentElement.lang`)).toBe('en');
    expect(await page.title()).not.toBe('');
  });

  test('menus with a chapter-3 save', async ({ page }) => {
    const save = fixture('v0-ch3');
    await seedViaGameMaster(page, save);
    await goToHash(page, '#main');
    await page.locator('#menu .mainMenuList').waitFor();
    await audit(page, 'main menu');
    for (const [hash, name] of [
      ['#garrison', 'garrison'],
      ['#settings', 'settings'],
      ['#currentObjectives', 'objectives'],
      ['#wiki', 'wiki'],
      ['#keyBindings', 'key bindings'],
      ['#about', 'about'],
      ['#race_fiara', 'race details'],
      ['#gameMaster', 'game master'],
    ] as const) {
      await show(page, hash);
      await audit(page, name);
    }
    await show(page, `#character_${save.garrison[0]?.id ?? ''}`);
    await audit(page, 'character details');
    await show(page, '#garrison');
    await page.locator('#garrisonTable .garrisonRow').first().click();
    await audit(page, 'garrison with a selection');
  });

  test('empty save: main menu, garrison, objectives, unknown race', async ({ page }) => {
    await page.goto(START);
    await page.locator('#menu .mainMenuList').waitFor();
    await audit(page, 'main menu (no save)');
    for (const hash of ['#garrison', '#currentObjectives', '#race_nope', '#character_nope']) {
      await show(page, hash);
      await audit(page, hash);
    }
  });

  test('results screen after a win and settings with high contrast', async ({ page }) => {
    await seedViaGameMaster(page, fixture('v0-ch3'));
    await startBattle(page, 'enterPracticeContainer');
    await killEnemy(page);
    await waitForRoute(page, '#victory');
    await page.locator('#menu .menuPage').waitFor();
    await audit(page, 'victory');
    await show(page, '#settings');
    await page.getByLabel('High contrast').check();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await waitForRoute(page, '#main');
    await show(page, '#settings');
    expect(await page.evaluate<string>(`document.documentElement.dataset.highContrast`)).toBe('true');
    await audit(page, 'settings (high contrast)');
  });

  // A bare #defeat goes to the main menu (c4d99dba4a): a lost fight's results are on #victory, so lose one to audit them.
  test('results screen after a loss', async ({ page }) => {
    await seedViaGameMaster(page, fixture('v0-ch3'));
    await startBattle(page, 'enterPracticeContainer');
    const [own] = await characters(page, 0);
    await page.evaluate(`window.__TTE__.arena.setHp(${String(own?.id)}, 0); window.__TTE__.arena.step(1)`);
    await waitForRoute(page, '#victory');
    await page.getByRole('heading', { name: 'Defeat', exact: true }).waitFor();
    await audit(page, 'defeat');
  });

  test('story mode and new game cinematics', async ({ page }) => {
    await page.goto(`${START}#storyMode`);
    await page.locator('#cinematic #game canvas').waitFor();
    await audit(page, 'story mode');
    await skipCinematic(page);
    await waitForRoute(page, '#main');
    await page.evaluate(`window.__TTE__.settled()`);
    await goToHash(page, '#newGame');
    await page.locator('#cinematic #game canvas').waitFor();
    await audit(page, 'new game');
    await skipCinematic(page);
    await waitForRoute(page, '#garrison');
  });
});
