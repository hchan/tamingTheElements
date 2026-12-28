import type { Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { expect, test } from './support/test';
import { withLoadRetry } from './support/transient-nav';
import { waitForArena } from './support/wait';

// Page-side code is passed as strings because tsconfig.node has no DOM lib.
const CHARS = `window.__TTE__.arena.characters()`;
const RIGHT = 8;

interface Ch {
  id: number;
  team: number;
  x: number;
  y: number;
}

async function openArena(page: Page): Promise<void> {
  // A code file lost to a host network change gives the game's load-failure page instead of a canvas; one reload is safe.
  await withLoadRetry(page, async () => {
    await page.goto('/?ff=arenaDemo&manual=1');
    const failure = page.locator('[role="alert"] h1');
    await page.locator('#game canvas').or(failure).first().waitFor();
    if (await failure.isVisible()) throw new Error(`the game showed its error page: ${(await failure.textContent()) ?? ''}`);
    await waitForArena(page);
  });
}

/** Opens a fresh arena (same seed), steps 100 ticks with the given commands, returns [hash before, hash after]. */
async function runOnce(page: Page, cmds: [number, number]): Promise<[number, number]> {
  await openArena(page);
  const before = await page.evaluate<number>(`window.__TTE__.arena.hash()`);
  await page.evaluate(`window.__TTE__.arena.step(100, ${JSON.stringify(cmds)})`);
  const after = await page.evaluate<number>(`window.__TTE__.arena.hash()`);
  return [before, after];
}

test('arena renders two finite-positioned characters and steps deterministically', { tag: '@smoke' }, async ({ page }) => {
  // Four arena boots and 300 stepped ticks under SwiftShader take 27 s on a quiet lane; the loaded nightly hit 82 s (ideas/done/e2e-nightly-5reds-1128.md).
  test.slow();
  const errors = collectErrors(page);
  let drops = 1; // TEMP PROOF
  await page.route(/\/assets\/phaser-config-[^/]*\.js$/, (route) => (drops-- > 0 ? route.abort('connectionreset') : route.continue()));
  await openArena(page);

  const chars = await page.evaluate<Ch[]>(CHARS);
  expect(chars).toHaveLength(2);
  for (const c of chars) {
    expect(Number.isFinite(c.x)).toBe(true);
    expect(Number.isFinite(c.y)).toBe(true);
  }
  const canvas = await page.locator('#game canvas').boundingBox();
  expect(canvas?.width).toBeGreaterThan(0);

  const first = await runOnce(page, [RIGHT, 0]);
  expect(first[1]).not.toBe(first[0]);
  const moved = await page.evaluate<Ch[]>(CHARS);
  const p1Before = chars.find((c) => c.team === 0);
  const p1After = moved.find((c) => c.team === 0);
  expect(p1After?.x).not.toBe(p1Before?.x);

  const second = await runOnce(page, [RIGHT, 0]);
  expect(second).toEqual(first);

  const other = await runOnce(page, [0, 0]);
  expect(other[1]).not.toBe(first[1]);

  expect(errors.filter((e) => !e.includes('ERR_CONNECTION_RESET'))).toEqual([]); // TEMP PROOF
});

test('forceNoWebgl shows the error screen', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?ff=forceNoWebgl');
  await expect(page.getByRole('alert')).toContainText('WebGL is required');
  await expect(page.locator('#game canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});
