import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// phaser4-effects step 2: SwiftShader frame cost of a SpriteGPULayer weather layer (5k and 50k quads) over the demo arena.
// Measurement spec: logs mean/p95 requestAnimationFrame interval per case; the only assertion is that frames are measured.
// Page code is passed as strings (no DOM lib).

const FRAMES = 40;
const CAP_MS = 25_000;
type Stat = { mean: number; p95: number; frames: number };

const measure = (page: Page): Promise<Stat> =>
  page.evaluate<Stat>(`new Promise((resolve) => {
    const dts = []; let last = 0; let n = ${String(FRAMES + 5)}; const t0 = performance.now();
    const f = (t) => {
      if (last) dts.push(t - last);
      last = t;
      if (--n > 0 && performance.now() - t0 < ${String(CAP_MS)}) return requestAnimationFrame(f);
      const d = dts.slice(Math.min(5, dts.length - 1)).sort((a, b) => a - b);
      resolve({ mean: d.reduce((a, b) => a + b, 0) / d.length, p95: d[Math.floor(d.length * 0.95)], frames: d.length });
    };
    requestAnimationFrame(f);
  })`);

test('SpriteGPULayer weather frame cost at 5k and 50k quads', async ({ page }) => {
  test.setTimeout(200_000);
  const errors = collectErrors(page);
  await page.goto('/?ff=arenaDemo&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  const base = await measure(page);
  const out: Record<string, Stat> = { base };
  for (const n of [5000, 50000]) {
    await page.evaluate(`window.__layer = window.__TTE__.gpuLayer(${String(n)})`);
    out[`quads${String(n)}`] = await measure(page);
    await page.evaluate(`window.__layer.destroy()`);
  }
  console.log(`GPU-LAYER-COST ${JSON.stringify(out)}`);
  expect(base.mean).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
