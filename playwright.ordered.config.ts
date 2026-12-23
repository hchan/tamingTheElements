import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from '@playwright/test';
import base, { SMALL_VIEWPORT_SPECS } from './playwright.config';
import { HEAD_COUNT, parseRunFiles, RUN_FILES_ENV, splitHead } from './tools/ci/e2e-order';

// Full lane only (tools/ci/e2e-route-remote.ts adds `--config playwright.ordered.config.ts`): the costliest specs run first.
// Playwright dispatches projects in config order but ignores CLI file order (see tools/ci/e2e-order.ts).
const files = readdirSync('tests/e2e').filter((f) => f.endsWith('.spec.ts'));
const durations = JSON.parse(readFileSync('tools/ci/e2e-durations.json', 'utf8')) as { specs: Record<string, { sec: number }> };
// The router sets TTE_E2E_RUN_FILES to the run's spec files, so head slots go only to specs the run executes (unset: every spec).
const { head } = splitHead(durations, files, HEAD_COUNT, parseRunFiles(process.env[RUN_FILES_ENV]));
const headGlobs = head.map((f) => `**/${f}`);
const browser = { use: { browserName: 'chromium' as const } };
const small = { ...browser.use, viewport: { width: 640, height: 360 } };

// Spread, not defineConfig(base, ...): that merges projects by name and keeps the base chromium project first.
export default defineConfig({
  ...base,
  forbidOnly: true,
  projects: [
    // A head spec keeps the small viewport when the base config would give it to chromium-small.
    ...head.map((f, i) => ({
      name: `chromium-head-${String(i + 1).padStart(2, '0')}`,
      testMatch: `**/${f}`,
      use: SMALL_VIEWPORT_SPECS.some((re) => re.test(f)) ? small : browser.use,
    })),
    { name: 'chromium', testIgnore: [...SMALL_VIEWPORT_SPECS, ...headGlobs], ...browser },
    { name: 'chromium-small', use: small, testMatch: SMALL_VIEWPORT_SPECS, testIgnore: headGlobs },
  ],
});
