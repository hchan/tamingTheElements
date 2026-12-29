import { expect, test, type Page } from '@playwright/test';
import { START, characters, collectErrors, gotoReady, newGameToGarrison, startBattle, waitForRoute } from './parity/helpers';
import { waitFor } from './support/wait';

// Temporary: pictures of the small-fault fixes (removed in the next commit).
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
const GOLDEN = new URL('../fixtures/replays/random-vs-random.replay.json', import.meta.url).pathname;
const shot = async (page: Page, name: string): Promise<void> => {
  await page.screenshot({ path: `${DIR}/small-faults-${name}.png` });
};

const STAGE_SHOWN = `(() => {
  const n = document.querySelector('#battle > h1.heading');
  const m = /url\\("?([^")]+)"?\\)/.exec(n.style.getPropertyValue('--splash-bg'));
  if (!m) return Promise.resolve(false);
  const i = new Image();
  i.src = m[1];
  return Promise.all([i.decode(), ...n.getAnimations().map((a) => a.finished)]).then(() => true);
})()`;
const CARD_SHOWN = `Promise.all([...document.querySelectorAll('.montageFighter')].flatMap((f) => [f.querySelector('img').decode(), ...f.getAnimations().map((a) => a.finished)])).then(() => true)`;

/** Faults in the replay bar: a control off the screen, two controls on top of each other, or cut-off button text. */
const BAR_FAULTS = `(() => {
  const nodes = [...document.querySelector('#replayViewer .replayBar').children].filter((n) => n.getClientRects().length > 0);
  const name = (n) => n.id || n.className || n.tagName;
  const out = [];
  nodes.forEach((n, i) => {
    const a = n.getBoundingClientRect();
    if (a.left < 0 || a.top < 0 || a.right > innerWidth + 0.5 || a.bottom > innerHeight + 0.5) out.push(name(n) + ' is off the screen');
    if (n.tagName === 'BUTTON' && (n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1)) out.push(name(n) + ' text is cut off');
    for (const m of nodes.slice(i + 1)) {
      const b = m.getBoundingClientRect();
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(name(n) + ' overlaps ' + name(m));
    }
  });
  return out;
})()`;

test('mirror VS card', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#arcade`);
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/arcade-setup|phaser-config/, async (route) => { await held; await route.continue(); });
  await page.reload();
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('AI race').selectOption('sindarosa');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await expect(page.locator('#battle > h1.heading')).toHaveAttribute('data-montage-step', 'intro');
  await page.evaluate(STAGE_SHOWN);
  await page.evaluate(CARD_SHOWN);
  await expect.soft(page.locator('#battle .montageWho')).toHaveText(['You', 'Computer']);
  await shot(page, 'mirror-card');
  release();
  await page.unrouteAll({ behavior: 'wait' });
  expect(errors).toEqual([]);
});

for (const [width, height] of [[1280, 720], [1024, 640]] as const) {
  test(`replay bar with Restart at ${String(width)}x${String(height)}`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width, height });
    await page.goto('/#replay');
    await page.locator('#replayFile').setInputFiles(GOLDEN);
    await waitFor(page, 'replay arena scene is up', `window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena`);
    await page.locator('#replayPause').click();
    await expect(page.locator('#replayRestart')).toBeVisible();
    await shot(page, `replay-bar-${String(width)}`);
    expect.soft(await page.evaluate<string[]>(BAR_FAULTS)).toEqual([]);
    await page.locator('#replayRestart').click();
    await waitFor(page, 'replay arena scene is up again', `window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena`);
    expect(errors).toEqual([]);
  });
}

test('career defeat result page, reached by the #newGame address', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await gotoReady(page, START);
  await newGameToGarrison(page);
  await startBattle(page, 'enterPracticeContainer');
  const [me] = await characters(page, 0);
  expect(me).toBeDefined();
  await page.evaluate(`window.__TTE__.arena.setHp(${String(me?.id)}, 0); window.__TTE__.arena.step(1)`);
  // A lost career fight lands on the same address as a won one; the heading says which it was.
  await waitForRoute(page, '#victory');
  await expect(page.locator('#menu h1.heading')).toHaveText('Defeat');
  await page.evaluate(`window.__TTE__.settled()`);
  await page.evaluate(`Promise.all(document.querySelector('#menu h1.heading').getAnimations().map((a) => a.finished)).then(() => true)`);
  await shot(page, 'career-defeat');
  console.log(`career defeat: title=${JSON.stringify(await page.title())} hash=${await page.evaluate<string>('window.location.hash')}`);
  expect(errors).toEqual([]);
});
