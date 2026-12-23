import { defineConfig } from '@playwright/test';
import { glLaunchArgs } from './tools/ci/e2e-gl';
import { assertBrowserSlot, e2ePort, reuseServer } from './tools/ci/e2e-port';

assertBrowserSlot();

// E2E_PORT overrides the per-checkout default port (tools/ci/e2e-port.ts), so worktrees run side by side.
const PORT = e2ePort(process.cwd());
// TTE_E2E_HTTP2=1: the server speaks HTTP/2 over TLS with a throwaway self-signed cert (tools/ci/e2e-server.ts).
const SCHEME = process.env['TTE_E2E_HTTP2'] === '1' ? 'https' : 'http';

// Opt-in small viewport (ideas/brainstorm/e2e-30min-small-viewport-1221.md): SwiftShader renders on the CPU, so cost scales with pixel count.
// Only specs that never read or depend on the page size belong here; everything else keeps Playwright's default 1280x720.
const SMALL_VIEWPORT_SPECS = [/arcade\.spec\.ts$/, /arcade-super\.spec\.ts$/, /tester-mode\.spec\.ts$/];

export default defineConfig({
  testDir: 'tests/e2e',
  // Default 1 everywhere; the PC full lane sets TTE_E2E_WORKERS=3 (tools/ci/pc-job.ts LANES, docs/TESTING.md).
  workers: Number(process.env['TTE_E2E_WORKERS'] ?? 1),
  // Soft deadline below the PC wall-clock cap (tools/ci/pc-job.ts softDeadlineSec): at the deadline Playwright stops and the reporters still write results.json, so a too-long run is partial, not lost.
  globalTimeout: Number(process.env['TTE_E2E_GLOBAL_TIMEOUT_SEC'] ?? 0) * 1000,
  forbidOnly: true, // a committed test.only fails the run instead of silently running one test
  timeout: 60_000, // software-rendered CI runners are slower than a local GPU
  // CI only: one retry, with a trace. A pass-after-retry is reported as flaky by Playwright; never hide it (docs/TESTING.md).
  // TTE_E2E_RETRIES overrides it (the router sets 1 for the PC short lane); a flaky pass is still listed as flaky.
  retries: Number(process.env['TTE_E2E_RETRIES'] ?? (process.env.CI ? 1 : 0)),
  expect: { timeout: 10_000 }, // default 5 s is tight for SwiftShader first paint; assertions poll, so passes stay fast
  reporter: [['list'], ['html', { open: 'never' }], ['./tools/ci/e2e-reporter.ts']], // the last one writes results.jsonl and report.md (docs/TESTING.md)
  use: {
    baseURL: `${SCHEME}://localhost:${PORT}`,
    ignoreHTTPSErrors: SCHEME === 'https',
    actionTimeout: 30_000, // also bounds waitForFunction: a cold Phaser chunk load on a loaded machine can pass 15 s; still fails with a clear message before the 60 s test timeout
    navigationTimeout: 30_000,
    trace: 'on-first-retry',
    launchOptions: {
      // SwiftShader software WebGL by default; TTE_E2E_GL=gpu swaps in hardware ANGLE (tools/ci/e2e-gl.ts). Never --disable-gpu.
      args: glLaunchArgs(process.env),
    },
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' }, testIgnore: SMALL_VIEWPORT_SPECS },
    { name: 'chromium-small', use: { browserName: 'chromium', viewport: { width: 640, height: 360 } }, testMatch: SMALL_VIEWPORT_SPECS },
  ],
  webServer: {
    // tools/ci/e2e-server.ts builds with `--mode test` (compiles in window.__TTE__; production builds never contain it), then runs
    // `vite preview` supervised: a dead server is logged to .scratch/e2e-server.log and restarted (ideas/done/e2e-webserver-health.md).
    command: `corepack pnpm exec tsx tools/ci/e2e-server.ts ${PORT}`,
    url: `${SCHEME}://localhost:${PORT}`,
    ignoreHTTPSErrors: true,
    reuseExistingServer: reuseServer(), // opt-in (E2E_REUSE=1): silent reuse caused cross-run contamination
    timeout: 120_000,
    // A normal teardown SIGTERMs the group: the supervisor stops vite and writes `stop: SIGTERM`; Playwright SIGKILLs the group after 5 s.
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
  },
});
