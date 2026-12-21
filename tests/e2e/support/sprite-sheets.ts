import { expect, type Page } from '@playwright/test';
import { encodePng } from '../../../tools/assets/png-lite';
import { waitForArena } from './wait';
import { isCollectedConsoleMessage } from '../parity/console-filter';

// Shared setup of sprite-sheets.spec.ts and sprite-sheets-fixture.spec.ts (split so two PC workers share the file's time).
export const FRAME = 80;
/** idle/E (4 frames) then walk/E (4 frames) on one 640x80 shelf, each frame a solid colour. */
export function fixtureAtlas(): Buffer {
  const w = FRAME * 8;
  const data = new Uint8Array(w * FRAME * 4);
  for (let y = 0; y < FRAME; y++) {
    for (let x = 0; x < w; x++) data.set([40 + 25 * Math.floor(x / FRAME), 200, 90, 255], (y * w + x) * 4);
  }
  return Buffer.from(encodePng({ width: w, height: FRAME, data }));
}
const frames = (x0: number): [number, number][] => [0, 1, 2, 3].map((i) => [x0 + i * FRAME, 0]);
export const FIXTURE_MANIFEST = {
  spec: { frame: FRAME, maxSize: 2048, dirs: [], actions: [] },
  sheets: [
    { sprite: 'curomo', url: 'img/sheets/curomo.png', width: FRAME * 8, height: FRAME, rows: [
      { key: 'idle/E', frames: frames(0) },
      { key: 'walk/E', frames: frames(FRAME * 4) },
    ] },
  ],
};

export interface Drawn { id: number; texture: string; frame: string; flipX: boolean; rotation: number; graded: boolean }
export interface SheetProbe { loaded: string[]; characters: Drawn[] }

export const probe = (page: Page): Promise<SheetProbe | undefined> => page.evaluate<SheetProbe | undefined>('window.__TTE__.arena.sheets()');

export function collect(page: Page): { errors: string[]; sheetRequests: string[] } {
  const errors: string[] = [];
  const sheetRequests: string[] = [];
  page.on('console', (m) => { if (isCollectedConsoleMessage(m.type(), m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { if (r.url().includes('/img/sheets/')) sheetRequests.push(r.url()); });
  return { errors, sheetRequests };
}

/** Classic demo (Curomo vs Pax), stepped once so both are drawn; returns Curomo's entity id. */
export async function openDemo(page: Page): Promise<number> {
  await page.goto('/?ff=arenaDemo&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(1)');
  await expect.poll(async () => (await probe(page))?.characters.length ?? 0, { message: 'demo draws both characters' }).toBe(2);
  const drawn = (await probe(page))?.characters ?? [];
  const curomo = drawn.find((c) => c.texture.endsWith(':curomo'));
  expect(curomo, JSON.stringify(drawn)).toBeDefined();
  return curomo?.id ?? -1;
}

/**
 * Pins the character at one spot facing `dir` while the sim keeps ticking for ~40 rendered frames, so the view sees it
 * standing (the walk blend only settles while ticks advance: a manually stepped sim counts as paused between steps).
 */
export async function face(page: Page, id: number, dir: number): Promise<void> {
  await page.evaluate(`(async () => {
    const a = window.__TTE__.arena;
    for (let k = 0; k < 40; k++) {
      a.step(1);
      a.place(${String(id)}, 200, 380, ${String(dir)});
      await new Promise((r) => requestAnimationFrame(r));
    }
  })()`);
}
export const drawnAs = async (page: Page, id: number): Promise<Drawn | undefined> => (await probe(page))?.characters.find((c) => c.id === id);

