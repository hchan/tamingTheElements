import { expect, test, type Page } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';

// Versus montage styling: applies each step's marks (as playMontage does) to a heading and saves a screenshot per step.
// Reduced motion shows the same cues without movement. Long gate (visual).
// The second half plays the real game with no montage flag: hero select, Versus loading, a win, a loss and the tour ending.
const STEPS: ReadonlyArray<readonly [string, string, Record<string, string>]> = [
  ['backdrop', 'backdrop', { 'data-montage-element': 'fire', 'data-montage-slot': 'team' }],
  ['reveal-left', 'reveal', { 'data-montage-element': 'water', 'data-montage-side': 'left', 'data-montage-hero': 'pax' }],
  ['reveal-right', 'reveal', { 'data-montage-element': 'earth', 'data-montage-side': 'right', 'data-montage-hero': 'pax' }],
  ['intro', 'intro', {}],
];

// The e2e project has no DOM lib: the in-page work is a string script, like the other specs' window.__TTE__ calls.
const mark = (kind: string, attrs: Record<string, string>): string => `(() => {
  document.getElementById('montageProbe')?.remove();
  const h = document.createElement('h1');
  h.id = 'montageProbe';
  h.className = 'heading montage-step-${kind}';
  h.dataset.montageStep = '${kind}';
  h.textContent = 'Loading...';
  for (const [k, v] of Object.entries(${JSON.stringify(attrs)})) h.setAttribute(k, v);
  h.style.cssText = 'position:fixed;inset:20% 0;z-index:9999;margin:0;background-color:#222;color:#fff';
  document.body.append(h);
})()`;
// Bounding box of the heading's text (not the box): must sit fully inside the viewport with a small margin.
const TEXT_BOX = `(() => {
  const h = document.getElementById('montageProbe');
  const r = document.createRange();
  r.selectNodeContents(h);
  const b = r.getBoundingClientRect();
  return { left: b.left, right: b.right, width: innerWidth };
})()`;
const SETTLE = `Promise.all(document.getElementById('montageProbe').getAnimations().map((a) => a.finished)).then(() => true)`;

const SHOTS = '.scratch/vs-montage-shots';
const SUPER = 1 << 13;
const INTRO = 71;
const KO_TO_ROUND_END = 30 + 120 + 60;
const WON_TOUR = '{"v":1,"seed":7,"hero":["curomo","pax","wispera"],"stage":8,"continues":1,"status":"won"}';

// Splash art is a CSS background: decode it (and let the node's own animations end) before a screenshot.
const artShown = (selector: string): string => `(() => {
  const n = document.querySelector('${selector}');
  const m = /url\\("?([^")]+)"?\\)/.exec(n.style.getPropertyValue('--splash-bg'));
  if (!m) return Promise.resolve(false);
  const i = new Image();
  i.src = m[1];
  return Promise.all([i.decode(), ...n.getAnimations().map((a) => a.finished)]).then(() => true);
})()`;

// Decode the two card paintings and let their entrance end before the screenshot (no-op without a card, so the shot still shows the fault).
const CARD_SHOWN = `Promise.all([...document.querySelectorAll('.montageFighter')].flatMap((f) => [f.querySelector('img').decode(), ...f.getAnimations().map((a) => a.finished)])).then(() => true)`;

/** The Versus loading screen: both lead names on screen, uncovered, large art for each, and the stage art filling the screen. */
async function versusShowsBoth(page: Page): Promise<void> {
  const names = page.locator('#battle .montageName');
  await expect.soft(names).toHaveText(['Sindarosa', 'Pax']);
  const seen = await page.evaluate<{ names: boolean[]; art: number[]; stage: string; cover: number }>(`(() => {
    const h = document.querySelector('#battle > h1.heading');
    return {
      names: [...document.querySelectorAll('#battle .montageName')].map((n) => {
        const b = n.getBoundingClientRect();
        const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
        return b.width > 40 && b.height > 24 && b.bottom <= innerHeight && top === n && getComputedStyle(n).visibility === 'visible';
      }),
      art: [...document.querySelectorAll('#battle .montageArt')].map((i) => (i.naturalWidth > 0 && getComputedStyle(i).opacity === '1' ? i.getBoundingClientRect().height : 0)),
      stage: getComputedStyle(h).backgroundImage,
      cover: h.getBoundingClientRect().height / innerHeight,
    };
  })()`);
  expect.soft(seen.names, 'both hero names readable').toEqual([true, true]);
  expect.soft(seen.art.filter((h) => h >= 300), 'both heroes have large art').toHaveLength(2);
  expect.soft(seen.stage, 'stage art behind the fighters').toMatch(/(intro|loading)-\w+\.webp/);
  expect.soft(seen.cover, 'stage art fills the screen').toBeGreaterThanOrEqual(0.9);
}

/** Two forced super KOs (as match-end.spec): `win` KOs the foe, `lose` KOs the player. */
async function fightOut(page: Page, side: 'win' | 'lose'): Promise<void> {
  await waitForArena(page);
  for (let round = 0; round < 2; round++) {
    await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
    const [me] = await characters(page, 0);
    const [foe] = await characters(page, 1);
    if (!me || !foe) throw new Error('both fighters must be in the arena');
    const [victim, team, inputs] = side === 'win' ? [foe, 0, `[${String(SUPER)}, 0]`] : [me, 1, `[0, ${String(SUPER)}]`];
    const places = side === 'win' ? ['300, 360, 0', '900, 360, 4'] : ['900, 360, 4', '300, 360, 0'];
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(me.id)}, ${String(places[0])}); a.place(${String(foe.id)}, ${String(places[1])}); a.setMeter(${String(team)}, 1000); a.setHp(${String(victim.id)}, ${side === 'win' ? '1' : '0'}); a.step(1, ${inputs}); a.step(${String(90 + KO_TO_ROUND_END)}); })()`);
  }
}

async function resultShot(page: Page, side: 'win' | 'lose', path: string): Promise<void> {
  await fightOut(page, side);
  const word = page.locator('#arcadeResults h1.matchEndWord');
  await expect(word).toHaveText(side === 'win' ? 'Victory!' : 'Defeat');
  await expect(word).toHaveAttribute('data-montage-step', 'intro');
  await waitFor(page, 'Phaser teardown settled', 'window.__TTE__.settled()');
  await page.evaluate(artShown('#arcadeResults'));
  await page.screenshot({ path });
}

/** The real screens with no montage flag: hero select, Versus loading (held by delaying its chunks), win, loss, tour ending. */
async function realGame(page: Page, reduce: 'no-preference' | 'reduce'): Promise<void> {
  const shot = (name: string): string => `${SHOTS}/${name}-${reduce}.png`;
  await page.setViewportSize({ width: 1280, height: 720 });
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/arcade-setup|phaser-config/, async (route) => { await held; await route.continue(); });
  await page.reload();
  const picker = page.locator('#arcadePick');
  await expect(picker).toHaveAttribute('data-splash', 'hero');
  // The hero art follows the lead and is not painted over by the team art on a later change.
  await page.getByLabel('Your race').selectOption('cyclonius');
  await expect(picker).toHaveAttribute('style', /hero-air/);
  await page.getByLabel('Your race').selectOption('sindarosa');
  await expect(picker).toHaveAttribute('style', /hero-fire/);
  await expect(picker).toHaveAttribute('data-splash', 'hero');
  await page.getByLabel('AI race').selectOption('pax');
  if (reduce === 'no-preference') await page.getByRole('radio', { name: /^✓?Fire$/ }).click();
  await page.evaluate(artShown('#arcadePick'));
  // The hero art shows through: the fieldset is no longer an opaque sheet over it, and the page scrim is light.
  await expect.soft(picker.locator('.vsFieldset')).toHaveCSS('background-color', 'rgba(35, 35, 64, 0.2)');
  await expect.soft(picker).toHaveCSS('background-image', /rgba\(8, 8, 14, 0\.1\)/);
  await page.screenshot({ path: shot('hero-select') });

  await page.getByRole('button', { name: 'Fight!' }).click();
  const loading = page.locator('#battle > h1.heading');
  await expect(loading).toHaveAttribute('data-montage-step', 'intro');
  await page.evaluate(artShown('#battle > h1.heading'));
  await page.evaluate(CARD_SHOWN);
  await versusShowsBoth(page);
  await page.screenshot({ path: shot('loading') });
  release();
  await page.unrouteAll({ behavior: 'wait' });

  await resultShot(page, 'win', shot('win'));
  await page.locator('#arcadeChange').click();
  await page.getByRole('button', { name: 'Fight!' }).click();
  await resultShot(page, 'lose', shot('loss'));

  await page.evaluate(`localStorage.setItem('tte.tour.v1', '${WON_TOUR}')`);
  await page.goto(`${START}&ff=arcade#tour`);
  await expect(page.locator('#tourEnding h1.heading')).toHaveAttribute('data-montage-step', 'intro');
  await page.evaluate(artShown('#tourEnding'));
  await page.screenshot({ path: shot('tour-win') });
}

for (const reduce of ['no-preference', 'reduce'] as const) {
  test(`Versus montage steps look styled (${reduce})`, async ({ page }, info) => {
    test.setTimeout(180_000);
    const errors = collectErrors(page);
    await page.emulateMedia({ reducedMotion: reduce });
    await page.goto(`${START}&ff=arcade#arcade`);
    await expect(page.getByRole('button', { name: 'Fight!' })).toBeVisible();
    for (const [name, kind, attrs] of STEPS) {
      await page.evaluate(mark(kind, attrs));
      const probe = page.locator('#montageProbe');
      await expect(probe).toHaveCSS('box-shadow', /rgb/);
      // Heading stays readable: a dark halo text-shadow is set on every step (the scrim is the background-image layer).
      await expect(probe).toHaveCSS('-webkit-text-fill-color', 'rgb(255, 243, 214)');
      await expect(probe).toHaveCSS('text-shadow', /rgb\(0, 0, 0\)/);
      await expect(probe).toHaveCSS('background-image', /rgba\(0, 0, 0, 0\.5\)/);
      await page.evaluate(SETTLE);
      const box = await page.evaluate<{ left: number; right: number; width: number }>(TEXT_BOX);
      expect(box.left, `${name} heading text inside the viewport`).toBeGreaterThanOrEqual(8);
      expect(box.right, `${name} heading text inside the viewport`).toBeLessThanOrEqual(box.width - 8);
      await probe.screenshot({ path: info.outputPath(`montage-${reduce}-${name}.png`) });
    }
    await realGame(page, reduce);
    expect(errors).toEqual([]);
  });
}
