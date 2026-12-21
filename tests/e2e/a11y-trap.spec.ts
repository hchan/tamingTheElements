import { expect, test, type Page } from '@playwright/test';
import { frames, waitFor, waitForArena } from './support/wait';
import { START, collectErrors } from './parity/helpers';
import { SIGNATURE_TRAP_TEXT, TRAP_NAMES } from '../../src/core/data/text-ids';

// A11y of Arcade traps (idea a11y-trap-announcements): laying a trap is spoken in the polite live region.
// Page-side code is passed as strings (no DOM lib in tsconfig.node).

/** Round 1's intro (FUN-DESIGN 2.10): nobody acts until tick 91. */
const INTRO = 91;

/** Every spoken trap name: the base kinds plus each hero's signature trap (Pax plants Grave Tusks). */
const TRAP_NAME_ALTERNATION = [...TRAP_NAMES.filter((n) => n !== ''), ...Object.values(SIGNATURE_TRAP_TEXT).map((t) => t.name)].join('|');

const polite = (page: Page): Promise<string> => page.evaluate<string>(`document.getElementById('liveRegion')?.textContent ?? ''`);

const history = (page: Page): Promise<string[]> => page.evaluate<string[]>(`window.__TTE__.announcer.history()`);

async function start(page: Page): Promise<void> {
  await page.goto(`${START}&ff=arcade,fastAnnounce#arcade`);
  await page.getByLabel('Your race').selectOption('pax');
  await page.getByLabel('AI race').selectOption('sindarosa');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 300, 360, 0); a.place(foe.id, 1500, 360, 4); })()`);
}

test('laying a trap is spoken politely in words; no listener left behind', async ({ page }) => {
  const errors = collectErrors(page);
  await start(page);
  await page.keyboard.down('KeyZ');
  await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
  await page.keyboard.up('KeyZ');
  await page.evaluate(`window.__TTE__.arena.stepLive(4)`);
  await frames(page);
  // With ?ff=fastAnnounce the "armed" line can replace "placed" in the live region before a poll sees it, so the order is asserted on the spoken history.
  await expect.poll(() => history(page), { message: 'announcer spoke the placed trap line', timeout: 5000 }).toContainEqual(expect.stringMatching(new RegExp(`^Your (${TRAP_NAME_ALTERNATION}) placed\\.$`)));
  await expect(page.locator('#liveRegion')).toHaveAttribute('aria-live', 'polite');
  // The arming tick follows (TRAP_ARM_TICKS); it is spoken after the throttle gap.
  await page.evaluate(`window.__TTE__.arena.stepLive(40)`);
  await expect.poll(async () => { await frames(page); return history(page); }, { message: 'announcer spoke the trap armed line after placed', timeout: 8000 }).toContainEqual(expect.stringMatching(/ armed\.$/));
  const spoken = await history(page);
  const placedAt = spoken.findIndex((l) => / placed\.$/.test(l));
  const armedAt = spoken.findIndex((l) => / armed\.$/.test(l));
  expect(placedAt, 'placed line spoken').toBeGreaterThanOrEqual(0);
  expect(armedAt, 'armed line spoken after placed').toBeGreaterThan(placedAt);
  // The live region itself is used: it holds a spoken line (the latest one; later chatter such as a gem line may have replaced the trap line).
  await expect.poll(() => polite(page), { message: 'polite live region shows a spoken line' }).toMatch(/\.$/);

  await page.keyboard.press('Shift+P');
  await waitFor(page, 'arena unpaused after Shift+P', `window.__TTE__.arena.paused === false`);
  await page.keyboard.press('Shift+P');
  await page.getByRole('link', { name: 'Quit to menu' }).click();
  await waitFor(page, 'Quit to menu navigates to #main', `window.location.hash === '#main'`);
  await page.evaluate(`window.__TTE__.settled()`);
  await expect(page.locator('#game canvas')).toHaveCount(0);
  await expect(page.locator('#arcadeTrap')).toHaveCount(0);
  expect(await page.evaluate<number>(`window.__TTE__.listeners()`)).toBe(0);
  expect(errors).toEqual([]);
});
