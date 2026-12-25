import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, characters, collectErrors, goToHash, waitForRoute } from './parity/helpers';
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

interface Text { text: string; x: number; y: number; w: number; h: number }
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
  // The main menu has a second root of its own, the showcase.
  const roots = s.menu.filter((m) => !m.includes('menuShowcase')).length;
  expect.soft([s.pause, s.pauseBtn, s.cards, roots], `${label}: pause, pause button, card, roots`).toEqual([0, 0, 0, 1]);
  expect.soft(s.dialogs, `${label}: dialogs`).toEqual([]);
}

async function versusFight(page: Page): Promise<void> {
  await page.locator('#arcadeStart').click();
}

async function tourStart(page: Page): Promise<void> {
  await page.getByLabel('Hero 1 (lead)').selectOption('fiara');
  await page.getByLabel('Hero 2').selectOption('rokcore');
  await page.getByLabel('Hero 3').selectOption('curomo');
  await page.getByRole('button', { name: 'Start tour' }).click();
  await page.locator('#tourFight').click();
}

/** Real time: the sim runs by itself on the screen now shown. */
async function live(page: Page, label: string): Promise<void> {
  const t = await page.evaluate<number>(`window.__TTE__.state().tick`);
  await waitFor(page, `${label}: ticks live`, `window.__TTE__.state().tick > ${String(t)}`);
}

test('board clash, replay viewer, and Escape off the board', async ({ page }) => {
  test.setTimeout(200_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#training`);
  await arena(page, '31-training-before-board');
  await goToHash(page, '#versus');
  await page.locator('#boardToggle').check();
  await versusFight(page);
  await arena(page, '32-training-to-board', { board: true });
  await goToHash(page, '#training');
  await arena(page, '33-board-to-training', { step: true });
  await page.goBack();
  await waitForRoute(page, '#versus');
  await calm(page, '34-back-to-versus-picker');
  await goToHash(page, '#replay');
  await page.locator('#replayFile').setInputFiles(REPLAY);
  await arena(page, '35-replay');
  await goToHash(page, '#tutorial');
  await expect(page.locator('#tutorialSkip')).toBeVisible();
  await arena(page, '36-replay-to-lesson', { cards: 1, step: true });
  await page.goBack();
  await waitForRoute(page, '#replay');
  await calm(page, '37-back-to-replay');
  await goToHash(page, '#versus');
  await page.locator('#boardToggle').check();
  await versusFight(page);
  await arena(page, '38-board-again', { board: true });
  await page.keyboard.press('Escape');
  await waitForRoute(page, '#main');
  await calm(page, '39-escape-off-board');
  await goToHash(page, '#training');
  await arena(page, '40-board-escape-to-training', { step: true });
  expect(errors).toEqual([]);
});

test('Escape, the pause dialog and browser Back between live arenas', async ({ page }) => {
  test.setTimeout(200_000);
  const errors = collectErrors(page);
  await page.goto('/?seed=7&ff=arcade#tutorial');
  await expect(page.locator('#tutorialSkip')).toBeVisible();
  await arena(page, '41-lesson-live', { cards: 1 });
  await page.keyboard.press('Escape');
  await waitForRoute(page, '#help');
  await calm(page, '42-escape-off-lesson');
  await goToHash(page, '#tutorial?hero=curomo');
  await expect(page.locator('#tutorialSkip')).toBeVisible();
  await arena(page, '43-escape-then-drill', { cards: 1 });
  await live(page, '43');
  await goToHash(page, '#training');
  await arena(page, '44-drill-to-training');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await page.goBack();
  await waitForRoute(page, '#tutorial?hero=curomo');
  await expect(page.locator('#tutorialSkip')).toBeVisible();
  await arena(page, '45-back-with-pause-open', { cards: 1 });
  await live(page, '45');
  await goToHash(page, '#play');
  await tourStart(page);
  await arena(page, '46-tour-fight');
  await page.locator('#pauseButton').click();
  await page.locator('#pauseExit').click();
  await waitForRoute(page, '#main');
  await calm(page, '47-tour-quit');
  await goToHash(page, '#tutorial');
  await expect(page.locator('#tutorialSkip')).toBeVisible();
  await arena(page, '48-tour-quit-to-lesson', { cards: 1 });
  await live(page, '48');
  expect(errors).toEqual([]);
});

test('browser Back and Forward before the arena has loaded', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#play`);
  await goToHash(page, '#training');
  await arena(page, '49-training');
  // Forward as soon as Back has landed, so the screen Back showed is left while it is still mounting.
  await page.evaluate(`(() => { window.__hops = 0; addEventListener('hashchange', () => { window.__hops++; }); addEventListener('popstate', () => history.forward(), { once: true }); history.back(); })()`);
  await waitFor(page, 'back then forward', `window.__hops >= 2`);
  await waitForRoute(page, '#training');
  await arena(page, '50-back-forward-at-once', { step: true });
  await goToHash(page, '#versus');
  await page.evaluate(`(() => { document.querySelector('#arcadeStart').click(); history.back(); })()`);
  await waitForRoute(page, '#training');
  await arena(page, '51-fight-then-back-at-once', { step: true });
  await goToHash(page, '#main');
  await calm(page, '52-main-after-all');
  expect(await page.evaluate<number>(`window.__TTE__.listeners()`), 'listeners left').toBe(0);
  expect(errors).toEqual([]);
});

test('one-player round card with a fourth line ends above the action bar titles', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#versus`);
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('AI race').selectOption('pax');
  await versusFight(page);
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(91)`);
  const [me] = await characters(page, 0);
  const [foe] = await characters(page, 1);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(me?.id)}, 300, 360, 0); a.place(${String(foe?.id)}, 900, 360, 4); a.setMeter(0, 1000); a.setHp(${String(foe?.id)}, 1); a.step(1, [${String(1 << 13)}, 0]); })()`);
  let texts: Text[] = [];
  for (let i = 0; i < 60 && !texts.some((t) => t.text.includes('SUPERS')); i++) {
    await page.evaluate(`window.__TTE__.arena.step(10)`);
    texts = await page.evaluate<Text[]>(`window.__TTE__.arena.hudTextSizes()`);
  }
  await page.evaluate(`window.__TTE__.arena.step(20)`);
  await shot(page, '30-one-player-round-card');
  texts = await page.evaluate<Text[]>(`window.__TTE__.arena.hudTextSizes()`);
  console.log(`TEXTS ${JSON.stringify(texts)}`);
  const body = texts.find((t) => t.text.includes('SUPERS'));
  const titles = texts.filter((t) => /^(TEAM|MOVES)/.test(t.text));
  expect(body, 'card body with a SUPERS line').toBeDefined();
  expect.soft(body?.text.split('\n'), 'four lines').toHaveLength(4);
  for (const t of titles) expect.soft((body?.y ?? 0) + (body?.h ?? 0), `card body above ${t.text}`).toBeLessThanOrEqual(t.y);
  expect(errors).toEqual([]);
});
