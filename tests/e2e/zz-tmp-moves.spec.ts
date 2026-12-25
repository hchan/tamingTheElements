import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors, goToHash, newGameToGarrison, startBattle, waitForRoute } from './parity/helpers';
import { frames, waitFor, waitForArena } from './support/wait';

// TEMPORARY (fight-screen-moves-1224): every arena screen reached from another one in the same tab. Deleted before the final check.
const DIR = process.env['SHOT_DIR'];
const REPLAY = new URL('../fixtures/replays/arcade-1v1.replay.json', import.meta.url).pathname;
test.use({ viewport: { width: 1280, height: 720 } });

const SNAP = `(() => {
  const tag = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : '') + (e.hidden ? '[hidden]' : '');
  const shown = (s) => [...document.querySelectorAll(s)].filter((e) => !e.closest('[hidden]') && e.getBoundingClientRect().width > 0).map(tag);
  return {
    canvases: [...document.querySelectorAll('canvas')].map((c) => { const r = c.getBoundingClientRect(); return (c.parentElement.id || tag(c.parentElement)) + '@' + Math.round(r.x) + ',' + Math.round(r.y) + ',' + Math.round(r.width) + 'x' + Math.round(r.height); }),
    menu: [...document.querySelector('#menu').children].map(tag),
    body: [...document.body.children].map(tag).filter((t) => !t.startsWith('script')),
    dialogs: shown('[role=dialog], dialog, .pauseBackdrop, #tutorialCard, #tourSplash'),
    pause: document.querySelectorAll('#pauseOverlay').length,
    pauseBtn: document.querySelectorAll('#pauseButton').length,
    cards: document.querySelectorAll('#tutorialCard').length,
    scene: window.__TTE__.scene, hasArena: !!window.__TTE__.arena, tick: window.__TTE__.state().tick, route: location.hash,
  };
})()`;

interface Snap { canvases: string[]; menu: string[]; dialogs: string[]; pause: number; pauseBtn: number; cards: number; tick: number }

async function shot(page: Page, name: string): Promise<void> {
  if (!DIR) return;
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  await page.screenshot({ path: `${DIR}/${name}.png` });
}

async function snap(page: Page, label: string): Promise<Snap> {
  const s = await page.evaluate<Snap>(SNAP);
  console.log(`SNAP ${label} ${JSON.stringify(s)}`);
  return s;
}

/** After a move to an arena: one canvas, a live new arena, no dialog or card left over, then a picture. */
async function arena(page: Page, label: string, opts: { cards?: number; board?: boolean; step?: boolean } = {}): Promise<void> {
  await page.evaluate(`window.__TTE__.settled()`);
  if (opts.board) await waitFor(page, `${label}: board scene`, `window.__TTE__.scene === 'Board'`);
  else await waitForArena(page);
  await page.evaluate(`window.__TTE__.settled()`);
  await shot(page, label);
  const s = await snap(page, label);
  expect.soft(s.canvases.length, `${label}: canvases ${s.canvases.join(' ')}`).toBe(1);
  expect.soft(s.cards, `${label}: tutorial cards`).toBe(opts.cards ?? 0);
  expect.soft(s.menu.length, `${label}: screen roots ${s.menu.join(' ')}`).toBe(1);
  expect.soft(s.dialogs.filter((d) => !d.includes('tutorialCard')), `${label}: dialogs`).toEqual([]);
  expect.soft(s.pause, `${label}: pause overlays`).toBeLessThanOrEqual(1);
  if (opts.step) {
    await page.evaluate(`window.__TTE__.arena.step(5)`);
    expect.soft(await page.evaluate<number>(`window.__TTE__.state().tick`), `${label}: ticks`).toBeGreaterThan(s.tick);
  }
}

/** After a move to a screen with no fight: no canvas, overlay or card left. */
async function calm(page: Page, label: string): Promise<void> {
  await page.evaluate(`window.__TTE__.settled()`);
  await frames(page);
  await shot(page, label);
  const s = await snap(page, label);
  expect.soft(s.canvases, `${label}: canvases`).toEqual([]);
  expect.soft([s.pause, s.pauseBtn, s.cards, s.menu.length], `${label}: pause, pause button, card, roots`).toEqual([0, 0, 0, 1]);
  expect.soft(s.dialogs, `${label}: dialogs`).toEqual([]);
}

async function versusFight(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Fight/ }).click();
}

async function tourStart(page: Page): Promise<void> {
  await page.getByLabel('Hero 1 (lead)').selectOption('fiara');
  await page.getByLabel('Hero 2').selectOption('rokcore');
  await page.getByLabel('Hero 3').selectOption('curomo');
  await page.getByRole('button', { name: 'Start tour' }).click();
  await page.locator('#tourFight').click();
}

test('story fight, training, versus, pause quit, world tour', async ({ page }) => {
  test.setTimeout(200_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade`);
  await waitFor(page, 'app ready', `window.__TTE__ && window.__TTE__.ready === true`);
  await newGameToGarrison(page);
  await startBattle(page, 'enterPracticeContainer');
  await arena(page, '01-story-fight', { step: true });
  await page.evaluate(`window.location.hash = '#training'`);
  await snap(page, '02-story-to-training-at-once');
  await waitForRoute(page, '#training');
  await expect(page.locator('#trainingArena canvas')).toHaveCount(1);
  await arena(page, '03-story-to-training', { step: true });
  await goToHash(page, '#versus');
  await calm(page, '04-training-to-versus-picker');
  await versusFight(page);
  await arena(page, '05-versus-fight', { step: true });

  // Real time from here (manual=1 would hold the sim paused, so Escape could not open the dialog).
  await page.goto('/?seed=7&ff=arcade#versus');
  await versusFight(page);
  await arena(page, '06-versus-live');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.locator('#pauseExit').click();
  await waitForRoute(page, '#main');
  await calm(page, '07-quit-to-menu');
  await goToHash(page, '#play');
  await tourStart(page);
  await arena(page, '08-quit-then-tour-fight');
  await goToHash(page, '#training');
  await arena(page, '09-tour-fight-to-training');
  const t = await page.evaluate<number>(`window.__TTE__.state().tick`);
  await waitFor(page, 'training ticks live', `window.__TTE__.state().tick > ${String(t)}`);
  expect(errors).toEqual([]);
});

test('tutorial, drill, tour challenges, back and forward, board, replay', async ({ page }) => {
  test.setTimeout(200_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#training`);
  await arena(page, '10-training-first');
  await goToHash(page, '#tutorial');
  await expect(page.locator('#tutorialSkip')).toBeVisible();
  await arena(page, '11-training-to-lesson', { cards: 1 });
  await goToHash(page, '#tutorial?hero=curomo');
  await expect(page.locator('#tutorialTitle')).toContainText('Drill 1');
  await arena(page, '12-lesson-to-drill', { cards: 1, step: true });
  await goToHash(page, '#play');
  await calm(page, '13-drill-to-tour');
  await page.locator('#tourChallenges').click();
  await page.locator('#tourDaily').click();
  await arena(page, '14-challenges-daily', { step: true });
  await page.goBack();
  await waitForRoute(page, '#tutorial?hero=curomo');
  await expect(page.locator('#tutorialSkip')).toBeVisible();
  await arena(page, '15-back-to-drill', { cards: 1, step: true });
  await page.goForward();
  await waitForRoute(page, '#play');
  await calm(page, '16-forward-to-tour');
  await goToHash(page, '#versus');
  await page.locator('#boardToggle').check();
  await versusFight(page);
  await arena(page, '17-board', { board: true });
  await goToHash(page, '#training');
  await arena(page, '18-board-to-training', { step: true });
  await page.goBack();
  await waitForRoute(page, '#versus');
  await calm(page, '19-back-to-versus-picker');
  await goToHash(page, '#replay');
  await page.locator('#replayFile').setInputFiles(REPLAY);
  await arena(page, '20-replay');
  await goToHash(page, '#tutorial');
  await expect(page.locator('#tutorialSkip')).toBeVisible();
  await arena(page, '21-replay-to-lesson', { cards: 1, step: true });
  await page.goBack();
  await waitForRoute(page, '#replay');
  await calm(page, '22-back-to-replay');
  expect(errors).toEqual([]);
});

test('quick second moves while an arena is still loading', async ({ page }) => {
  test.setTimeout(200_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#versus`);
  await expect(page.getByRole('button', { name: /^Fight/ })).toBeVisible();
  // Fight and leave in the same task, before any chunk or preload can finish.
  await page.evaluate(`(() => { [...document.querySelectorAll('button')].find((b) => /^Fight/.test(b.textContent)).click(); location.hash = '#training'; })()`);
  await waitForRoute(page, '#training');
  await arena(page, '23-fight-and-leave-at-once', { step: true });
  // Leave while the new game is in Preload (its canvas is up, the arena is not).
  await goToHash(page, '#versus');
  await page.evaluate(`window.__TTE__.settled()`);
  await versusFight(page);
  await expect(page.locator('#battle canvas')).toHaveCount(1);
  await snap(page, '24-versus-preload');
  await page.evaluate(`window.location.hash = '#tutorial'`);
  await expect(page.locator('#tutorialCard')).toHaveCount(1);
  await page.evaluate(`window.location.hash = '#training'`);
  await waitForRoute(page, '#training');
  await arena(page, '25-preload-lesson-training', { step: true });
  // Three moves in one task.
  await page.evaluate(`(() => { location.hash = '#tutorial'; location.hash = '#play'; location.hash = '#tutorial?hero=curomo'; })()`);
  await expect(page.locator('#tutorialTitle')).toContainText('Drill 1');
  await arena(page, '26-three-moves-at-once', { cards: 1, step: true });
  // Leave the tour splash and a loading tour battle.
  await goToHash(page, '#play');
  await tourStart(page);
  await goToHash(page, '#training');
  await arena(page, '27-splash-to-training', { step: true });
  await page.evaluate(`(() => { history.back(); setTimeout(() => history.forward(), 0); })()`);
  await waitForRoute(page, '#training');
  await arena(page, '28-back-forward-at-once', { step: true });
  await goToHash(page, '#main');
  await calm(page, '29-main-after-all');
  expect(await page.evaluate<number>(`window.__TTE__.listeners()`), 'listeners left').toBe(0);
  expect(errors).toEqual([]);
});
