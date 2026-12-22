import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from '@playwright/test';
import base from './playwright.config';
import { splitHead } from './tools/ci/e2e-order';

// Full lane only (tools/ci/e2e-route-remote.ts adds `--config playwright.ordered.config.ts`): the costliest specs run first.
// Playwright dispatches projects in config order but ignores CLI file order (see tools/ci/e2e-order.ts).
const files = readdirSync('tests/e2e').filter((f) => f.endsWith('.spec.ts'));
const durations = JSON.parse(readFileSync('tools/ci/e2e-durations.json', 'utf8')) as { specs: Record<string, { sec: number }> };
const { head } = splitHead(durations, files);
const browser = { use: { browserName: 'chromium' as const } };

// Spread, not defineConfig(base, ...): that merges projects by name and keeps the base chromium project first.
export default defineConfig({
  ...base,
  forbidOnly: true,
  projects: [
    ...head.map((f, i) => ({ name: `chromium-head-${String(i + 1).padStart(2, '0')}`, testMatch: `**/${f}`, ...browser })),
    { name: 'chromium', testIgnore: head.map((f) => `**/${f}`), ...browser },
  ],
});
