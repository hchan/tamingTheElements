import { expect, test, type Locator, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// How-to-play practice (#tutorial, opened from Help): the lesson card, the ring over the slot to use and Skip.
// The sim is manually stepped (?manual=1); lessons are advanced with the same `tte:sim-event` the real fight emits.
const PAST_BANNER = 'window.__TTE__.arena.step(160)';
const BANNED = /classic|arcade|ruleset|capture/i;
/** One lesson's own limit. On a loaded PC a single step took 4 to 8 s, so 20 s was over after three tries (28 December, the lesson had moved on 2 s later). */
const LESSON_MS = 60_000;

async function open(page: Page): Promise<void> {
  await page.goto(`${START}#tutorial`);
  await waitForArena(page);
  // The route mounts in a microtask after the hash change (the lazy chunk is cached on a revisit), so a stale arena from the screen just left can satisfy waitForArena before
  // the new mount has registered its Escape listener. The Skip button only exists once the new mount has built its overlay, so wait for it before any key or sim event.
  await expect(page.locator('#tutorialSkip')).toBeVisible();
  await page.evaluate(PAST_BANNER);
}

const sim = (page: Page, detail: object): Promise<unknown> =>
  page.evaluate(`window.dispatchEvent(new CustomEvent('tte:sim-event', { detail: ${JSON.stringify(detail)} }))`);

/** Walks lessons 1-7 with the sim events the real fight emits, then holds Guard until lesson 8 shows. */
async function toLesson8(page: Page, title: Locator): Promise<void> {
  await sim(page, { kind: 'hit', ability: 3 });
  await expect(title).toContainText('Lesson 2');
  await sim(page, { kind: 'hit', ability: 0x102 }); // lesson 2 waits for the trap burst (TRAP_HIT_ABILITY)
  await expect(title).toContainText('Lesson 3');
  await sim(page, { kind: 'super', caster: 0 });
  await expect(title).toContainText('Lesson 4');
  await expect(page.locator('#tutorialRing')).toBeHidden();
  await sim(page, { kind: 'hit', ability: 3 });
  await sim(page, { kind: 'hit', ability: 3 });
  await expect(title).toContainText('Lesson 5');
  await expect(page.locator('#tutorialRing')).toBeVisible();
  await sim(page, { kind: 'weather', stage: 0 });
  await expect(title).toContainText('Lesson 6');
  await expect(page.locator('#tutorialRing')).toBeVisible();
  await sim(page, { kind: 'cleanse', stage: 0 });
  await expect(title).toContainText('Lesson 7');
  await expect(page.locator('#tutorialRing')).toBeVisible();
  // Guard: the lesson watches the real Guard slot light up (held key), so hold the guard key in the live sim.
  await page.keyboard.down('KeyQ');
  await page.evaluate('window.__TTE__.arena.stepLive(30)');
  await expect.poll(async () => (await title.innerText()).includes('Lesson 8'), { timeout: LESSON_MS, message: 'holding Guard moves the lesson on' }).toBe(true);
  await page.keyboard.up('KeyQ');
}

/** Lessons 9 and 10: a patch alone is not enough, the player has to walk. The key goes down anew on each try: each lesson restarts the fight, and a new fight has not seen an earlier press. */
async function walkOnPatch(page: Page, title: Locator, stage: number, after: string): Promise<void> {
  await waitForArena(page); // the fight restarts for each patch lesson: keys pressed before the new one is up do nothing
  await expect.poll(async () => {
    await page.keyboard.down('ArrowRight');
    await sim(page, { kind: 'patch', stage });
    await page.evaluate('window.__TTE__.arena?.stepLive(5)');
    await page.keyboard.up('ArrowRight');
    return title.innerText();
  }, { timeout: LESSON_MS, message: `walking on the patch moves on to ${after}` }).toContain(after);
}

// One walk of lessons 1-11 (was two tests, each with its own arena boot; the 60 s timeout it was split for was at 4 workers: test.slow() covers that).
// The patch lessons restart the fight on their own stage, but the lesson logic only listens to `tte:sim-event`, so the next event is dispatched blind and only the last restart is awaited.
test('practice shows lesson 1 with a ring, walks lessons 2 to 11 and finishes', async ({ page }) => {
  test.slow();
  const errors = collectErrors(page);
  await open(page);
  const title = page.locator('#tutorialTitle');
  await expect(title).toContainText('Lesson 1');
  await expect(page.locator('#tutorialRing')).toBeVisible();
  expect(await page.locator('#tutorialCard').innerText()).not.toMatch(BANNED);
  await toLesson8(page, title);
  const card = page.locator('#tutorialCard');
  await expect(card).toContainText(/double damage/);
  await sim(page, { kind: 'hit', ability: 3 });
  await expect(title).toContainText('Lesson 8');
  await sim(page, { kind: 'patch', stage: 1 });
  await sim(page, { kind: 'hit', ability: 3 });
  // Each new patch lesson restarts the fight on its own stage.
  await expect(title).toContainText('Lesson 9');
  await expect(card).toContainText('heals');
  await walkOnPatch(page, title, 2, 'Lesson 10');
  await expect(card).toContainText('faster');
  await walkOnPatch(page, title, 4, 'Lesson 11');
  await expect(card).toContainText('rocks block');
  await waitForArena(page);
  await page.evaluate(PAST_BANNER);
  await sim(page, { kind: 'blocked', stage: 3 });
  await expect(page.locator('#tutorialSkip')).toHaveText('Back to Help');
  expect(await page.locator('#tutorialCard').innerText()).not.toMatch(BANNED);
  expect(await page.evaluate("localStorage.getItem('tte.tutorialDone')")).toBe('1');

  await page.locator('#tutorialSkip').click();
  await expect(page).toHaveURL(/#help$/);
  await page.evaluate('window.__TTE__.settled()');
  expect(errors).toEqual([]);
});

// The three ways out of practice, one test and one arena boot each: all three in one test ran past the 60 s limit on the PC at 3 workers.
// Leaving and coming back through the hash is covered without a browser in src/game/app/tutorial.dom.test.ts.
async function leftForHelp(page: Page, errors: readonly string[]): Promise<void> {
  await expect(page).toHaveURL(/#help$/);
  await page.evaluate('window.__TTE__.settled()');
  expect(await page.evaluate("localStorage.getItem('tte.tutorialDone')")).not.toBe('1');
  expect(errors).toEqual([]);
}

test('Skip leaves practice for Help without marking it done', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await page.locator('#tutorialSkip').click();
  await leftForHelp(page, errors);
});

test('Skip from the keyboard (focus, Enter) leaves practice for Help without marking it done', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await page.locator('#tutorialSkip').focus();
  await page.keyboard.press('Enter');
  await leftForHelp(page, errors);
});

test('Escape leaves practice for Help without marking it done', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await page.keyboard.press('Escape');
  await leftForHelp(page, errors);
});

// Combo counter vs lesson card: the card publishes its rect (tutorial-avoid.ts, slot 2) and the anchored counter dodges it.
// Chain recipe (found with a Node search over the sim, fiara vs the idle foe, pinned 80 px away; near the right wall the camera clamps, so the foe is right of screen centre and the
// counter's natural spot is under the centred card but one slide to the right clears it. y=500 keeps that spot below the magic orb row, which would otherwise leave no room beside the card. Mid-arena the counter takes the band slot): hold Trap (bit 6) for 20 ticks, then
// Secondary (bit 5): the trap hit stuns and the shot lands inside the stun, so the counter reaches 2. Fiara is ranged: Charge does nothing.
test('a chained combo on the idle foe shows the counter clear of the lesson card', async ({ page }) => {
  test.slow();
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page);
  await expect(page.locator('#tutorialCard')).toBeVisible();
  const hits = await page.evaluate<number>(`(async () => {
    const a = window.__TTE__.arena;
    const raf = () => new Promise((r) => requestAnimationFrame(r));
    const [me, foe] = a.characters();
    a.place(me.id, 1420, 500, 0);
    let n = 0;
    for (let t = 0; t < 300 && n < 2; t++) {
      a.place(foe.id, 1500, 500, 4);
      a.step(1, [t < 20 ? 64 : 32, 0]);
      // The HUD only needs a painted frame to publish the counter, so look every 4th tick (a combo outlives 4 ticks).
      if (t % 4 !== 3) continue;
      await raf();
      const c = a.fx().comboBoxes.find((b) => b.team === 0);
      n = c ? c.hits : 0;
    }
    return n;
  })()`);
  expect(hits, 'the idle tutorial foe was never chained to 2 hits').toBeGreaterThanOrEqual(2);
  // The hit's damage number and pops sit by the foe's head and block the counter (it then goes faint, "stuck", by design), so age them out first.
  type Box = { x: number; y: number; w: number; h: number };
  type Counter = Box & { mode: string; settled: boolean; stuck: boolean; alpha: number; dx: number; avoid: Box[] };
  const read = (): Promise<Counter | undefined> => page.evaluate(`window.__TTE__.arena.fx().comboBoxes.find((b) => b.team === 0)`);
  await page.evaluate('window.__TTE__.arena.ageFx(true)');
  let c: Counter | undefined;
  for (let i = 0; i < 150; i++) {
    await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    c = await read();
    // Band mode always reads settled and not stuck, so wait for the anchored counter.
    if (c?.mode === 'anchored' && c.settled && !c.stuck) break;
  }
  await page.evaluate('window.__TTE__.arena.ageFx(false)');
  expect(c, 'no combo counter for team 0 in the tutorial').toBeDefined();
  const k = c as Counter;
  const card = await page.locator('#tutorialCard').boundingBox();
  expect(card, 'the lesson card has no box').not.toBeNull();
  const cb = card as { x: number; y: number; width: number; height: number };
  // At 1280x720 the HUD frame is the page, so the card's page box is its HUD rect (tutorial-avoid.ts cardAvoidRect).
  const published = k.avoid.find((r) => Math.abs(r.x - cb.x) < 2 && Math.abs(r.y - cb.y) < 2 && Math.abs(r.w - cb.width) < 2 && Math.abs(r.h - cb.height) < 2);
  expect(published, `the counter's avoid list ${JSON.stringify(k.avoid)} has no rect equal to the card ${JSON.stringify(cb)}`).toBeDefined();
  const p = published as Box;
  const overlap = k.x < p.x + p.w && p.x < k.x + k.w && k.y < p.y + p.h && p.y < k.y + k.h;
  expect(k.stuck, `the counter is still stuck (faint) after the pops aged out: ${JSON.stringify(k)}`).toBe(false);
  expect(k.dx, `the counter never slid off its natural spot, so the card was not dodged: ${JSON.stringify(k)}`).toBeGreaterThan(0);
  expect(overlap, `the combo counter ${JSON.stringify({ x: k.x, y: k.y, w: k.w, h: k.h })} overlaps the lesson card ${JSON.stringify(p)}`).toBe(false);
  expect(errors).toEqual([]);
});

// Mid-arena the lesson card spans the foe's head, so the anchored counter cannot clear it; it takes the band slot (full alpha, beside the card) instead of staying faint under it.
test('a chained combo mid-arena puts the counter in the band slot, not stuck under the lesson card', async ({ page }) => {
  test.slow();
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page);
  await expect(page.locator('#tutorialCard')).toBeVisible();
  const hits = await page.evaluate<number>(`(async () => {
    const a = window.__TTE__.arena;
    const raf = () => new Promise((r) => requestAnimationFrame(r));
    const [me, foe] = a.characters();
    a.place(me.id, 700, 380, 0);
    let n = 0;
    for (let t = 0; t < 300 && n < 2; t++) {
      a.place(foe.id, 780, 380, 4);
      a.step(1, [t < 20 ? 64 : 32, 0]);
      // The HUD only needs a painted frame to publish the counter, so look every 4th tick (a combo outlives 4 ticks).
      if (t % 4 !== 3) continue;
      await raf();
      const c = a.fx().comboBoxes.find((b) => b.team === 0);
      n = c ? c.hits : 0;
    }
    return n;
  })()`);
  expect(hits, 'the idle tutorial foe was never chained to 2 hits').toBeGreaterThanOrEqual(2);
  type Box = { x: number; y: number; w: number; h: number };
  type Counter = Box & { mode: string; stuck: boolean; alpha: number };
  await page.evaluate('window.__TTE__.arena.ageFx(true)');
  let c: Counter | undefined;
  for (let i = 0; i < 60; i++) {
    await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    c = await page.evaluate<Counter | undefined>(`window.__TTE__.arena.fx().comboBoxes.find((b) => b.team === 0)`);
    if (c?.mode === 'band') break;
  }
  await page.evaluate('window.__TTE__.arena.ageFx(false)');
  const k = c as Counter;
  expect(k, 'no combo counter for team 0').toBeDefined();
  const card = (await page.locator('#tutorialCard').boundingBox()) as { x: number; y: number; width: number; height: number };
  const overlap = k.x < card.x + card.width && card.x < k.x + k.w && k.y < card.y + card.height && card.y < k.y + k.h;
  expect(k.mode, `the counter stayed anchored (stuck) under the card: ${JSON.stringify(k)}`).toBe('band');
  expect(k.alpha, 'the counter is faint').toBeGreaterThan(0.9);
  expect(overlap, `the counter ${JSON.stringify(k)} overlaps the card ${JSON.stringify(card)}`).toBe(false);
  expect(errors).toEqual([]);
});
