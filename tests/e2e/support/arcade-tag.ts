import type { Page } from '@playwright/test';
import { START } from '../parity/helpers';
import { frames, waitForArena } from './wait';

// Shared setup of arcade-tag.spec.ts and arcade-tag-rest.spec.ts (split so two PC workers share the file's time).
export interface Tag {
  lines: string[][];
  call: string;
  callScale: number;
  callSpan: [number, number];
  callBox: { x: number; y: number; w: number; h: number; headX: number; headY: number };
  flashes: number;
  ko: boolean;
}

/** Round 1's intro (FUN-DESIGN 2.10): nobody acts until tick 91. */
export const INTRO = 91;
export const KO_TO_ROUND_END = 30 + 120 + 60;
export const MENU = ['World Tour', 'Versus', 'Online', 'Settings', 'Help'];

/**
 * The tag view's last frame. One page-side evaluate: a single rAF (the game loop's callback, registered earlier, has run
 * its render by the time ours fires) then the read; it was two rAFs plus a second round trip per call.
 */
export const tag = (page: Page): Promise<Tag | undefined> =>
  page.evaluate<Tag | undefined>(`new Promise((r) => requestAnimationFrame(() => r(window.__TTE__.arena.tag())))`);
export const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)})`);
export const live = (page: Page): Promise<string> =>
  page.evaluate<string>(`[document.getElementById('liveRegion'), document.getElementById('liveRegionAssertive')].map((n) => n ? n.textContent : '').join(' | ')`);
/** Every text the live regions held from now on (a later "Healed." replaces the KO line within a few frames, so a poll of the current text can miss it). */
export const recordLive = (page: Page): Promise<unknown> =>
  page.evaluate(`(() => { const log = (window.__liveLog = []); for (const id of ['liveRegion', 'liveRegionAssertive']) { const n = document.getElementById(id); if (n) new MutationObserver(() => { if (n.textContent) log.push(n.textContent); }).observe(n, { childList: true, characterData: true, subtree: true }); } })()`);
export const liveLog = async (page: Page): Promise<string> => {
  await frames(page); // the announcer releases a queued line (1.5 s gap) on a rendered frame
  return page.evaluate<string>(`(window.__liveLog || []).join(' | ')`);
};
export const focusedId = (page: Page): Promise<string> => page.evaluate<string>(`document.activeElement ? document.activeElement.id : ''`);

/** The picker in 2v2: Sindarosa and Pax against the AI's Fiara (its partner from seed 7); the arena after the intro. */
export async function fight2v2(page: Page): Promise<void> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption('2');
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('Your partner (2v2)').selectOption('pax');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, INTRO);
}

