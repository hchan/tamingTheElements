import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { frames, waitFor, waitForArena } from './support/wait';

// TEMPORARY (result-and-defeat-screens-1227): pictures of the Versus result screen and the two Tour cards. Removed before the merge.
const DIR = '.scratch/shots/rds';
const SUPER = 1 << 13;
const INTRO = 71;
const KO_TO_ROUND_END = 30 + 120 + 60;
const VARIANTS = [
  { tag: '720', width: 1280, height: 720, motion: 'no-preference', contrast: 'no-preference' },
  { tag: '1080', width: 1920, height: 1080, motion: 'no-preference', contrast: 'no-preference' },
  { tag: '720-reduced', width: 1280, height: 720, motion: 'reduce', contrast: 'no-preference' },
  { tag: '720-contrast', width: 1280, height: 720, motion: 'no-preference', contrast: 'more' },
] as const;
type Variant = (typeof VARIANTS)[number];

async function setup(page: Page, v: Variant): Promise<void> {
  await page.setViewportSize({ width: v.width, height: v.height });
  await page.emulateMedia({ reducedMotion: v.motion, contrast: v.contrast });
}

async function shot(page: Page, name: string, v: Variant): Promise<void> {
  await page.evaluate(`window.__TTE__.settled()`);
  await page.waitForLoadState('networkidle');
  await page.evaluate(`Promise.all([...document.images].map((i) => i.decode().catch(() => undefined))).then(() => true)`);
  await frames(page);
  await waitFor(page, 'finite animations done', `document.getAnimations().every((a) => a.playState !== 'running' || a.effect.getComputedTiming().iterations === Infinity)`);
  await frames(page);
  mkdirSync(DIR, { recursive: true });
  await page.screenshot({ path: `${DIR}/${name}-${v.tag}.png` });
  const m = await page.evaluate<{ sh: number; ih: number; boxes: string }>(`(() => ({
    sh: document.scrollingElement.scrollHeight, ih: innerHeight,
    boxes: JSON.stringify([...document.querySelectorAll('.matchEndCard > :first-child, .matchEndName, .matchEndActions > *, .tourPanelCard, .tourPanelActions > *')]
      .map((e) => { const r = e.getBoundingClientRect(); return [e.className.slice(0, 40), Math.round(r.width), Math.round(r.height), Math.round(r.bottom)]; })),
  }))()`);
  console.log(`BOXES ${name}-${v.tag} ${String(m.sh)}/${String(m.ih)} ${m.boxes}`);
  expect.soft(m.sh, `${name} ${v.tag} scrolls`).toBeLessThanOrEqual(m.ih);
}

async function fight(page: Page, me: string, foe: string, size = '1'): Promise<void> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption(me);
  await page.getByLabel('AI race').selectOption(foe);
  await page.getByLabel('Team').selectOption(size);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
}

const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)})`);

async function koRound(page: Page, side: 'win' | 'lose' | 'draw'): Promise<boolean> {
  const [me] = await characters(page, 0);
  const [foe] = await characters(page, 1);
  if (!me || !foe) return false; // the match is over and the arena is going
  await step(page, INTRO);
  if (side === 'draw') {
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setHp(${String(me.id)}, 0); a.setHp(${String(foe.id)}, 0); a.step(1); a.step(${String(KO_TO_ROUND_END)}); })()`);
    return true;
  }
  const win = side === 'win';
  const places = win ? ['300, 360, 0', '900, 360, 4'] : ['900, 360, 4', '300, 360, 0'];
  const inputs = win ? `[${String(SUPER)}, 0]` : `[0, ${String(SUPER)}]`;
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(me.id)}, ${String(places[0])}); a.place(${String(foe.id)}, ${String(places[1])}); a.setMeter(${String(win ? 0 : 1)}, 1000); a.setHp(${String((win ? foe : me).id)}, ${win ? '1' : '0'}); a.step(1, ${inputs}); a.step(${String(90 + KO_TO_ROUND_END)}); })()`);
  return true;
}

const results = async (page: Page): Promise<boolean> => (await page.locator('#arcadeResults').count()) > 0;

for (const v of VARIANTS) {
  for (const [name, me, foe, side] of [
    ['win', 'sindarosa', 'pax', 'win'],
    ['win-collapse', 'fiara', 'rokcore', 'win'],
    ['loss', 'sindarosa', 'pax', 'lose'],
    ['draw', 'sindarosa', 'pax', 'draw'],
  ] as const) {
    test(`shot ${name} ${v.tag}`, async ({ page }) => {
      test.setTimeout(120_000);
      const errors = collectErrors(page);
      await setup(page, v);
      await fight(page, me, foe);
      for (let round = 0; round < 8 && !(await results(page)); round++) if (!(await koRound(page, side))) break;
      await expect(page.locator('#arcadeResults')).toBeVisible();
      await shot(page, name, v);
      expect(errors).toEqual([]);
    });
  }

  test(`shot win-3v3 ${v.tag}`, async ({ page }) => {
    test.setTimeout(120_000);
    await setup(page, v);
    await fight(page, 'sindarosa', 'pax', '3');
    for (let round = 0; round < 8 && !(await results(page)); round++) {
      await step(page, INTRO);
      for (let k = 0; k < 3; k++) {
        const [f] = await characters(page, 1);
        await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setHp(${String(f?.id)}, 0); a.step(1); })()`);
      }
      await step(page, KO_TO_ROUND_END);
    }
    await expect(page.locator('#arcadeResults')).toBeVisible();
    await shot(page, 'win-3v3', v);
  });

  for (const [name, stage, status, continues] of [
    ['resume', 3, 'playing', 2],
    ['defeat', 3, 'lost', 2],
    ['defeat-last', 8, 'lost', 0],
  ] as const) {
    test(`shot ${name} ${v.tag}`, async ({ page }) => {
      await setup(page, v);
      await page.goto(`${START}&ff=arcade#main`);
      const run = JSON.stringify({ v: 1, seed: 7, hero: ['fiara', 'rokcore', 'curomo'], stage, continues, status });
      await page.evaluate(`localStorage.setItem('tte.tour.v1', ${JSON.stringify(run)})`);
      await page.goto(`${START}&ff=arcade#tour`);
      await expect(page.locator('#tourResume')).toBeVisible();
      if (status === 'lost') {
        await page.locator('#tourResumeRun').click();
        await expect(page.locator('#tourLost')).toBeVisible();
      }
      await shot(page, name, v);
    });
  }
}
