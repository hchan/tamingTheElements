import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A job that hits its time limit is cancelled and the Pages deploy is skipped, so a finished push never goes live. It happened to
// `check` (2026-12-21, limit 15 min) and to `coverage` (2026-12-28, limit 15 min, after runs of 14.4 to 14.6 min). Slowest seen so
// far: check 19.9 min, coverage 15 min. The limits only have to stop a hung job, so keep them at about twice that.
const MIN_LIMIT: Readonly<Record<string, number>> = { check: 40, coverage: 30 };

describe('ci.yml job time limits', () => {
  it.each(Object.entries(MIN_LIMIT))('gives the %s job at least %i minutes', (job, min) => {
    const yml = readFileSync('.github/workflows/ci.yml', 'utf8');
    const m = new RegExp(`\\n {2}${job}:\\n(?: {4}.*\\n)*? {4}timeout-minutes: (\\d+)`).exec(yml);
    expect(m, `${job} job timeout-minutes not found`).not.toBeNull();
    expect(Number(m?.[1])).toBeGreaterThanOrEqual(min);
  });
});

// Linting the whole repo with type information outgrew Node's default 4 GB heap on 2026-12-28, on the GitHub runner (exit 134, no
// deploy) and in the PC's full check. The limit sits in the script itself, so every place that runs `pnpm lint` gets it.
describe('lint memory', () => {
  it('gives the lint script at least 8 GB of heap', () => {
    const { scripts } = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    const m = /^node --max-old-space-size=(\d+) \S*eslint\.js \. /.exec(scripts['lint'] ?? '');
    expect(Number(m?.[1])).toBeGreaterThanOrEqual(8192);
  });

  it('is what the GitHub check job runs', () => {
    expect(readFileSync('.github/workflows/ci.yml', 'utf8')).toContain('- run: corepack pnpm lint\n');
  });
});
