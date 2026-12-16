import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FALLBACK_LABEL, isBuilderResultStale, statusHash, SKIP_REASON_MAX, cleanSkipReason, RESULT_FILE, formatBuilderResult, parseBuilderResult, renderE2eResult, resolveGateLabel, writeResultAtomic } from '../../tools/ci/builder-result';
import { briefSkeleton } from '../../tools/ci/pool-launch';
import { scratchGit } from './scratch-git-testkit';

const parsed = (text: string) => {
  const r = parseBuilderResult(text);
  if (!r) throw new Error('unparseable builder result');
  return r;
};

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
    expect(resolveGateLabel('check:pc', 'check:pc: pass')).toBe('check:pc');
  });
  it('a skip records its reason and differs from the fallback label', () => {
    expect(resolveGateLabel('skipped', '', 'docs-only diff')).toBe('skipped (docs-only diff)');
    expect(resolveGateLabel('skipped', '')).toBeNull();
    expect(resolveGateLabel('skipped', '', '  \n ')).toBeNull();
    expect(resolveGateLabel('skipped', '', 'x')).not.toBe(FALLBACK_LABEL);
    expect(resolveGateLabel('skipped', 'NOT a full gate:commit', 'x')).toBe(FALLBACK_LABEL);
  });
  it('a long skip reason is cut to 200 chars and newlines are stripped', () => {
    const label = resolveGateLabel('skipped', '', `a\nb ${'x'.repeat(500)}`) ?? '';
    expect(label).not.toContain('\n');
    expect(label).toBe(`skipped (${cleanSkipReason(`a\nb ${'x'.repeat(500)}`)})`);
    expect(cleanSkipReason('y'.repeat(500))).toHaveLength(SKIP_REASON_MAX);
  });
  it('the CLI records and prints --reason, and exits 2 for a skip without one', () => {
    const run = (extra: string[]) =>
      spawnSync(resolve('node_modules/.bin/tsx'), [resolve('tools/ci/builder-result.ts'), '--gate', 'skipped', '--exit', '0', '--failing-first', 't', 'n/a', 'test', ...extra], { encoding: 'utf8', timeout: 120_000 });
    const ok = run(['--reason', 'gate:fast queued behind slot for 20 min']);
    expect(ok.status).toBe(0);
    expect(ok.stdout).toContain('gate: skipped (gate:fast queued behind slot for 20 min) | exit 0');
    expect(run([]).status).toBe(2);
    expect(run(['--reason', '  ']).status).toBe(2);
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
      const git = scratchGit(root);
      git('init', '-q');
      git('commit', '-q', '--allow-empty', '-m', 'x');
      mkdirSync(join(root, 'sub', 'deep'), { recursive: true });
      execFileSync(resolve('node_modules/.bin/tsx'), [resolve('tools/ci/builder-result.ts'), '--gate', 'skipped', '--reason', 'test', '--exit', '0', '--failing-first', 't', 'n/a', 'test'], {
        cwd: join(root, 'sub', 'deep'),
        timeout: 120_000,
        encoding: 'utf8',
      });
      expect(parseBuilderResult(readFileSync(join(root, RESULT_FILE), 'utf8'))?.gate).toBe('skipped (test) | exit 0');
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
  it('records a status hash line; a legacy five-line result still parses', () => {
    const t = formatBuilderResult({ sha: 'abc', gate: 'g', exit: 0, e2e: '', followups: [], clean: false, statusHash: statusHash(' M a.ts\n') });
    expect(t.trimEnd().split('\n')).toHaveLength(6);
    expect(parseBuilderResult(t)?.['status hash']).toBe(statusHash(' M a.ts'));
    const legacy = formatBuilderResult({ sha: 'abc', gate: 'g', exit: 0, e2e: '', followups: [], clean: true });
    expect(parseBuilderResult(legacy)?.['status hash']).toBeUndefined();
    expect(parseBuilderResult(`${legacy}bogus: 1\n`)).toBeNull();
  });
  it('isBuilderResultStale flags a moved HEAD, a changed tree and a flipped clean flag', () => {
    const write = (clean: boolean, porcelain: string) => parsed(formatBuilderResult({ sha: 'aaa', gate: 'g', exit: 0, e2e: '', followups: [], clean, statusHash: statusHash(porcelain) }));
    const dirty = write(false, ' M a.ts\n');
    expect(isBuilderResultStale(dirty, 'aaa', ' M a.ts\n')).toBe(false);
    expect(isBuilderResultStale(dirty, 'bbb', ' M a.ts\n')).toBe(true); // committed since
    expect(isBuilderResultStale(dirty, 'aaa', '')).toBe(true); // reverted since: stored "no" is stale
    expect(isBuilderResultStale(dirty, 'aaa', ' M a.ts\n M b.ts\n')).toBe(true); // still dirty, different tree
    expect(isBuilderResultStale(write(true, ''), 'aaa', '')).toBe(false);
    expect(isBuilderResultStale(write(true, ''), 'aaa', '?? x\n')).toBe(true);
    const legacy = parsed(formatBuilderResult({ sha: 'aaa', gate: 'g', exit: 0, e2e: '', followups: [], clean: true }));
    expect(isBuilderResultStale(legacy, 'aaa', '')).toBe(false);
    expect(isBuilderResultStale(legacy, 'aaa', '?? x')).toBe(true);
  });
  it('the CLI writes a status hash that matches the live tree', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const root = mkdtempSync(join(resolve('.scratch'), 'br-stale-'));
    try {
      const env = { ...process.env, GIT_CEILING_DIRECTORIES: resolve('.scratch') };
      const git = (args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: root, encoding: 'utf8', env, timeout: 120_000 });
      git(['init', '-q']);
      git(['commit', '-q', '--allow-empty', '-m', 'x']);
      writeFileSync(join(root, '.git', 'info', 'exclude'), '.scratch/\n'); // as in the real repo, where .scratch is gitignored
      writeFileSync(join(root, 'f.txt'), 'x');
      execFileSync(resolve('node_modules/.bin/tsx'), [resolve('tools/ci/builder-result.ts'), '--gate', 'skipped', '--reason', 'test', '--exit', '0', '--failing-first', 't', 'n/a', 'test'], { cwd: root, encoding: 'utf8', env, timeout: 120_000 });
      const r = parsed(readFileSync(join(root, RESULT_FILE), 'utf8'));
      expect(r['worktree clean']).toBe('no');
      expect(isBuilderResultStale(r, git(['rev-parse', 'HEAD']), git(['status', '--porcelain']))).toBe(false);
      rmSync(join(root, 'f.txt'));
      expect(isBuilderResultStale(r, git(['rev-parse', 'HEAD']), git(['status', '--porcelain']))).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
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
