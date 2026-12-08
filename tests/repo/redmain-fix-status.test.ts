import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runTick, type RedmainDeps } from '../../tools/ci/redmain-fix';

const at = (h: number): Date => new Date(2026, 10, 27, h, 0);
const RED = 'd'.repeat(40);

describe('redmain:fix always writes a status', () => {
  let root: string;
  let out: string[];
  const gate = (state: string, failed: string[] = ['src/ui/x.test.ts']): void => {
    writeFileSync(join(root, 'tte-gate', 'pc-gate-status.json'), JSON.stringify({ sha: 'a'.repeat(40), state, firstRedSha: RED, lastGreenSha: null, failed }));
  };
  const deps = (hour: number): RedmainDeps => ({
    env: {}, repo: join(root, 'repo'), statusDir: join(root, 'tte-gate'), lockRoot: join(root, 'locks'), now: () => at(hour), out: (s) => { out.push(s); },
    run: () => ({ code: 0, stdout: '', stderr: '' }),
  });
  const status = (): { outcome: string; reason: string } => JSON.parse(readFileSync(join(root, 'tte-gate', 'redmain-status.json'), 'utf8')) as { outcome: string; reason: string };
  afterEach(() => { rmSync(root, { recursive: true, force: true }); });
  beforeEach(() => {
    root = mkdtempSync(join(resolve('.scratch'), 'redmain-status-'));
    for (const d of ['repo/.claude', 'tte-gate', 'locks']) mkdirSync(join(root, d), { recursive: true });
    out = [];
  });

  it('red main with the fixer off writes cannot-act and prints the RED line', () => {
    gate('red');
    runTick(deps(12), { dryRun: false });
    expect(status().outcome).toMatch(/^cannot-act:off/);
    expect(out.join('')).toContain('RED redmain:fix cannot act: off');
  });

  it('red main outside the daytime window writes cannot-act', () => {
    writeFileSync(join(root, 'repo', '.claude', 'red-main.on'), '');
    gate('red');
    runTick(deps(23), { dryRun: false });
    expect(status().outcome).toMatch(/^cannot-act:outside/);
    expect(out.join('')).toContain('RED redmain:fix cannot act: outside');
  });

  it('green main writes green and no RED line', () => {
    writeFileSync(join(root, 'repo', '.claude', 'red-main.on'), '');
    gate('pass', []);
    runTick(deps(12), { dryRun: false });
    expect(status().outcome).toBe('green');
    expect(out.join('')).not.toContain('RED redmain:fix');
  });

  it('a dry run writes nothing', () => {
    gate('red');
    runTick(deps(12), { dryRun: true });
    expect(() => status()).toThrow();
  });
});
