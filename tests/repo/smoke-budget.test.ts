import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';

// Path-independent: resolved from this file, never from process.cwd() (a worktree or a run from another folder must not change it).
const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));

// The short gate runs only the @smoke e2e set (rules: test-gate-labels). It must stay small, single-browser and on the core path.
interface ListedSpec { title: string; file: string; line: number; tests: { projectName: string }[] }
interface ListedSuite { specs?: ListedSpec[]; suites?: ListedSuite[] }

function listSmoke(): ListedSpec[] {
  const out = execFileSync(`${REPO_ROOT}node_modules/.bin/playwright`, ['test', '--list', '--grep', '@smoke', '--reporter=json'], {
    cwd: REPO_ROOT,
    timeout: 120_000,
    encoding: 'utf8',
    env: { ...process.env, E2E_PORT: process.env.E2E_PORT ?? '7934' },
    maxBuffer: 16 * 1024 * 1024,
  });
  const found: ListedSpec[] = [];
  const walk = (s: ListedSuite): void => {
    found.push(...(s.specs ?? []));
    (s.suites ?? []).forEach(walk);
  };
  (JSON.parse(out) as { suites: ListedSuite[] }).suites.forEach(walk);
  return found;
}

describe('@smoke set', () => {
  // Listed in a hook, not at collection: a listing failure is then a normal red test with a message, not a file that fails to load.
  let specs: ListedSpec[] = [];
  beforeAll(() => {
    specs = listSmoke();
  });

  it('has 10-15 tests in at most 15 files', () => {
    expect(specs.length).toBeGreaterThanOrEqual(10);
    expect(specs.length).toBeLessThanOrEqual(15);
    expect(new Set(specs.map((s) => s.file)).size).toBeLessThanOrEqual(15);
  });

  it('runs in chromium only', () => {
    for (const s of specs) expect(s.tests.map((t) => t.projectName), s.title).toEqual([expect.stringMatching(/^chromium(-small)?$/)]);
  });

  it('covers the core path: boot, menu, versus, desktop viewports (online has no @smoke spec: the quick-match spec builds its own bundle and takes minutes)', () => {
    const files = new Set(specs.map((s) => s.file));
    for (const f of ['smoke.spec.ts', 'arcade.spec.ts', 'versus-hero-pick.spec.ts', 'responsive.spec.ts', 'match-end.spec.ts', 'pause-menu.spec.ts']) {
      expect(files, f).toContain(f);
    }
  });
});
