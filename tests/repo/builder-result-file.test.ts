import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FALLBACK_LABEL, RESULT_FILE, formatBuilderResult, parseBuilderResult, renderE2eResult, resolveGateLabel, writeResultAtomic } from '../../tools/ci/builder-result';
import { briefSkeleton } from '../../tools/ci/pool-launch';

describe('builder result file', () => {
  it('round-trips five lines', () => {
    const t = formatBuilderResult({ sha: 'abc', gate: 'gate:commit', exit: 0, e2e: '', followups: [], clean: true });
    expect(t.trimEnd().split('\n')).toHaveLength(5);
    expect(parseBuilderResult(t)).toEqual({ sha: 'abc', gate: 'gate:commit | exit 0', e2e: 'none', followups: 'none', 'worktree clean': 'yes' });
  });
  it('a fallback log forces the fallback label; unknown labels are refused', () => {
    const log = 'NOT a full gate:commit: cpu-fallback ran only 3 targeted test files';
    expect(resolveGateLabel('gate:commit', log)).toBe(FALLBACK_LABEL);
    expect(resolveGateLabel('gate:commit', 'gate:commit: pass in 9 s')).toBe('gate:commit');
    expect(resolveGateLabel('gate:commit full', '')).toBeNull();
    expect(resolveGateLabel('check:builder', 'check:builder: pass')).toBe('check:builder');
  });
  it('a skip records its reason and differs from the fallback label', () => {
    expect(resolveGateLabel('skipped', '', 'docs-only diff')).toBe('skipped (docs-only diff)');
    expect(resolveGateLabel('skipped', '')).toBe('skipped (reason not given)');
    expect(resolveGateLabel('skipped', '', 'x')).not.toBe(FALLBACK_LABEL);
    expect(resolveGateLabel('skipped', 'NOT a full gate:commit', 'x')).toBe(FALLBACK_LABEL);
  });
  it('a failed write leaves neither a partial file nor a temp file, and keeps the old result', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const root = mkdtempSync(join(resolve('.scratch'), 'br-atomic-'));
    try {
      mkdirSync(join(root, '.scratch'));
      writeFileSync(join(root, RESULT_FILE), 'old\n');
      expect(() =>
        writeResultAtomic(root, 'new\n', (p) => {
          writeFileSync(p, 'ne');
          throw new Error('crash');
        }),
      ).toThrow('crash');
      expect(readdirSync(join(root, '.scratch'))).toEqual(['builder-result.txt']);
      expect(readFileSync(join(root, RESULT_FILE), 'utf8')).toBe('old\n');
      writeResultAtomic(root, 'new\n');
      expect(readdirSync(join(root, '.scratch'))).toEqual(['builder-result.txt']);
      expect(readFileSync(join(root, RESULT_FILE), 'utf8')).toBe('new\n');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
  it('run from a subdirectory it writes to the git root .scratch', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const root = mkdtempSync(join(resolve('.scratch'), 'br-root-'));
    try {
      const git = (args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
      git(['init', '-q']);
      git(['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x']);
      mkdirSync(join(root, 'sub', 'deep'), { recursive: true });
      execFileSync(resolve('node_modules/.bin/tsx'), [resolve('tools/ci/builder-result.ts'), '--gate', 'gate:fast', '--exit', '0'], {
        cwd: join(root, 'sub', 'deep'),
        encoding: 'utf8',
      });
      expect(parseBuilderResult(readFileSync(join(root, RESULT_FILE), 'utf8'))?.gate).toBe('gate:fast | exit 0');
      expect(existsSync(join(root, 'sub', 'deep', '.scratch'))).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
  it('a typed e2e result renders one line; garbage is refused', () => {
    const json = JSON.stringify({ code: 1, verdict: 'red', runSha: 'abcdef0123', headSha: 'abcdef0123', machine: 'pc', lane: 'short', failing: ['tests/e2e/a.spec.ts:12'], flaky: false, knownRed: false, next: 'rerun on main' });
    expect(renderE2eResult(json)).toBe('red 1 tests/e2e/a.spec.ts:12 run abcdef0 pc next: rerun on main');
    expect(renderE2eResult('not json')).toBeNull();
    expect(renderE2eResult('{}')).toBeNull();
  });
  it('rejects malformed text', () => {
    expect(parseBuilderResult('sha: x\n')).toBeNull();
  });
  it('the builder brief and agent procedure require it', () => {
    expect(readFileSync('.claude/agents/wp-implementer.md', 'utf8')).toContain('builder:result');
    const brief = briefSkeleton({ slug: 's', brief: { slug: 's', files: [], shared: [], sim: false }, simNo: true } as never, '/w');
    expect(brief).toContain('builder-result.txt');
  });
});
