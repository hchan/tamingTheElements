import { defineConfig } from '@playwright/test';
import { assertBrowserSlot, e2ePort, reuseServer } from './tools/ci/e2e-port';

assertBrowserSlot();

// Visual QA pipeline (docs/VISUAL-QA.md): screenshots, videos, regression baselines and the frame-pacing probe.
// E2E_PORT overrides the per-checkout default port (tools/ci/e2e-port.ts).
const PORT = e2ePort(process.cwd());

const launchOptions = {
  // SwiftShader software WebGL; never --disable-gpu.
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
};

export default defineConfig({
  testDir: 'tests/visual',
  // Playwright wipes outputDir on every run; the deliverables go to test-results/visual/ (outside it) on purpose.
  outputDir: 'test-results/visual-run',
  // Linux baselines are the source of truth for CI. Other platforms have their own (git-ignored) folders.
  snapshotPathTemplate: '{testDir}/__baselines__/{platform}/{projectName}/{arg}{ext}',
  workers: 1,
  forbidOnly: true, // a committed test.only fails the run instead of silently running one test
  fullyParallel: false,
  retries: 0,
  timeout: 90_000,
  reporter: [['list']],
  expect: {
    toHaveScreenshot: {
      // Same-machine SwiftShader output is near identical; allow a little text anti-aliasing noise.
      maxDiffPixelRatio: 0.005,
      threshold: 0.2,
      animations: 'disabled',
      caret: 'hide',
    },
  },
  use: {
    baseURL: `http://localhost:${PORT}`,
    launchOptions,
    reducedMotion: 'no-preference',
  },
  projects: [
    { name: 'capture', testMatch: /capture(-[a-z]+)?\.spec\.ts/, use: { browserName: 'chromium' } },
    { name: 'regression', testMatch: /regression\.spec\.ts/, use: { browserName: 'chromium' } },
    { name: 'videos', testMatch: /videos\.spec\.ts/, use: { browserName: 'chromium' } },
    { name: 'abilities', testMatch: /ability-audit\.spec\.ts/, use: { browserName: 'chromium' } },
    { name: 'stills', testMatch: /stills\.spec\.ts/, use: { browserName: 'chromium' } },
    { name: 'pacing', testMatch: /pacing\.spec\.ts/, use: { browserName: 'chromium' } },
  ],
  webServer: {
    // Shared supervised build (`--mode test`, so window.__TTE__ exists) + preview; see tools/ci/e2e-server.ts.
    command: `corepack pnpm exec tsx tools/ci/e2e-server.ts ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: reuseServer(),
    timeout: 120_000,
  },
});
