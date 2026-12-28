import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { characters, START } from './parity/helpers';
import { ARENA_READY, frames, waitFor, waitForArena } from './support/wait';

// TEMPORARY (unseen-screens-second-look-1227): pictures of screen variants nobody has looked at. Removed after use.
// Long gate (no tag): visual only.

const DIR = '.scratch/shots/second-look';
const INTRO = 91;
const KO_TO_ROUND_END = 30 + 120 + 60;

const METRICS = `(() => {
  const se = document.scrollingElement;
  const shown = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const tag = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' "' + (e.textContent ?? '').trim().slice(0, 40) + '"';
  const box = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
  const off = [...document.querySelectorAll('button, a[href], select, input')].filter((e) => { if (!shown(e)) return false; const r = e.getBoundingClientRect(); return r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5 || r.left < -0.5 || r.top < -0.5; }).map((e) => [tag(e), box(e)]);
  const clipped = [...document.querySelectorAll('body *')].filter((e) => { if (!shown(e) || !(e.textContent ?? '').trim() || e.closest('svg') || e.clientWidth <= 1) return false; const s = getComputedStyle(e); return e.scrollWidth > e.clientWidth + 1 || (e.scrollHeight > e.clientHeight + 1 && s.overflowY !== 'visible'); }).map((e) => [tag(e), e.scrollWidth, e.clientWidth, e.scrollHeight, e.clientHeight]);
  return JSON.stringify({ scroll: [se.scrollWidth, se.scrollHeight], inner: [innerWidth, innerHeight], off: off.slice(0, 20), clipped: clipped.slice(0, 20) });
})()`;

async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await page.evaluate(`Promise.race([Promise.all([document.fonts.ready, ...document.getAnimations().filter((a) => a.effect && a.effect.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => undefined))]), new Promise((r) => setTimeout(r, 6000))]).then(() => true)`);
  await frames(page);
  await page.screenshot({ path: `${DIR}/${name}.png` });
  writeFileSync(`${DIR}/${name}.json`, await page.evaluate<string>(METRICS));
}

const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)}, [0, 0])`);

async function dismissHint(page: Page): Promise<void> {
  const got = page.getByRole('button', { name: 'Got it' });
  await got.click({ timeout: 45_000 }).catch(() => undefined);
}

async function ko(page: Page, team: number, count: number): Promise<void> {
  for (let k = 0; k < count; k++) {
    const [c] = await characters(page, team);
    if (!c) return;
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setHp(${String(c.id)}, 0); a.step(1); })()`);
  }
}

/** A Versus result: `who` is the team knocked out each round (-1: both at once, a draw). */
async function result(page: Page, who: number, size: number): Promise<void> {
  await page.goto(`${START}&ff=arcade#main`);
  await page.goto(`${START}&ff=arcade#arcade`);
  await expect(page.locator('#arcadePick')).toBeVisible();
  await page.getByLabel('Team').selectOption(String(size));
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  for (let round = 0; round < 6; round++) {
    await step(page, INTRO);
    if (who >= 0) await ko(page, who, size);
    else {
      const [a] = await characters(page, 0);
      const [b] = await characters(page, 1);
      await page.evaluate(`(() => { const x = window.__TTE__.arena; x.setHp(${String(a?.id)}, 0); x.setHp(${String(b?.id)}, 0); x.step(1); })()`);
    }
    await step(page, KO_TO_ROUND_END);
    if (await page.locator('#arcadeResults').isVisible()) break;
  }
  await expect(page.locator('#arcadeResults')).toBeVisible({ timeout: 30_000 });
  await waitFor(page, 'Phaser teardown settled', 'window.__TTE__.settled()');
}

const RESULT_CASES = [
  { name: 'draw', who: -1, size: 1 },
  { name: 'win3v3', who: 1, size: 3 },
  { name: 'loss3v3', who: 0, size: 3 },
];
for (const v of [{ w: 1280, h: 720 }, { w: 1920, h: 1080 }]) {
  for (const mode of ['normal', 'contrast', 'reduced'] as const) {
    test(`results ${mode} ${String(v.h)}`, async ({ page }) => {
      test.setTimeout(600_000);
      await page.setViewportSize({ width: v.w, height: v.h });
      await page.emulateMedia({ contrast: mode === 'contrast' ? 'more' : 'no-preference', reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference' });
      for (const c of RESULT_CASES) {
        await result(page, c.who, c.size);
        await shot(page, `result-${c.name}-${mode}-${String(v.h)}`);
      }
    });
  }
}

const KEY = 'tte.tour.v1';
const run = (stage: number, status: string, continues = 2): string =>
  JSON.stringify({ v: 1, seed: 7, hero: ['fiara', 'rokcore', 'curomo'], stage, continues, status });
async function seed(page: Page, json: string): Promise<void> {
  await page.goto(`${START}&ff=arcade#main`);
  await page.evaluate(`localStorage.setItem('${KEY}', ${JSON.stringify(json)})`);
  await page.goto(`${START}&ff=arcade#tour`);
}

for (const mode of ['normal', 'contrast'] as const) {
  test(`tour end cards ${mode} 1080`, async ({ page }) => {
    test.setTimeout(400_000);
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.emulateMedia({ contrast: mode === 'contrast' ? 'more' : 'no-preference' });
    await seed(page, run(3, 'playing'));
    await expect(page.locator('#tourResume')).toBeVisible();
    await page.locator('#tourChallenges').click();
    await expect(page.locator('#tourChallengesCard')).toBeVisible();
    await shot(page, `tour-challenges-${mode}`);
    await seed(page, run(3, 'lost'));
    await page.locator('#tourResumeRun').click();
    await expect(page.locator('#tourLost')).toBeVisible();
    await shot(page, `tour-defeat-${mode}`);
    await page.locator('#tourGiveUp').click();
    await page.locator('#tourGiveUp').click();
    await expect(page.locator('#tourOver')).toBeVisible();
    await shot(page, `tour-gameover-${mode}`);
    await seed(page, run(8, 'won', 1));
    await expect(page.locator('#tourEnding')).toBeVisible();
    await shot(page, `tour-victory-${mode}`);
    if (mode !== 'normal') return;
    await seed(page, run(2, 'playing'));
    await page.locator('#tourResumeRun').click();
    await page.locator('#tourFight').click();
    await waitFor(page, 'a ready arena', ARENA_READY, { timeout: 60_000 });
    for (let round = 0; round < 2; round++) {
      await step(page, INTRO);
      await ko(page, 1, 3);
      await step(page, KO_TO_ROUND_END);
    }
    await expect(page.locator('#bonusStage')).toBeVisible({ timeout: 30_000 });
    const n = await page.locator('#bonusStage .bonusTarget').count();
    for (let i = 0; i < n; i++) {
      const live = page.locator('#bonusStage .bonusTarget:not([disabled])');
      if ((await live.count()) === 0) break;
      await live.first().click({ force: true, timeout: 2000 });
    }
    await expect(page.locator('#bonusResult')).toBeVisible({ timeout: 30_000 });
    await shot(page, `tour-bonusresult-${mode}`);
  });
}

/** Prompt and badge boxes in CSS px, plus the canvas. */
const PLACES = `(() => {
  const a = window.__TTE__.arena;
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map((n) => Math.round(n * 10) / 10); };
  const c = document.querySelector('#game canvas').getBoundingClientRect();
  const k = c.width / 1280;
  const boxes = (a.overlays().chips[2] ?? []).map((s) => [c.left + s.x * k, c.top + s.y * k, c.left + (s.x + s.w) * k, c.top + (s.y + s.h) * k].map((n) => Math.round(n * 10) / 10));
  const j = document.querySelector('#joinIn');
  return JSON.stringify({ canvas: r(document.querySelector('#game canvas')), host: r(document.querySelector('#game')), prompt: r(j), badgeAndChip: boxes, parent: j && j.parentElement ? j.parentElement.id : null });
})()`;

for (const [w, h] of [[1280, 720], [1000, 563], [900, 506], [1000, 720], [900, 700], [1920, 1080]] as const) {
  test(`join prompt ${String(w)}x${String(h)}`, async ({ page }) => {
    test.setTimeout(400_000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByRole('button', { name: /^Fight/ }).click();
    await waitForArena(page);
    await step(page, 110);
    await dismissHint(page);
    await step(page, 30);
    await shot(page, `join-day-${String(w)}x${String(h)}`);
    writeFileSync(`${DIR}/place-${String(w)}x${String(h)}.json`, await page.evaluate<string>(PLACES));
    for (let i = 0; i < 70; i++) await step(page, 25);
    await shot(page, `join-night-${String(w)}x${String(h)}`);
    await page.keyboard.press('j');
    await shot(page, `join-picker-${String(w)}x${String(h)}`);
  });
}

const WEATHER = 1 << 14;
for (const [element, hero, stage] of [['fire', 'sindarosa', 1], ['water', 'curomo', 2], ['earth', 'rokcore', 3], ['air', 'echo', 4]] as const) {
  test(`sky words ${element}`, async ({ page }) => {
    test.setTimeout(500_000);
    await page.goto(`/?ff=arenaDemo,arcade&manual=1&seed=7&p1=${hero}`);
    await page.locator('#game canvas').waitFor();
    await waitForArena(page);
    await step(page, INTRO);
    await dismissHint(page);
    for (let i = 0; i < 4; i++) {
      await frames(page);
      if ((await page.evaluate<number>(`window.__TTE__.arena.terrain().stage`)) === stage) break;
      await page.evaluate(`window.__TTE__.arena.setWeatherCharge(0, 1000)`);
      await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
      await step(page, 150);
    }
    const seen: string[] = [];
    for (let i = 0; i < 90 && seen.length < 3; i++) {
      await step(page, 100);
      await frames(page);
      const word = await page.evaluate<string>(`Promise.resolve(window.__TTE__.arena.weather()).then((x) => x ? x.skyBadge : '')`);
      if (word === '' || seen.includes(word)) continue;
      seen.push(word);
      await step(page, 100);
      const slug = word.replace(/ /g, '-').toLowerCase();
      await shot(page, `sky-${element}-${slug}`);
      writeFileSync(`${DIR}/place-sky-${element}-${slug}.json`, await page.evaluate<string>(PLACES));
    }
    writeFileSync(`${DIR}/sky-words-${element}.json`, JSON.stringify(seen));
  });
}

for (const [w, h] of [[1280, 720], [1920, 1080]] as const) {
  test(`help high contrast largest ${String(h)}`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`${START}#settings`);
    await page.getByLabel('High contrast').check();
    await page.getByLabel('Largest').check();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await waitFor(page, 'main menu mounted', `window.__TTE__.state().mountedRoute === '#main'`);
    await page.goto(`${START}#help`);
    await expect(page.locator('nav.helpJump')).toBeVisible();
    await shot(page, `help-top-${String(h)}`);
    await page.evaluate(`document.querySelectorAll('#menu section > details').forEach((d) => { d.open = true; }); const hero = document.querySelector('details.helpHero'); if (hero) hero.open = true;`);
    await frames(page);
    const slices = await page.evaluate<number>(`Math.ceil(document.scrollingElement.scrollHeight / (innerHeight * 0.92))`);
    for (let i = 0; i < Math.min(slices, 24); i++) {
      await page.evaluate(`window.scrollTo(0, ${String(i)} * innerHeight * 0.92)`);
      await shot(page, `help-${String(h)}-${String(i).padStart(2, '0')}`);
    }
  });
}
