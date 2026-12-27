import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// TEMPORARY screenshot spec (idea team-fight-play-check-1227). Removed before the final commit.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
const ASSIST = 1 << 17;
const SUPER = 1 << 13;

async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  await page.screenshot({ path: `${DIR}/${name}.png` });
}
const run = (page: Page, code: string): Promise<unknown> => page.evaluate(`(() => { const a = window.__TTE__.arena; ${code} })()`);
const step = (page: Page, n: number, cmd = 0): Promise<unknown> => run(page, `a.step(${String(n)}, [${String(cmd)}, 0])`);

/** One line of state per shot, printed to the log: drawn bodies, characters in play, HUD words. */
async function state(page: Page, label: string): Promise<void> {
  await frames(page);
  const s = await page.evaluate<string>(`(() => { const a = window.__TTE__.arena; return JSON.stringify({ tick: a.tick, drawn: a.fx().tints.map((t) => t.id), chars: a.characters().map((c) => [c.id, c.team, Math.round(c.x), Math.round(c.y), c.hp]), notice: a.swapNotice(), hud: a.hudTextSizes().map((t) => t.text).filter((t) => /ASSIST|IN |BENCH|TAG/.test(t)) }); })()`);
  console.log(`STATE ${label} ${s}`);
}
async function look(page: Page, name: string): Promise<void> {
  await state(page, name);
  await shot(page, name);
}

async function enter(page: Page, size: '2' | '3'): Promise<void> {
  await page.addInitScript(`(() => { const real = window.setTimeout.bind(window); window.setTimeout = (fn, ms, ...a) => real(fn, ms === 2500 ? 600000 : ms, ...a); })()`);
  await page.goto('/?manual=1&seed=7&ff=arcade#arcade');
  await page.getByLabel('Team').selectOption(size);
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('Your partner (2v2)').selectOption('curomo');
  if (size === '3') await page.getByLabel('Your third hero (3v3)').selectOption('pax');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await step(page, 110);
  await page.locator('#firstRunHint:not(.firstRunWait)').waitFor({ state: 'attached', timeout: 90_000 });
  await page.getByRole('button', { name: 'Got it' }).click();
  await frames(page);
}

for (const [width, height] of [[1280, 720], [1024, 768]] as const) {
  const w = String(width);
  test.describe(`width ${w}`, () => {
    test.use({ viewport: { width, height } });
    test.beforeEach(() => {
      test.setTimeout(240_000);
    });

    test(`2v2 arrive, act, leave ${w}`, async ({ page }) => {
      const errors = collectErrors(page);
      await enter(page, '2');
      await step(page, 1, ASSIST);
      await step(page, 3);
      await look(page, `a1-arrive-${w}`);
      await step(page, 12);
      await look(page, `a2-act-${w}`);
      await step(page, 14);
      await look(page, `a3-stay-${w}`);
      await step(page, 90);
      await look(page, `a4-left-${w}`);
      expect.soft(errors).toEqual([]);
    });

    test(`2v2 before the fix ${w}`, async ({ page }) => {
      await page.addInitScript('window.tteTmpBefore = true');
      await enter(page, '2');
      await step(page, 1, ASSIST);
      await step(page, 15);
      await look(page, `a0-before-${w}`);
    });

    test(`2v2 assist then tag ${w}`, async ({ page }) => {
      const errors = collectErrors(page);
      await enter(page, '2');
      await step(page, 1, ASSIST);
      await step(page, 2);
      await page.keyboard.down('Digit9');
      await run(page, 'a.stepLive(1)');
      await page.keyboard.up('Digit9');
      await look(page, `b1-tag-during-${w}`);
      await step(page, 110);
      await page.keyboard.down('Digit9');
      await run(page, 'a.stepLive(1)');
      await page.keyboard.up('Digit9');
      await step(page, 6);
      await look(page, `b2-tag-after-${w}`);
      expect.soft(errors).toEqual([]);
    });

    test(`2v2 point knocked out with the assist out ${w}`, async ({ page }) => {
      const errors = collectErrors(page);
      await enter(page, '2');
      await step(page, 1, ASSIST);
      await step(page, 20);
      await run(page, 'a.setHp(a.characters().find((c) => c.team === 0).id, 0); a.step(1)');
      await look(page, `c1-ko-${w}`);
      await step(page, 12);
      await look(page, `c2-ko-12-${w}`);
      await step(page, 120);
      await look(page, `c3-ko-later-${w}`);
      expect.soft(errors).toEqual([]);
    });

    test(`2v2 super with the assist out ${w}`, async ({ page }) => {
      const errors = collectErrors(page);
      await enter(page, '2');
      await run(page, 'const [m, f] = a.characters(); a.place(m.id, 420, m.y, 0); a.place(f.id, 760, f.y, 4); a.setMeter(0, 1000)');
      await step(page, 1, ASSIST);
      await step(page, 14);
      await step(page, 1, SUPER);
      await step(page, 3);
      await frames(page);
      await expect.poll(async () => { await frames(page); return page.evaluate('window.__TTE__.arena.superFx().then((f) => f && f.name)'); }).toBeTruthy();
      await look(page, `d1-super-${w}`);
      await step(page, 24);
      await look(page, `d2-super-hit-${w}`);
      await step(page, 100);
      await look(page, `d3-super-after-${w}`);
      expect.soft(errors).toEqual([]);
    });

    test(`2v2 the computer calls its assist ${w}`, async ({ page }) => {
      const errors = collectErrors(page);
      await enter(page, '2');
      let called = false;
      for (let i = 0; i < 150 && !called; i++) {
        await run(page, 'a.stepLive(6)');
        await frames(page);
        called = await page.evaluate<boolean>(`window.__TTE__.arena.hudTextSizes().filter((t) => /^ASSIST (IN|ON)$/.test(t.text) && t.x > window.innerWidth / 2).length > 0`);
      }
      console.log(`STATE computer called=${String(called)}`);
      await look(page, `e1-ai-call-${w}`);
      await run(page, 'a.stepLive(16)');
      await look(page, `e2-ai-act-${w}`);
      expect.soft(errors).toEqual([]);
    });

    test(`3v3 hud, tag the third hero, knockout with the assist out ${w}`, async ({ page }) => {
      const errors = collectErrors(page);
      await enter(page, '3');
      await look(page, `f1-hud-${w}`);
      await page.keyboard.down('Digit0');
      await run(page, 'a.stepLive(1)');
      await page.keyboard.up('Digit0');
      await step(page, 8);
      await look(page, `f2-third-in-${w}`);
      await step(page, 120);
      await step(page, 1, ASSIST);
      await step(page, 20);
      await look(page, `f3-assist-${w}`);
      await run(page, 'a.setHp(a.characters().find((c) => c.team === 0).id, 0); a.step(1)');
      await step(page, 12);
      await look(page, `f4-ko-${w}`);
      await step(page, 100);
      await look(page, `f5-ko-later-${w}`);
      expect.soft(errors).toEqual([]);
    });

    test(`versus team select for two players ${w}`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.goto('/?manual=1&seed=7#arcade');
      await page.getByLabel('Who plays').selectOption('local');
      for (const size of ['2', '3']) {
        await page.getByLabel('Team').selectOption(size);
        const help = page.locator('#arcadeLocalHelp');
        if ((await help.getAttribute('open')) === null) await help.locator('summary').click();
        await frames(page);
        await page.screenshot({ path: `${DIR}/g-local-${size}-${w}.png`, fullPage: true });
        const clipped = await page.evaluate<string>(`JSON.stringify([...document.querySelectorAll('.vsPads, .heroHint, #arcadeLocalHelp summary')].filter((n) => n.offsetParent).map((n) => { const r = n.getBoundingClientRect(); return { t: n.textContent.slice(0, 30), l: Math.round(r.left), r: Math.round(r.right), over: n.scrollWidth - n.clientWidth }; }))`);
        console.log(`STATE pads ${size} ${w} ${clipped}`);
        await page.locator('#arcadeLocalHelp').scrollIntoViewIfNeeded();
        await shot(page, `g-local-${size}-help-${w}`);
        await page.locator('.vsPads').scrollIntoViewIfNeeded();
        await shot(page, `g-local-${size}-padline-${w}`);
      }
      await page.getByLabel('Who plays').selectOption('ai');
      await look_dom(page, `g-ai-3-${w}`);
      expect.soft(errors).toEqual([]);
    });
  });
}

async function look_dom(page: Page, name: string): Promise<void> {
  await frames(page);
  await page.screenshot({ path: `${DIR}/${name}.png`, fullPage: true });
}
