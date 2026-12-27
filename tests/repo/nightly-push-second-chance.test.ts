import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { carriedOverRed, dispatchPages, DISPATCH_PAGES_ARGS, lastCleanRun, pushArgsFor, pushLastGreen, type PushDeps } from '../../tools/ci/nightly-push';
import { redsAreUnrelated } from '../../tools/ci/nightly-red-unrelated';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');

describe('pushArgsFor hex guard and dispatchPages', () => {
  it('accepts a 40 or 64 hex sha and builds the plain sha:main push', () => {
    expect(pushArgsFor(SHA)).toEqual(['push', 'origin', `${SHA}:main`]);
    expect(pushArgsFor('d'.repeat(64))).toEqual(['push', 'origin', `${'d'.repeat(64)}:main`]);
  });
  it.each(['', 'main', 'HEAD', 'abc123', 'C'.repeat(40), `${SHA} `, `${'c'.repeat(39)}g`, 'c'.repeat(41)])('throws for %j (an empty sha would delete origin main)', (s) => {
    expect(() => pushArgsFor(s)).toThrow(/hex/);
  });
  it('dispatchPages runs gh without GITHUB_TOKEN and reports success or the cron fallback', () => {
    const calls: { cmd: string; args: readonly string[]; env: Record<string, string | undefined> }[] = [];
    const out: string[] = [];
    const mk = (code: number) => ({
      env: { GITHUB_TOKEN: 'x', PATH: '/bin' },
      repo: '/r',
      out: (s: string) => out.push(s),
      run: (cmd: string, args: readonly string[], _cwd: string, env: Record<string, string | undefined>) => {
        calls.push({ cmd, args, env });
        return { code, stdout: '', stderr: '' };
      },
    });
    expect(dispatchPages(mk(0))).toBe(true);
    expect(calls[0]).toMatchObject({ cmd: 'gh', args: DISPATCH_PAGES_ARGS });
    expect(calls[0]?.env).not.toHaveProperty('GITHUB_TOKEN');
    expect(dispatchPages(mk(1))).toBe(false);
    expect(out).toEqual(['Pages build dispatched\n', 'Pages dispatch failed (the daily cron will deploy)\n']);
  });
});

describe('push second chance: the last sha whose full run had no new reds', () => {
  const A = 'a'.repeat(40);
  const B = 'b'.repeat(40);
  const green = (sha: string): string => JSON.stringify(finishStatus(pendingStatus(sha, 'raw-1', 's'), 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC'));
  const newRed = (sha: string): string => JSON.stringify(finishStatus(pendingStatus(sha, 'raw-1', 's'), 1, { passed: 1, failed: [{ file: 'a.spec.ts', title: 'x' }], flaky: [] }, [], 'f', 'PC'));
  it('picks the newest clean run, skipping tonight, new-red nights and corrupt lines', () => {
    expect(lastCleanRun([green(A), 'junk', newRed(B), green(SHA)], SHA)?.sha).toBe(A);
    expect(lastCleanRun([green(A), newRed(B)], B)?.sha).toBe(A);
    expect(lastCleanRun([newRed(A)], B)).toBeUndefined();
    expect(lastCleanRun([], B)).toBeUndefined();
  });
  const red = (sha: string, titles: string[]): string => {
    const failed = titles.map((title) => ({ file: 'a.spec.ts', title }));
    return JSON.stringify(finishStatus(pendingStatus(sha, 'raw-1', 's'), 1, { passed: 1, failed, flaky: [] }, [], 'f', 'PC'));
  };
  it('carriedOverRed: only when every unrecorded red was already failing in the previous run', () => {
    expect(carriedOverRed([red(A, ['x', 'y']), red(B, ['x'])], B)?.sha).toBe(B);
    expect(carriedOverRed([red(A, ['x']), red(B, ['x', 'z'])], B)).toBeUndefined();
    expect(carriedOverRed([red(B, ['x'])], B)).toBeUndefined();
    expect(carriedOverRed([green(A), red(B, ['x'])], B)).toBeUndefined();
  });
  it('pushLastGreen pushes tonight when no clean run exists but every red carried over', () => {
    const dir = mkdtempSync(join(resolve('.scratch'), 'nightly-carry-'));
    try {
      const calls: string[] = [];
      const d: PushDeps = { env: {}, repo: dir, statusDir: dir, now: () => new Date(2026, 10, 20, 2, 0, 0), out: () => undefined, run: (cmd, args) => {
        calls.push(`${cmd} ${args.join(' ')}`);
        const ok = (stdout = '') => ({ code: 0, stdout, stderr: '' });
        if (args[0] === 'rev-list') return ok('2\n');
        if (args[0] === 'merge-base' && args[3] === 'origin/main') return { code: 1, stdout: '', stderr: '' };
        if (args.join(' ') === 'rev-parse HEAD') return ok(`${B}\n`);
        return ok();
      } };
      writeFileSync(join(dir, 'nightly-history.jsonl'), `${red(A, ['x'])}\n${red(B, ['x'])}\n`);
      expect(pushLastGreen(d, B, Date.now())).toBe(true);
      expect(calls.filter((c) => c.startsWith('git push'))).toEqual([`git push origin ${B}:main`]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('pushes exactly that sha (plain fast-forward), never HEAD or main; false without a clean run', () => {
    const dir = mkdtempSync(join(resolve('.scratch'), 'nightly-second-'));
    mkdirSync(resolve('.scratch'), { recursive: true });
    try {
      const calls: string[] = [];
      const d: PushDeps = { env: {}, repo: dir, statusDir: dir, now: () => new Date(2026, 10, 20, 2, 0, 0), out: () => undefined, run: (cmd, args) => {
        calls.push(`${cmd} ${args.join(' ')}`);
        const ok = (stdout = '') => ({ code: 0, stdout, stderr: '' });
        if (args[0] === 'rev-list') return ok('2\n');
        if (args[0] === 'merge-base' && args[3] === 'origin/main') return { code: 1, stdout: '', stderr: '' };
        if (args.join(' ') === 'rev-parse HEAD') return ok(`${A}\n`);
        return ok();
      } };
      expect(pushLastGreen(d, B, Date.now())).toBe(false);
      writeFileSync(join(dir, 'nightly-history.jsonl'), `${green(A)}\n${newRed(B)}\n`);
      expect(pushLastGreen(d, B, Date.now())).toBe(true);
      expect(calls.filter((c) => c.startsWith('git push'))).toEqual([`git push origin ${A}:main`]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('pushLastGreen: a last green run already inside origin/main is no target; the status names tonight sha (no fresh target)', () => {
    const dir = mkdtempSync(join(resolve('.scratch'), 'nightly-behind-'));
    try {
      const out: string[] = [];
      const d: PushDeps = { env: {}, repo: dir, statusDir: dir, now: () => new Date(2026, 11, 2, 2, 0, 0), out: (l) => out.push(l), run: (_cmd, args) => {
        const ok = (stdout = '', code = 0) => ({ code, stdout, stderr: '' });
        // origin/main is not an ancestor of A, but A is an ancestor of origin/main (A already pushed).
        if (args[0] === 'merge-base' && args[2] === 'origin/main') return ok('', 1);
        return ok();
      } };
      writeFileSync(join(dir, 'nightly-history.jsonl'), `${green(A)}\n${newRed(B)}\n`);
      expect(pushLastGreen(d, B, Date.now())).toBe(false);
      const st = JSON.parse(readFileSync(join(dir, 'nightly-push-status.json'), 'utf8')) as { pushed: boolean; sha: string; verdict: string; blockers: string[] };
      expect(st.pushed).toBe(false);
      expect(st.sha).toBe(B);
      expect(st.verdict).toBe('new-red');
      expect(st.blockers.join(' ')).toContain('no fresh target');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('pushLastGreen skips a last green run that origin/main does not descend from and asks for a fresh run', () => {
    const dir = mkdtempSync(join(resolve('.scratch'), 'nightly-stale-'));
    try {
      const calls: string[] = [];
      const out: string[] = [];
      const d: PushDeps = { env: {}, repo: dir, statusDir: dir, now: () => new Date(2026, 10, 29, 2, 0, 0), out: (l) => out.push(l), run: (cmd, args) => {
        calls.push(`${cmd} ${args.join(' ')}`);
        const ok = (stdout = '', code = 0) => ({ code, stdout, stderr: '' });
        if (args[0] === 'merge-base' && args.includes('origin/main')) return ok('', 1);
        if (args[0] === 'rev-list') return ok('2\n');
        return ok();
      } };
      writeFileSync(join(dir, 'nightly-history.jsonl'), `${green(A)}\n${newRed(B)}\n`);
      expect(pushLastGreen(d, B, Date.now())).toBe(false);
      expect(calls.filter((c) => c.startsWith('git push'))).toEqual([]);
      const st = JSON.parse(readFileSync(join(dir, 'nightly-push-status.json'), 'utf8')) as { pushed: boolean; blockers: string[] };
      expect(st.pushed).toBe(false);
      expect(st.blockers.join(' ')).toContain('fresh green full run of current main is needed');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('pushLastGreen with unrelated reds', () => {
  const A = 'a'.repeat(40);
  const B = 'b'.repeat(40);
  const green = JSON.stringify(finishStatus(pendingStatus(A, 'raw-1', 's'), 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC'));
  const newRed = JSON.stringify(finishStatus(pendingStatus(B, 'raw-1', 's'), 1, { passed: 1, failed: [{ file: 'tests/e2e/a.spec.ts', title: 'x' }], flaky: [] }, [], 'f', 'PC'));
  const pushed = (changed: string, spec: string | undefined): string[] => {
    const dir = mkdtempSync(join(resolve('.scratch'), 'nightly-unrel-'));
    try {
      if (spec !== undefined) {
        mkdirSync(join(dir, 'tests/e2e'), { recursive: true });
        writeFileSync(join(dir, 'tests/e2e/a.spec.ts'), spec);
      }
      const calls: string[] = [];
      const d: PushDeps = { env: {}, repo: dir, statusDir: dir, now: () => new Date(2026, 10, 29, 2, 0, 0), out: () => undefined, run: (cmd, args) => {
        calls.push(`${cmd} ${args.join(' ')}`);
        const ok = (stdout = '') => ({ code: 0, stdout, stderr: '' });
        if (args[0] === 'diff') return ok(changed);
        if (args[0] === 'rev-list') return ok('2\n');
        if (args[0] === 'merge-base' && args[3] === 'origin/main') return { code: 1, stdout: '', stderr: '' };
        if (args.join(' ') === 'rev-parse HEAD') return ok(`${B}\n`);
        return ok();
      } };
      writeFileSync(join(dir, 'nightly-history.jsonl'), `${green}\n${newRed}\n`);
      expect(pushLastGreen(d, B, Date.now())).toBe(true);
      return calls.filter((c) => c.startsWith('git push'));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  const spec = "import { test } from '@playwright/test';\nimport { g } from '../../src/" + "ui/menu';\n";
  it('pushes tonight when the red spec and its imports are untouched by the diff', () => {
    expect(pushed('docs/x.md\n', spec)).toEqual([`git push origin ${B}:main`]);
  });
  it('falls back to the last green sha when the diff touches the spec, an import, or the spec is unreadable', () => {
    expect(pushed('tests/e2e/a.spec.ts\n', spec)).toEqual([`git push origin ${A}:main`]);
    expect(pushed('src/ui/menu.ts\n', spec)).toEqual([`git push origin ${A}:main`]);
    expect(pushed('docs/x.md\n', undefined)).toEqual([`git push origin ${A}:main`]);
  });
});

describe('redsAreUnrelated (pure)', () => {
  const imports: Record<string, string[]> = {
    'tests/e2e/a.spec.ts': ['@playwright/test', './fixtures/game', '../../src/ui/menu'],
    'tests/e2e/b.spec.ts': ['@playwright/test'],
  };
  const read = (f: string) => imports[f];
  it('unrelated when neither the spec nor its imports changed', () => {
    expect(redsAreUnrelated(['docs/x.md', 'tools/ci/y.ts'], ['tests/e2e/a.spec.ts', 'tests/e2e/b.spec.ts'], read)).toBe(true);
  });
  it('related when the spec itself changed', () => {
    expect(redsAreUnrelated(['tests/e2e/b.spec.ts'], ['tests/e2e/b.spec.ts'], read)).toBe(false);
  });
  it('related when a red spec imports a changed file (extension and index resolution)', () => {
    expect(redsAreUnrelated(['src/ui/menu.ts'], ['tests/e2e/a.spec.ts'], read)).toBe(false);
    expect(redsAreUnrelated(['tests/e2e/fixtures/game/index.ts'], ['tests/e2e/a.spec.ts'], read)).toBe(false);
  });
  it('unknown is related: unreadable spec, no reds, or a global config change', () => {
    expect(redsAreUnrelated(['docs/x.md'], ['tests/e2e/missing.spec.ts'], read)).toBe(false);
    expect(redsAreUnrelated(['docs/x.md'], [], read)).toBe(false);
    expect(redsAreUnrelated(['pnpm-lock.yaml'], ['tests/e2e/b.spec.ts'], read)).toBe(false);
  });
  it('a change to what the browser loads is related although no spec imports it; unit tests and docs are not', () => {
    for (const f of ['src/ui/screens/help.ts', 'src/ui/styles/guide.css', 'src/core/flags.ts', 'public/assets/a.png', 'index.html']) {
      expect(redsAreUnrelated([f], ['tests/e2e/b.spec.ts'], read), f).toBe(false);
    }
    expect(redsAreUnrelated(['src/ui/screens/help.test.ts', 'src/game/a.dom.test.ts', 'docs/index.html'], ['tests/e2e/b.spec.ts'], read)).toBe(true);
  });
  it('one related red among unrelated ones makes the set related', () => {
    expect(redsAreUnrelated(['src/ui/menu.ts'], ['tests/e2e/b.spec.ts', 'tests/e2e/a.spec.ts'], read)).toBe(false);
  });
});
