import { expect, test, type Page } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';

// Arcade round announcer and timer HUD (WP-arcade-announcer-view, FUN-DESIGN 2.10): "ROUND 1", "FIGHT!", the timer, "K.O."
// with "PERFECT", the round result and pips, live-region lines, reduced motion (text stays, no scale-in), Classic
// untouched and no listener left behind. Page-side code is passed as strings because tsconfig.node has no DOM lib.
// Manual stepping: banners run on the view tick, so they hold between steps.

interface Rounds {
  main: string;
  sub: string;
  visible: boolean;
  scale: number;
  timer: string;
  timerColor: string;
  band: number;
  cards: [string, string];
  won: [number, number];
}

/** Round 1's intro: nobody acts until tick 91. */
const INTRO = 91;
/** From the KO tick to `roundEnded`: the 30-tick KO stop, then the 120-tick KO phase. */
const KO_TO_RESULT = 30 + 120;

const rounds = (page: Page): Promise<Rounds | undefined> => page.evaluate<Rounds | undefined>(`window.__TTE__.arena.rounds()`);
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)})`);
const played = (page: Page): Promise<number> => page.evaluate<number>(`window.__TTE__.arena.arcadeAudio().then((a) => a.played)`);
const live = (page: Page): Promise<string> =>
  page.evaluate<string>(`[document.getElementById('liveRegion'), document.getElementById('liveRegionAssertive')].map((n) => n ? n.textContent : '').join(' | ')`);

async function demo(page: Page, ff: string): Promise<void> {
  await page.goto(`/?ff=${ff}&manual=1&seed=7`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
}

async function versus(page: Page): Promise<void> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
}

test('Arcade Versus: ROUND 1, FIGHT!, the timer, K.O. PERFECT, the result with a pip, then ROUND 2', async ({ page }) => {
  const errors = collectErrors(page);
  await versus(page);
  // The round HUD is a lazy chunk; once loaded it catches up with the intro already running.
  await expect.poll(async () => (await rounds(page))?.main, { message: 'round 1 banner is shown' }).toBe('ROUND 1');
  expect(await rounds(page)).toMatchObject({ visible: true, timer: '90', won: [0, 0] });
  await step(page, INTRO);
  expect(await rounds(page)).toMatchObject({ main: 'FIGHT!', visible: true, timer: '90' });
  // FIGHT! is gone by 0.6 s (qa-r47..r49: it overlapped the first hit); the timer counts the fight (no input: no hits, so no freeze holds it).
  await step(page, 31);
  expect((await rounds(page))?.visible).toBe(false);
  await step(page, 519);
  const fighting = await rounds(page);
  expect(fighting?.visible).toBe(false);
  expect(Number(fighting?.timer)).toBeGreaterThanOrEqual(78);
  expect(Number(fighting?.timer)).toBeLessThanOrEqual(80);
  // The foe (1v1) drops with the player untouched: a perfect KO.
  const [foe] = await characters(page, 1);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setHp(${String(foe?.id)}, 0); a.step(1); })()`);
  expect(await rounds(page)).toMatchObject({ main: 'K.O.', sub: 'PERFECT', visible: true });
  expect((await rounds(page))?.band).toBe(0);
  await step(page, KO_TO_RESULT);
  expect(await rounds(page)).toMatchObject({ main: 'PERFECT', sub: 'YOU WIN ROUND 1', won: [1, 0] });
  await step(page, 45);
  // The result card (60 ticks) is up and holds the round's words; ROUND 2 starts as it ends (banner lanes, QA r27: no ghosting behind it).
  expect(await rounds(page)).toMatchObject({ main: 'PERFECT', visible: false, won: [1, 0] });
  await step(page, 20);
  expect(await rounds(page)).toMatchObject({ main: 'ROUND 2', visible: true, timer: '90', won: [1, 0] });
  // It has the whole 1.4 s intro to read: still ROUND 2 a second in, then FIGHT!.
  await step(page, 50);
  expect(await rounds(page)).toMatchObject({ main: 'ROUND 2', visible: true });
  // WP-HF1: a small banner sits on the dark band, the big calls do not.
  expect((await rounds(page))?.band).toBeGreaterThan(0);
  await step(page, 20);
  expect(await rounds(page)).toMatchObject({ main: 'FIGHT!', visible: true });
  expect(errors).toEqual([]);
});

test('reduced motion: the banner text stays but does not scale in; Classic has no round HUD', async ({ page }) => {
  await demo(page, 'arenaDemo,arcade');
  await expect.poll(async () => (await rounds(page))?.main, { message: 'round 1 banner is shown' }).toBe('ROUND 1');
  // Tick 0: the banner has just appeared, so it is still scaling in.
  expect((await rounds(page))?.scale).toBeGreaterThan(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await demo(page, 'arenaDemo,arcade');
  await expect.poll(async () => (await rounds(page))?.main, { message: 'round 1 banner is shown' }).toBe('ROUND 1');
  expect(await rounds(page)).toMatchObject({ visible: true, scale: 1 });
  await demo(page, 'arenaDemo');
  expect(await rounds(page)).toBeUndefined();
});

test('Arcade Versus: live-region lines for the round, the fight and the KO; leaving keeps 0 listeners', async ({ page }) => {
  const errors = collectErrors(page);
  await versus(page);
  await expect.poll(async () => (await rounds(page))?.main, { message: 'round 1 banner is shown' }).toBe('ROUND 1');
  await step(page, INTRO);
  // FIGHT! is assertive, so it goes out at once (with "Round 1." if that line is still waiting).
  await expect.poll(() => live(page), { message: 'live region announces Fight!' }).toContain('Fight!');
  const [foe] = await characters(page, 1);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setHp(${String(foe?.id)}, 0); a.step(1); })()`);
  await expect.poll(() => live(page), { message: 'live region announces the perfect K.O.' }).toContain('K.O. You knocked out the enemy. Perfect.');
  await step(page, KO_TO_RESULT);
  await expect.poll(() => live(page), { message: 'live region announces the round 1 win', timeout: 10_000 }).toContain('You win round 1. Rounds 1 to 0.');
  await page.evaluate(`window.location.hash = '#main'`);
  await page.evaluate(`window.__TTE__.settled()`);
  await expect(page.locator('#game canvas')).toHaveCount(0);
  expect(await page.evaluate<number>(`window.__TTE__.listeners()`)).toBe(0);
  expect(await page.locator('#liveRegion').count()).toBe(0);
  expect(errors).toEqual([]);
});

test('Arcade Versus: a 2-2 draw starts sudden death, with its banner, live line and a screenshot', async ({ page }, info) => {
  const errors = collectErrors(page);
  await versus(page);
  await expect.poll(async () => (await rounds(page))?.main, { message: 'round 1 banner is shown' }).toBe('ROUND 1');
  // The first key press unlocks audio (browsers start a context suspended), so the sudden-death sting can be counted.
  await page.keyboard.press('Shift');
  await waitFor(page, 'audio unlocked', `window.__TTE__.arena.audio().unlocked === true`);
  await step(page, INTRO);
  // Rounds are 1-1; a double KO is a draw that makes it 2-2, which needs one more round.
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setRoundsWon(1, 1); for (const c of a.characters()) a.setHp(c.id, 0); a.step(1); })()`);
  expect(await rounds(page)).toMatchObject({ main: 'DOUBLE K.O.' });
  await step(page, KO_TO_RESULT);
  expect(await rounds(page)).toMatchObject({ sub: 'ROUND 1 DRAW', won: [2, 2] });
  const before = await played(page);
  await step(page, 60);
  // The result card (60 ticks) ends as the round starts: the intro banner is up at once, with the sting and the timer.
  expect(await rounds(page)).toMatchObject({ main: 'SUDDEN DEATH', visible: true, won: [2, 2] });
  // The sting (one cue) played at the round start, and the timer says it in words and its own colour, not only red.
  expect(await played(page)).toBe(before + 1);
  expect(await rounds(page)).toMatchObject({ timer: expect.stringMatching(/^SUDDEN \d\d$/), timerColor: '#c07ab0' });
  await expect.poll(() => page.evaluate<string>(`document.getElementById('liveRegionAssertive')?.textContent ?? ''`), { message: 'live region announces sudden death' })
    .toContain('Sudden death. One hit may decide the match.');
  const hp = await characters(page, 0);
  expect(hp[0]?.hp).toBeLessThan((hp[0]?.maxHp ?? 0) / 5);
  // The banner scales in over 30 view ticks (counted from the end of the card); the picture is taken near the end of the intro (it must fit the 1280 px width).
  await step(page, 40);
  expect(await rounds(page)).toMatchObject({ main: 'SUDDEN DEATH', visible: true });
  await step(page, 20);
  expect(await rounds(page)).toMatchObject({ main: 'SUDDEN DEATH', visible: true });
  await page.screenshot({ path: info.outputPath('sudden-death.png') });
  await step(page, 12);
  expect(await rounds(page)).toMatchObject({ main: 'FIGHT!' });
  expect(errors).toEqual([]);
});

test('Arcade Versus: both hero names show on a backing strip while ROUND slides in (HF2-4)', async ({ page }, info) => {
  for (const [w, h] of [[1280, 720]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await versus(page);
    await expect.poll(async () => (await rounds(page))?.main, { message: 'round 1 banner is shown' }).toBe('ROUND 1');
    await step(page, 5);
    const r = await rounds(page);
    expect(r?.cards[0]).not.toBe('');
    expect(r?.cards[1]).not.toBe('');
    await page.screenshot({ path: info.outputPath(`round-names-t5-${String(w)}.png`) });
    await step(page, 15);
    expect((await rounds(page))?.cards[0]).not.toBe('');
    await page.screenshot({ path: info.outputPath(`round-names-t20-${String(w)}.png`) });
  }
});

// QA r110 #11 (long gate, untagged: screenshot and wall-time measurement): the intro banner at tick 60 and its wall time in a
// free-running match. SHOT_DIR=<dir> saves intro-t60.png and intro-wall.txt (never needed to pass).
test('Arcade intro banner: screenshot at tick 60 and wall time (qa-r110)', async ({ page }) => {
  const shotDir = process.env['SHOT_DIR'];
  await versus(page);
  await expect.poll(async () => (await rounds(page))?.main, { message: 'round 1 banner is shown' }).toBe('ROUND 1');
  await step(page, 60);
  expect(await rounds(page)).toMatchObject({ main: 'ROUND 1', visible: true });
  if (shotDir) await page.screenshot({ path: `${shotDir}/intro-t60.png` });

  // Free-running: first frame with the banner visible to the first frame it is hidden after FIGHT!.
  await page.goto('/?seed=7&ff=arcade#arcade');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const wall = await page.evaluate<string>(`new Promise((resolve) => {
    const t0 = performance.now(); let first = -1, fight = -1;
    const poll = async () => {
      const r = await window.__TTE__.arena.rounds();
      const now = performance.now() - t0;
      if (r && r.visible && first < 0) first = now;
      if (r && r.main === 'FIGHT!' && r.visible && fight < 0) fight = now;
      if (first >= 0 && fight >= 0 && r && !r.visible) return resolve(JSON.stringify({ firstVisibleMs: Math.round(first), fightShownMs: Math.round(fight), hiddenMs: Math.round(now) }));
      if (now > 8000) return resolve(JSON.stringify({ timeout: true, first, fight }));
      requestAnimationFrame(poll);
    };
    poll();
  })`);
  test.info().annotations.push({ type: 'intro-wall', description: wall });
  if (shotDir) await (await import('node:fs/promises')).writeFile(`${shotDir}/intro-wall.txt`, wall);
});
