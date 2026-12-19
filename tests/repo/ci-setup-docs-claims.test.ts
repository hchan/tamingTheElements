import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** Facts docs/OPTIMISTIC-CI.md, VISUAL-QA.md and PARITY.md state about tools/ci, package.json and workflows. */
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const ci = read('docs/OPTIMISTIC-CI.md');
const visual = read('docs/VISUAL-QA.md');
const parity = read('docs/PARITY.md');
const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;
const ticks = (s: string): string[] => [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1] as string);
const num = (file: string, name: string): number => Number(new RegExp(`${name}\\s*=\\s*(\\d+)`).exec(read(file))?.[1]);

describe('OPTIMISTIC-CI.md constants match tools/ci', () => {
  it('pc-gate timing constants (30, 45 and 60 min; 4 h heartbeat)', () => {
    expect(read('tools/ci/pc-gate-logic.ts')).toMatch(/SUPERSEDE_PENDING_MS = 30 \* 60_000/);
    expect(read('tools/ci/pc-gate-logic.ts')).toMatch(/RUNNING_CANCEL_MS = 45 \* 60_000/);
    expect(read('tools/ci/pc-gate-logic.ts')).toMatch(/STALE_PENDING_MS = 60 \* 60_000/);
    expect(num('tools/ci/pc-gate-notify.ts', 'HEARTBEAT_MIN')).toBe(4);
    for (const s of ['after 30 min (`SUPERSEDE_PENDING_MS`)', 'run 45 min (`RUNNING_CANCEL_MS`)', 'at 60 min (`STALE_PENDING_MS`)', '`HEARTBEAT_MIN` (4 h)']) expect(ci).toContain(s);
  });
  it('launchd intervals, merge-queue defaults and floors', () => {
    expect(num('tools/ci/nightly-install.ts', 'PC_GATE_INTERVAL_SEC')).toBe(300);
    expect(num('tools/ci/nightly-install.ts', 'REDMAIN_INTERVAL_SEC')).toBe(600);
    expect(num('tools/ci/merge-queue-recent.ts', 'DEFAULT_RECENT_MERGES')).toBe(10);
    expect(num('tools/ci/mq-rc.ts', 'EXIT_NEW_REPO_RED')).toBe(21);
    expect(num('tools/ci/pool-disk.ts', 'LAUNCH_FLOOR_GB')).toBe(20);
    expect(num('tools/ci/pool-battery.ts', 'BATTERY_FLOOR_PCT')).toBe(20);
    for (const s of ['(every 300 s)', '(every 600 s', '(default 10)', 'exit **21**', 'under 20 GB free', 'at or below 20 %']) expect(ci).toContain(s);
  });
  it('every tools/ci path and pnpm script it names exists', () => {
    const paths = ticks(ci).map((t) => /^(tools\/ci\/[\w.-]+\.(?:ts|sh|json))/.exec(t)?.[1]).filter((p): p is string => p !== undefined);
    expect(paths.length).toBeGreaterThan(20);
    expect(paths.filter((p) => !existsSync(resolve(root, p)))).toEqual([]);
    const named = ticks(ci).map((t) => /^pnpm ([\w:-]+)/.exec(t)?.[1]).filter((p): p is string => p !== undefined);
    expect(named.length).toBeGreaterThan(10);
    expect(named.filter((n) => !(n in scripts) && n !== 'exec' && !n.endsWith(':'))).toEqual([]);
  });
  it('switch files in the table are gitignored by .claude/*.on', () => {
    const files = ticks(ci).filter((t) => /^\.claude\/[\w-]+\.on$/.test(t));
    expect(files.length).toBeGreaterThan(5);
    expect(read('.gitignore')).toMatch(/^\.claude\/\*\.on$/m);
    expect(ci).toContain('`.gitignore` lists `.claude/*.on`');
  });
  it('slot times in push-slot.ts accept 23, 02 and 05', () => {
    const src = read('tools/ci/push-slot.ts');
    for (const s of ['23', '02', '05']) expect(src).toContain(s);
    expect(ci).toContain('`push-slot.ts --slot 23\\|02\\|05`');
  });
});

describe('VISUAL-QA.md and PARITY.md name real things', () => {
  it('visual scripts, runner, config, workflow and specs exist', () => {
    for (const s of ['visual:capture', 'visual:pacing', 'visual:regress', 'visual:update', 'visual:abilities', 'visual:stills']) {
      expect(scripts[s], s).toBeDefined();
      expect(visual).toContain(`pnpm ${s}`);
    }
    for (const p of ['playwright.visual.config.ts', 'tools/visual/run.ts', '.github/workflows/visual.yml', 'tests/visual/ability-audit.spec.ts', 'tests/visual/stills.spec.ts', 'tests/e2e/help-shot.spec.ts']) {
      expect(visual).toContain(p);
      expect(existsSync(resolve(root, p)), p).toBe(true);
    }
    expect(read('.github/workflows/visual.yml')).toMatch(/cron: '23 5 \* \* 1'/);
    expect(visual).toContain('weekly on Monday at 05:23 UTC');
  });
  it('PARITY header paths and commands exist', () => {
    for (const p of ['tests/repo/parity.test.ts', 'docs/legacy/ARCHIVE.md', 'docs/legacy/KNOWN-BUGS.md']) {
      expect(existsSync(resolve(root, p)), p).toBe(true);
    }
    for (const s of ['test:oracle', 'oracle:restore']) {
      expect(scripts[s], s).toBeDefined();
      expect(parity).toContain(`pnpm ${s}`);
    }
  });
});
