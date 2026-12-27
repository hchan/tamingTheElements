import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// TEMPORARY screenshot spec (idea team-select-and-tag-text-overlap-1227). Removed before the final commit.
const DIR = '.scratch/headless-shots';
const OLD_CSS = '#menu #arcadePick > #arcadeIntro { align-self: center !important; position: static !important; z-index: auto !important; background: rgb(24 22 48 / 0.76) !important; box-shadow: 0 0 0 4px rgb(24 22 48 / 0.76) !important; border-radius: 6px !important; }';

async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  await page.screenshot({ path: `${DIR}/${name}.png` });
}
const run = (page: Page, code: string): Promise<unknown> => page.evaluate(`(() => { const a = window.__TTE__.arena; ${code} })()`);
const step = (page: Page, n: number): Promise<unknown> => run(page, `a.step(${String(n)}, [0, 0])`);

async function enter(page: Page, size: '2' | '3'): Promise<void> {
  await page.addInitScript(`(() => { const real = window.setTimeout.bind(window); window.setTimeout = (fn, ms, ...a) => real(fn, ms === 2500 ? 600000 : ms, ...a); })()`);
  await page.goto('/?manual=1&seed=7&ff=arcade#arcade');
  await page.getByLabel('Team').selectOption(size);
  await page.getByLabel('Your race').selectOption('curomo');
  await page.getByLabel('Your partner (2v2)').selectOption('sindarosa');
  if (size === '3') await page.getByLabel('Your third hero (3v3)').selectOption('pax');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await step(page, 110);
  await page.locator('#firstRunHint:not(.firstRunWait)').waitFor({ state: 'attached', timeout: 90_000 });
  await page.getByRole('button', { name: 'Got it' }).click();
  await frames(page);
}

/** The same held moment, without the orb row floor and then with it; the call's box and the orb words go to the log. */
async function pair(page: Page, name: string): Promise<void> {
  for (const before of [true, false]) {
    await page.evaluate(`window.tteTmpBefore = ${String(before)}`);
    await frames(page);
    const state = await page.evaluate<string>(`(async () => { const a = window.__TTE__.arena; const t = await a.tag(); return JSON.stringify({ call: t && t.call, box: t && t.callBox, orbs: a.hudTextSizes().filter((x) => / orbs?$/.test(x.text)) }); })()`);
    console.log(`STATE ${before ? 'before' : 'after'} ${name} ${state}`);
    await shot(page, `${before ? 'before' : 'after'}-${name}`);
  }
}

for (const [width, height] of [[1280, 720], [1024, 768]] as const) {
  const w = String(width);
  test.describe(`width ${w}`, () => {
    test.use({ viewport: { width, height } });
    test.beforeEach(() => {
      test.setTimeout(240_000);
    });

    for (const size of ['2', '3'] as const) {
      test(`tag-in call ${size}v${size} both sides ${w}`, async ({ page }) => {
        const errors = collectErrors(page);
        await enter(page, size);
        for (const team of [0, 1]) {
          // Put the point hero high, so the call rides up towards the orb row, then knock it out.
          await run(page, `const c = a.characters().find((x) => x.team === ${String(team)}); a.place(c.id, c.x, c.y - 150, c.team === 0 ? 0 : 4); a.setHp(c.id, 0); a.step(1)`);
          await step(page, 2);
          await pair(page, `call-${size}v${size}-side${String(team)}-pop-${w}`);
          await step(page, 12);
          await pair(page, `call-${size}v${size}-side${String(team)}-settled-${w}`);
          await step(page, 120);
        }
        expect.soft(errors).toEqual([]);
      });
    }

    test(`versus team select scrolled ${w}`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.goto('/?manual=1&seed=7#arcade');
      await page.getByLabel('Who plays').selectOption('local');
      for (const size of ['2', '3']) {
        await page.getByLabel('Team').selectOption(size);
        const help = page.locator('#arcadeLocalHelp');
        if ((await help.getAttribute('open')) === null) await help.locator('summary').click();
        await page.locator('.vsPads').scrollIntoViewIfNeeded();
        await shot(page, `after-select-${size}-${w}`);
        await page.evaluate(`(() => { const s = document.createElement('style'); s.id = 'tmpOld'; s.textContent = ${JSON.stringify(OLD_CSS)}; document.head.append(s); })()`);
        await shot(page, `before-select-${size}-${w}`);
        await page.evaluate(`document.getElementById('tmpOld')?.remove()`);
      }
      await page.getByLabel('Who plays').selectOption('ai');
      await page.evaluate(`(() => { const n = document.querySelector('.pickScroll'); if (n) n.scrollTop = 160; })()`);
      await shot(page, `after-select-ai-${w}`);
      expect.soft(errors).toEqual([]);
    });
  });
}
