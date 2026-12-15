// Performance probes (docs/PERFORMANCE.md). The numbers are attached to the report; the asserted bounds are deliberately very
// generous (SwiftShader is software rendering, CI machines are shared) so these catch only order-of-magnitude regressions.
import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { bestWindow } from './support/frame-stats';
import { ARENA_READY, waitFor } from './support/wait';

const READY = 'window.__TTE__ && window.__TTE__.ready === true';

interface FrameStats {
  frames: number;
  avgMs: number;
  p95Ms: number;
  maxMs: number;
  /** Frames longer than 100 ms (a rough "jank" count). */
  longFrames: number;
  /** Browser long tasks (>50 ms main-thread blocks) seen during the run. */
  longTasks: number;
}

// Page-side code is a string because tsconfig.node has no DOM lib. Each frame steps the sim once (like the real 50 Hz driver
// at 60 fps), then records the rAF-to-rAF delta, so the sim and the render both contribute to the measured frame time.
const FRAME_PROBE = (frames: number, budgetMs: number): string => `new Promise((resolve) => {
  const t0 = performance.now();
  let longTasks = 0;
  const obs = typeof PerformanceObserver === 'function' ? new PerformanceObserver((l) => { longTasks += l.getEntries().length; }) : null;
  try { obs && obs.observe({ entryTypes: ['longtask'] }); } catch (e) {}
  const deltas = [];
  let last = 0;
  const RIGHT = 8, PRIMARY = 16;
  const tick = (now) => {
    if (last) deltas.push(now - last);
    last = now;
    window.__TTE__.arena.step(1, [deltas.length % 7 < 4 ? RIGHT | PRIMARY : PRIMARY, 0]);
    if (deltas.length < ${String(frames)} && now - t0 < ${String(budgetMs)}) requestAnimationFrame(tick);
    else {
      obs && obs.disconnect();
      const sorted = deltas.slice().sort((a, b) => a - b);
      resolve({
        frames: deltas.length,
        // A window that collected no frame inside its budget reports the whole budget as its frame time.
        avgMs: deltas.length ? deltas.reduce((a, b) => a + b, 0) / deltas.length : ${String(budgetMs)},
        p95Ms: sorted[Math.floor(sorted.length * 0.95)] ?? ${String(budgetMs)},
        maxMs: sorted[sorted.length - 1] ?? ${String(budgetMs)},
        longFrames: deltas.filter((d) => d > 250).length,
        longTasks,
      });
    }
  };
  requestAnimationFrame(tick);
})`;

test('stepped battle frame time under SwiftShader stays within a very generous bound', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  await page.goto('/?ff=arenaDemo&manual=1');
  await page.locator('#game canvas').waitFor();
  await waitFor(page, 'demo arena scene is up', ARENA_READY);
  // Warm up shader compilation and texture upload so they do not count as frame time.
  await page.evaluate(`window.__TTE__.arena.step(30)`);

  // Machine load (other browsers, builds, a full run) shows up as bursts of slow frames, not as a steady slowdown. So measure
  // several independent windows and judge the best window's average (bestWindow): one burst cannot fail the test, but a renderer or sim
  // that is slow in every window still does. Never a fixed sleep; the windows are just more frames.
  // Each window is also capped by a wall-clock budget: under heavy load Chromium can starve rAF for a long time, and an
  // uncapped probe then hangs until the test timeout instead of reporting a (bad) frame time.
  test.setTimeout(120_000);
  const windows: FrameStats[] = [];
  for (let i = 0; i < 6; i++) windows.push(await page.evaluate<FrameStats>(FRAME_PROBE(120, 8000)));
  const stats = bestWindow(windows);
  await testInfo.attach('frame-time.json', { body: JSON.stringify({ best: stats, windows }, null, 2), contentType: 'application/json' });
  console.info(`frame time (SwiftShader), best of ${String(windows.length)} windows: ${JSON.stringify(stats)}`);

  // A healthy software-rendered window is ~17-20 ms per frame. The best window failing means frames take ~a quarter second
  // on average in every window, bursts or not (the renderer or sim is broken), not ordinary CI slowness.
  // A long frame is one over 250 ms (the bound above). The cutoff was 100 ms, but a loaded PC (load ~20) makes ordinary SwiftShader
  // frames ~80-120 ms (measured 2026-11-29: best windows avg 80-121 ms, 22-48 of 67-98 frames over 100 ms), so half the frames
  // were "long" without anything being broken.
  expect(stats.avgMs).toBeLessThan(250);
  expect(stats.frames).toBeGreaterThan(0);
  expect(stats.longFrames).toBeLessThan(stats.frames / 2);
  expect(errors).toEqual([]);
});

test('menu loads without Phaser: time to interactive and transferred bytes', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  const urls: string[] = [];
  page.on('response', (r) => urls.push(r.url()));

  await page.goto('/');
  await waitFor(page, 'test hook ready', READY);
  await page.locator('#menu').waitFor({ state: 'visible' });

  const timing = await page.evaluate<{ tti: number; transferred: number; resources: string[] }>(`(() => {
    const res = performance.getEntriesByType('resource');
    const nav = performance.getEntriesByType('navigation')[0];
    return {
      tti: performance.now(),
      transferred: res.reduce((a, r) => a + r.transferSize, 0) + (nav ? nav.transferSize : 0),
      resources: res.map((r) => r.name),
    };
  })()`);
  await testInfo.attach('menu-load.json', { body: JSON.stringify({ ...timing, requests: urls.length }, null, 2), contentType: 'application/json' });
  console.info(`menu load: tti ${timing.tti.toFixed(0)} ms, ${String(timing.transferred)} B transferred, ${String(urls.length)} requests`);

  expect(urls.filter((u) => /phaser/.test(u))).toEqual([]);
  expect(timing.resources.filter((u) => /phaser/.test(u))).toEqual([]);
  // Measured ~2.2 MB: ~85 KB of JS/CSS plus the menu key art (keyart-hires.webp ~1.5 MB, crest-hires.png ~590 KB). The Phaser chunk alone is
  // ~350 KB gzip and is also caught by the explicit /phaser/ URL checks above; a real menu growth is caught by size:check.
  expect(timing.transferred).toBeLessThan(3_500_000);
  // Menu visible and interactive well inside a very generous bound for a shared machine.
  expect(timing.tti).toBeLessThan(10_000);
  expect(errors).toEqual([]);
});

test('Phaser is downloaded only when play starts', async ({ page }) => {
  const errors = collectErrors(page);
  const urls: string[] = [];
  page.on('response', (r) => urls.push(r.url()));
  await page.goto('/?ff=play');
  await page.locator('#game canvas').waitFor();
  expect(urls.some((u) => /phaser-[^/]*\.js/.test(u))).toBe(true);
  expect(errors).toEqual([]);
});
