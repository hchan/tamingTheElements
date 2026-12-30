import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { characters, collectErrors, killEnemy } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';

// archon-board-layer slice E: one keyboard round trip on `?ff=boardDemo` (ideas/done/board-move-to-fight-e2e.md).
// Seed 1 (computed offline from src/core/board): the player is side 0, the computer side 1. Fiara (0,0) steps to (0,2), then
// (0,5), then attacks Sindarosa on (0,8). The computer's replies are fixed by the seed and the turn. The cursor starts on the Nexus (4,4).
// The player fights each contest in the Arena: the first is won by the hook (best of 3, both rounds), the second (Fiara onto
// Wispera) is given up from the pause menu, which counts as a loss and returns to the board.
// A direction counts only while the key is HELD across a frame (taps shorter than a frame are ignored by the scene), and a
// key held past REPEAT_MS (250 ms) steps again, so each step is: down, two frames, up, two frames.
// Shots go to .scratch/shots/board-look/ (or $SHOT_DIR).
const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots/board-look';
const raf2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';

async function hold(page: Page, keys: string[]): Promise<void> {
  for (const k of keys) await page.keyboard.down(k);
  await page.evaluate(raf2);
  for (const k of keys) await page.keyboard.up(k);
  await page.evaluate(raf2);
}

async function walk(page: Page, keys: string[], n: number): Promise<void> {
  for (let i = 0; i < n; i++) await hold(page, keys);
}

async function line(page: Page): Promise<string> {
  return (await page.locator('#liveRegion').textContent()) ?? '';
}

/** A little past a round's intro (nobody acts before tick 91). */
const PAST_INTRO = 100;
/** From the KO tick to the next round, or the match end: the 30-tick KO stop, the 120-tick KO phase and the 60-tick result card. */
const KO_TO_NEXT = 30 + 120 + 60;

const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)})`);

/** Wins the best of 3 for the player: the computer's health is emptied in two rounds. */
async function winMatch(page: Page): Promise<void> {
  for (let round = 0; round < 2; round++) {
    await step(page, PAST_INTRO);
    await killEnemy(page);
    await step(page, KO_TO_NEXT);
  }
}

/** The result card is up on the woken Board and nothing of the fight is left behind. */
async function backOnBoard(page: Page): Promise<void> {
  await waitFor(page, 'the fight ends and the result card shows', 'window.__TTE__?.board?.cardShown() === true');
  await expect(page.locator('#pauseOverlay, #pauseButton'), 'no pause menu left').toHaveCount(0);
  await expect(page.locator('#liveRegion'), 'one live region').toHaveCount(1);
  await expect(page.locator('#game canvas'), 'one canvas').toHaveCount(1);
}

/** Saves a shot of the canvas after two more frames, and attaches it to the report. */
async function shot(page: Page, name: string): Promise<void> {
  await page.evaluate(raf2);
  mkdirSync(DIR, { recursive: true });
  const body = await page.locator('#game canvas').screenshot({ path: `${DIR}/${name}.png` });
  await test.info().attach(name, { body, contentType: 'image/png' });
}

/** The card stays at least 300 ms, then any key returns to the grid. */
async function dismissCard(page: Page): Promise<void> {
  await page.evaluate('window.__cardAt = performance.now()');
  await waitFor(page, 'the result card has been up 450 ms', 'performance.now() - window.__cardAt >= 450');
  // The card closes by itself after 8 s, which slow software-renderer shots can use up. A Space after that is a press on the
  // player's next turn: the Board answers it ("That is a computer hero."), replacing the computer's move line.
  if (await page.evaluate<boolean>('window.__TTE__.board.cardShown()')) await hold(page, ['Space']);
  await page.evaluate(raf2);
}

test('board: move a piece into a contest, fight it in the Arena, the result card shows, a key returns to the grid', async ({ page }, info) => {
  test.slow(); // two Arena loads on a software renderer
  const errors = collectErrors(page);
  await page.goto('/?manual=1&seed=1&ff=boardDemo'); // not START: its seed=7 would clash with the seed the plan assumes
  const canvas = page.locator('#game canvas');
  await canvas.waitFor();
  await waitFor(page, 'the Board test hook', 'window.__TTE__?.board !== undefined');
  await page.evaluate('window.__TTE__.settled()');
  const live = page.locator('#liveRegion');

  await shot(page, 'board-opening');

  // Side 0: cursor (4,4) to Fiara (0,0), select, two squares down, confirm.
  await walk(page, ['ArrowLeft', 'ArrowUp'], 4);
  await hold(page, ['Space']);
  await expect(live, 'Fiara is selected').toContainText('Fiara selected', { timeout: 5000 });
  await shot(page, 'board-selected');
  await walk(page, ['ArrowDown'], 2);
  await hold(page, ['Space']);
  await expect(live, 'Fiara stepped').toContainText('Fiara moves to', { timeout: 5000 });

  // The computer answers as side 1 with no key pressed (Cyclonius to (5,6)) and leaves the cursor on its move.
  await expect(live, 'the computer moved Cyclonius').toContainText('Cyclonius moves to', { timeout: 8000 });
  await page.evaluate(raf2);
  mkdirSync(DIR, { recursive: true });
  const reply = await canvas.screenshot({ path: `${DIR}/board-ai-reply.png` });
  await info.attach('board-ai-reply', { body: reply, contentType: 'image/png' });

  // Side 0 again: cursor (5,6) to Fiara (0,2), select, three squares down, confirm. One direction at a time: two keys
  // pressed or released across a frame would step twice.
  await walk(page, ['ArrowLeft'], 5);
  await walk(page, ['ArrowUp'], 4);
  await hold(page, ['Space']);
  await expect(live, 'Fiara is selected again').toContainText('Fiara selected', { timeout: 8000 });
  await walk(page, ['ArrowDown'], 3);
  await hold(page, ['Space']);
  await expect(live, 'the computer moved Treenoc').toContainText('Treenoc moves to', { timeout: 8000 });

  // Side 0 once more: cursor (4,8) to Fiara (0,5), select, three squares down onto Sindarosa, confirm: the contest.
  await walk(page, ['ArrowLeft'], 4);
  await walk(page, ['ArrowUp'], 3);
  await hold(page, ['Space']);
  await expect(live, 'Fiara is selected for the attack').toContainText('Fiara selected', { timeout: 8000 });
  await walk(page, ['ArrowDown'], 3);
  await shot(page, 'board-selected-contest');
  // The Board's live region goes away with the flash when the Arena takes over, so keep every line it says.
  await page.evaluate(`window.__said = []; new MutationObserver(() => window.__said.push([...document.querySelectorAll('#liveRegion, #liveRegionAssertive')].map((n) => n.textContent).join(' '))).observe(document.body, { subtree: true, childList: true, characterData: true })`);
  await hold(page, ['Space']);
  await waitFor(page, 'the contest starts', `window.__said.some((t) => t.includes('Fiara attacks Sindarosa'))`);
  // The 400 ms split flash covers the board from the contest start: shoot at once (best effort, the fight may block frames).
  mkdirSync('.scratch', { recursive: true });
  await canvas.screenshot({ path: '.scratch/board-split-flash.png' });

  // The Board sleeps under the Arena: the player is Player 1 as Fiara against Sindarosa.
  await waitForArena(page);
  await step(page, 5);
  const names = await page.evaluate<string>('window.__TTE__.arena.rounds().then((r) => r.cards.join(" "))');
  expect(names.toLowerCase()).toContain('fiara');
  expect(names.toLowerCase()).toContain('sindarosa');
  await step(page, 115);
  await page.evaluate(raf2);
  mkdirSync(DIR, { recursive: true });
  const fight = await canvas.screenshot({ path: `${DIR}/board-move-to-fight-arena.png` });
  await info.attach('board-move-to-fight-arena', { body: fight, contentType: 'image/png' });
  expect((await characters(page)).length, 'two fighters').toBe(2);
  await winMatch(page);
  // A contest that does not end the run announces the same "X attacks Y" line again (the announcer drops that repeat), so
  // the line cannot tell the fight resolved: wait on the card itself.
  await backOnBoard(page);
  await expect(live, 'the woken Board announces the result').toContainText(/Fiara|Sindarosa/);
  await page.evaluate(raf2);
  mkdirSync(DIR, { recursive: true });
  const card = await canvas.screenshot({ path: `${DIR}/board-move-to-fight-card.png` });
  await info.attach('board-move-to-fight-card', { body: card, contentType: 'image/png' });

  await dismissCard(page);
  const grid = await canvas.screenshot({ path: `${DIR}/board-move-to-fight-grid.png` });
  await info.attach('board-move-to-fight-grid', { body: grid, contentType: 'image/png' });
  expect(grid.equals(card), 'the grid replaced the card').toBe(false);

  // The contest ended side 0's turn: the computer moves again once the card is gone, then the cursor answers.
  await expect(live, 'the computer moved after the card').toContainText('Cyclonius moves to', { timeout: 8000 });
  await shot(page, 'board-mid-game');
  const before = await line(page);
  await hold(page, ['ArrowDown']);
  await expect.poll(() => line(page), { timeout: 5000, message: 'the cursor moves after the card' }).not.toBe(before);

  // A second contest: cursor (4,5) to Fiara (0,8), then one square right onto Wispera. Escape opens the fight's own pause
  // menu, and Give up is a loss that returns to the board.
  await walk(page, ['ArrowLeft'], 4);
  await walk(page, ['ArrowDown'], 3);
  await hold(page, ['Space']);
  await expect(live, 'Fiara is selected for the second attack').toContainText('Fiara selected', { timeout: 8000 });
  await walk(page, ['ArrowRight'], 1);
  await hold(page, ['Space']);
  await waitForArena(page);
  await step(page, 100);
  // manual=1 holds the sim as a user pause, so the first Escape releases that hold and the second opens the pause menu.
  await page.keyboard.press('Escape');
  await waitFor(page, 'the manual hold is released', 'window.__TTE__.state().paused === false');
  await page.keyboard.press('Escape');
  await expect(page.locator('#pauseOverlay'), 'Escape pauses the fight').toBeVisible();
  await page.locator('#pauseGiveUp').click();
  await page.locator('#pauseGiveUp').click();
  await backOnBoard(page);
  const lost = await canvas.screenshot({ path: `${DIR}/board-move-to-fight-given-up.png` });
  await info.attach('board-move-to-fight-given-up', { body: lost, contentType: 'image/png' });
  await dismissCard(page);
  await expect(live, 'the computer moved after the second contest').toContainText(' moves to', { timeout: 8000 });
  await page.evaluate('window.__TTE__.settled()');
  expect(errors).toEqual([]);
});
