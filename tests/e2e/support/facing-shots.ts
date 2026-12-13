import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { waitForArena } from './wait';

// Shared helpers of the hero facing shot specs (hero-facing-*-shots.spec.ts). Shots are judged by eye; nothing asserts pixels.
export const HEROES = ['abyssor', 'brazgor', 'curomo', 'cyclonius', 'durrok', 'echo', 'fiara', 'glimmaw', 'hyalia', 'ishimi', 'kindrel', 'lavax',
  'morblass', 'nykra', 'ouroth', 'pax', 'quarrak', 'rokcore', 'sindarosa', 'treenoc', 'umbrel', 'vortigal', 'wispera', 'zephra'];
export const SHOT_DIR = process.env['SHOT_DIR'];
// Command bits (src/core/sim/commands.ts): up 1, down 2, left 4, right 8, primary 16, secondary 32, dash 1<<11, super 1<<13, run 1<<16.
export const CMD = { up: 1, down: 2, left: 4, right: 8, primary: 16, secondary: 32, dash: 1 << 11, super: 1 << 13, run: 1 << 16 } as const;
/** Round 1's intro and the KO-to-next-round span (ticks), as in arcade-tag.spec.ts. */
export const INTRO = 91;
export const KO_TO_ROUND_END = 30 + 120 + 60;

export const raf = (page: Page): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
export const step = (page: Page, n: number, cmds: readonly [number, number] = [0, 0]): Promise<unknown> =>
  page.evaluate(`window.__TTE__.arena.step(${String(n)}, [${String(cmds[0])}, ${String(cmds[1])}])`);
/** The other hero of a pair (the foe is fiara, or brazgor against fiara). */
export const foeOf = (slug: string): string => (slug === 'fiara' ? 'brazgor' : 'fiara');

/** The active character id of a team, as a string for page-side code. */
export const ids = async (page: Page, team: number): Promise<string> => {
  const chars = await page.evaluate<{ id: number; team: number }[]>('window.__TTE__.arena.characters()');
  return String(chars.find((c) => c.team === team)?.id);
};

/** Opens a 1v1 manual arena (hero left, foe right) past the intro and the first-run hint. */
export async function open1v1(page: Page, hero: string, foe: string): Promise<void> {
  await page.goto(`/?manual=1&seed=7&hero=${hero}&foe=${foe}`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await step(page, 260);
  await page.evaluate(`document.querySelector('.firstRunDone')?.click()`);
}

/** Opens a 2v2 arena through the picker: lead and partner on the left against `foe`, past the intro. */
export async function open2v2(page: Page, lead: string, partner: string, foe: string): Promise<void> {
  await page.goto(`/?manual=1&seed=7&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption('2');
  await page.getByLabel('Your race').selectOption(lead);
  await page.getByLabel('Your partner (2v2)').selectOption(partner);
  await page.getByLabel('AI race').selectOption(foe);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, 260);
  await page.evaluate(`document.querySelector('.firstRunDone')?.click()`);
}

export const place = (page: Page, id: string, x: number, y: number, dir = 0): Promise<unknown> =>
  page.evaluate(`window.__TTE__.arena.place(${id}, ${String(x)}, ${String(y)}, ${String(dir)})`);

/** Puts `me` and `them` on the same row: the hero is left of the foe when meX < foeX. */
export const setup = async (page: Page, me: string, them: string, meX: number, foeX: number): Promise<void> => {
  await place(page, me, meX, 300);
  await place(page, them, foeX, 300);
  await step(page, 1);
};

/** Steps until the pan camera has caught up with the fighters just placed (it eases toward them, so a shot straight after `place` frames the old spot). */
export async function settleCamera(page: Page): Promise<void> {
  let last = Number.NaN;
  for (let i = 0; i < 60; i++) {
    await step(page, 5);
    await raf(page);
    const { centerX } = await page.evaluate<{ centerX: number }>('window.__TTE__.arena.camera()');
    if (Math.abs(centerX - last) < 0.5) return;
    last = centerX;
  }
}

/** A screenshot function writing `<prefix>-<slug>-<name>.png` to SHOT_DIR (else the output dir); `full` shoots the page, not just the canvas. */
export function shooter(page: Page, prefix: string, slug: string, outputDir: string): (n: string, full?: boolean) => Promise<void> {
  const dir = SHOT_DIR ?? outputDir;
  mkdirSync(dir, { recursive: true });
  return async (n, full = false) => {
    await raf(page);
    const path = `${dir}/${prefix}-${slug}-${n}.png`;
    if (full) await page.screenshot({ path });
    else await page.locator('#game canvas').screenshot({ path });
  };
}
