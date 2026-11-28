import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseReady } from '../../tools/ci/coord-state';
import { EXIT_STALE_BASE, MAX_BASE_BEHIND, briefSlug, dedupeQueue, isStaleBase, resolveBrief, staleBaseArgs } from '../../tools/ci/mq-runner-pure';

describe('mq-runner dedupe', () => {
  it('keeps the first line per branch and drops blanks', () => {
    expect(dedupeQueue(['a\tone', '', 'b\ttwo', 'a\tone again', 'b\tx'])).toEqual(['a\tone', 'b\ttwo']);
  });
});

describe('mq-runner resolve brief', () => {
  it('writes a parseable ready row for rc 4 and 7', () => {
    for (const rc of [4, 7]) {
      const t = resolveBrief('wt/x', 'Do x (x)', rc, '');
      expect(parseReady(t).map((r) => r.slug)).toEqual([briefSlug('wt/x')]);
      expect(t).toContain(`rc ${String(rc)}`);
    }
  });
  it('writes nothing for other codes or when already listed', () => {
    for (const rc of [0, 1, 5, 6]) expect(resolveBrief('b', 's', rc, '')).toBe('');
    expect(resolveBrief('b', 's', 4, resolveBrief('b', 's', 4, ''))).toBe('');
  });
});

describe('mq-runner stale base', () => {
  it('builds the is-ancestor check against main~MAX and treats status 1 as stale', () => {
    expect(staleBaseArgs('wt/x')).toEqual(['merge-base', '--is-ancestor', `main~${String(MAX_BASE_BEHIND)}`, 'wt/x']);
    expect(isStaleBase(1)).toBe(true);
    expect(isStaleBase(0)).toBe(false);
    expect(isStaleBase(128)).toBe(false);
  });
  it('refuses a stale branch with a requeue brief', () => {
    const t = resolveBrief('wt/x', 'Do x (x)', EXIT_STALE_BASE, '');
    expect(parseReady(t).map((r) => r.slug)).toEqual([briefSlug('wt/x')]);
    expect(t).toContain('behind main');
  });
  it('really detects staleness in a git repo', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const d = mkdtempSync(join(process.cwd(), '.scratch', 'mqs-'));
    const g = (...a: string[]): number | null => spawnSync('git', a, { cwd: d }).status;
    g('init', '-q', '-b', 'main');
    g('config', 'user.email', 'a@b.c');
    g('config', 'user.name', 'n');
    g('commit', '-q', '--allow-empty', '-m', 'c0');
    g('branch', 'old');
    for (let i = 0; i < 3; i++) g('commit', '-q', '--allow-empty', '-m', `c${String(i + 1)}`);
    expect(isStaleBase(g(...staleBaseArgs('old', 2)))).toBe(true);
    expect(isStaleBase(g(...staleBaseArgs('old', 3)))).toBe(false);
    rmSync(d, { recursive: true, force: true });
  });
});
