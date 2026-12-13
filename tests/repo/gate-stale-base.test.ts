import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { main } from '../../tools/ci/gate';
import { ALLOW_STALE_ENV, EXIT_GATE_STALE_BASE, staleBaseVerdict } from '../../tools/ci/gate-stale-base';
import { MAX_FORK_BEHIND } from '../../tools/ci/merge-queue-pure';

describe('gate:fast stale base verdict', () => {
  it('passes silently at the limit', () => {
    expect(staleBaseVerdict(MAX_FORK_BEHIND, false)).toEqual({ refuse: false, message: undefined });
    expect(staleBaseVerdict(0, false).refuse).toBe(false);
  });
  it('refuses above the limit and names the count and the rebase command', () => {
    const v = staleBaseVerdict(MAX_FORK_BEHIND + 1, false);
    expect(v.refuse).toBe(true);
    expect(v.message).toContain(String(MAX_FORK_BEHIND + 1));
    expect(v.message).toContain('git rebase main');
    expect(v.message).toContain(ALLOW_STALE_ENV);
  });
  it('only warns under the opt-out', () => {
    const v = staleBaseVerdict(MAX_FORK_BEHIND + 50, true);
    expect(v.refuse).toBe(false);
    expect(v.message).toMatch(/^WARNING/);
  });
  it('names the gate', () => {
    expect(staleBaseVerdict(99, false, 'gate:commit').message).toMatch(/^gate:commit:/);
  });
});

describe('gate:commit call site', () => {
  const sh = (cwd: string, args: string[]): void => {
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { timeout: 60_000, cwd, stdio: 'ignore' });
  };
  const staleRepo = (): string => {
    mkdirSync('.scratch', { recursive: true });
    const dir = mkdtempSync(join('.scratch', 'stale-base-'));
    sh(dir, ['init', '-q', '-b', 'main']);
    sh(dir, ['commit', '-q', '--allow-empty', '-m', 'c0']);
    sh(dir, ['branch', 'work']);
    for (let i = 0; i < MAX_FORK_BEHIND + 2; i++) sh(dir, ['commit', '-q', '--allow-empty', '-m', `m${String(i)}`]);
    sh(dir, ['checkout', '-q', 'work']);
    return dir;
  };
  it('refuses with exit 9 before running anything', async () => {
    const dir = staleRepo();
    try {
      const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
      expect(await main(['commit'], {}, dir)).toBe(EXIT_GATE_STALE_BASE);
      expect(log.mock.calls.flat().join('\n')).toContain('gate:commit: base is');
      log.mockRestore();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('gate:push refuses too, and warns under the opt-out', async () => {
    const dir = staleRepo();
    try {
      const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
      expect(await main(['push'], {}, dir)).toBe(EXIT_GATE_STALE_BASE);
      expect(log.mock.calls.flat().join('\n')).toContain('gate:push: base is');
      log.mockClear();
      await main(['push'], { [ALLOW_STALE_ENV]: '1' }, dir).catch(() => 0);
      expect(log.mock.calls.flat().join('\n')).toMatch(/WARNING gate:push: base is/);
      log.mockRestore();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
