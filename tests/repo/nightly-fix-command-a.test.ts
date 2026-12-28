import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readStatus } from '../../tools/ci/nightly-e2e';
import { fix, main, type FixDeps } from '../../tools/ci/nightly-fix';
import { MERGE_WT } from '../../tools/ci/nightly-fix-state';
import { shouldRun, morningReport, type FixStatus } from '../../tools/ci/nightly-fix-logic';
import { calls, classifies, claudeCalls, deps, dir, envs, fullRunCalls, go, kept, out, pushes, resetCalls, status, writeRed, inMergeWt, useHarness, SHA, MOVED, MERGED, WIDE, NOON } from './nightly-fix-harness';

describe('nightly-fix command (fake runner)', () => {
  useHarness();

  it('does nothing without a red status with unrecorded failures', () => {
    expect(fix(deps(), false)).toBe(0);
    expect(out).toContain('nothing to do');
    expect(calls).toEqual([]);
    expect(shouldRun(undefined)).toBe(false);
  });
  it('dry run prints prompt and commands, launches nothing', () => {
    writeRed();
    expect(main(['--dry-run'], deps())).toBe(0);
    expect(out).toContain('dry run');
    expect(out).toContain('tests/e2e/menu.spec.ts');
    expect(out).toContain('--pc');
    expect(out).toContain('(no force)');
    expect(out).toContain('FULL e2e');
    expect(out).toContain('--restricted');
    expect(calls.filter((c) => !c.startsWith('claude ') || !c.includes('reply ok'))).toEqual([]);
  });
  it('dry run prints auth: ok when the probe passes', () => {
    writeRed();
    expect(main(['--dry-run'], deps())).toBe(0);
    expect(out).toContain('auth: ok');
    expect(calls.filter((c) => c.includes('reply ok'))).toHaveLength(1);
  });
  it('dry run prints auth: FAILED when the probe fails, without leaking its output', () => {
    writeRed();
    expect(main(['--dry-run'], deps({ env: { ANTHROPIC_API_KEY: 'sk-secret-value-123' }, preflight: { code: 1, stdout: 'Not logged in sk-secret-value-123', stderr: '' } }))).toBe(0);
    expect(out).toContain('auth: FAILED (re-authenticate claude)');
    expect(out).not.toContain('sk-secret-value-123');
  });
  it('refuses with a Mac override in the environment', () => {
    writeRed();
    expect(fix(deps({ env: { TTE_ALLOW_MAC_E2E: '1' } }), true)).toBe(2);
  });
  it('a run on commits that are not on origin/main launches nothing and reports red-unfixed', () => {
    writeRed();
    const d = deps();
    const run = d.run;
    expect(fix({ ...d, run: (c, a, w, e, t) => (a[0] === 'merge-base' ? { code: 1, stdout: '', stderr: '' } : run(c, a, w, e, t)) }, false)).toBe(0);
    expect(claudeCalls()).toEqual([]);
    expect(pushes()).toEqual([]);
    expect(status().state).toBe('red-unfixed');
  });

  it('a verified fix lands: merge built on the tested sha, one plain push of M, F deleted, local main advanced', () => {
    expect(go({ env: { SSH_AUTH_SOCK: '/s', PATH: '/bin', GITHUB_TOKEN: 't' } })).toBe(0);
    expect(pushes()).toEqual([`git push origin ${MERGED}:main`]);
    expect(pushes().some((c) => /--force|\s-f(\s|$)|\+|--force-with-lease/.test(c))).toBe(false);
    expect(status()).toMatchObject({ state: 'fixed-pushed', pushed: true, integrated: true, mergeSha: MERGED, pushedSha: MERGED });
    expect(claudeCalls()).toHaveLength(1);
    expect(envs['claude']).not.toHaveProperty('SSH_AUTH_SOCK');
    expect(envs['claude']).toMatchObject({ GIT_CONFIG_KEY_0: 'remote.origin.pushurl', GIT_CONFIG_VALUE_0: 'disabled:' });
    const commit = calls.find((c) => c.startsWith('git commit') && !c.includes('temporary commit')) ?? '';
    expect(commit).toContain('Co-Authored-By: Claude Sonnet 5.5');
    expect(commit).toContain('nightly-fix: opens');
    expect(calls.some((c) => c.includes('worktree add --detach') && c.endsWith(` ${SHA}`))).toBe(true);
    expect(calls.some((c) => c.includes('merge --no-ff nightly-fix/2026-11-20'))).toBe(true);
    expect(calls.some((c) => c.includes('merge --ff-only'))).toBe(true);
    expect(calls.some((c) => c.startsWith('git branch -D nightly-fix/2026-11-20'))).toBe(true);
    expect(kept()).toBe(false);
    expect(calls.some((c) => c.includes('gate:push'))).toBe(false);
    expect(existsSync(join(dir, 'gate', 'nightly-fix.lock'))).toBe(false);
  });
  it('the re-run, gate:commit and full run use no credentials and disabled pushes', () => {
    go({ env: { SSH_AUTH_SOCK: '/s', GITHUB_TOKEN: 't' } });
    for (const k of ['rerun', 'gate']) {
      expect(envs[k]).not.toHaveProperty('SSH_AUTH_SOCK');
      expect(envs[k]).not.toHaveProperty('GITHUB_TOKEN');
      expect(envs[k]).toMatchObject({ GIT_CONFIG_VALUE_0: 'disabled:' });
    }
  });
  it('an ignored file written outside the allowlist (settings.local.json): no commit, no re-run, needs-human', () => {
    go({ written: './.claude/settings.local.json\n' });
    expect(calls.some((c) => c.startsWith('git commit') && !c.includes('temporary commit') || (c.includes('e2e-route.ts') && !classifies.includes(c)))).toBe(false);
    expect(pushes()).toEqual([]);
    expect(status().state).toBe('needs-human');
  });
  it('reset cleans ignored files but keeps node_modules; the fix worktree is kept (detached) and its branch removed afterwards', () => {
    go({ written: './.npmrc\n' });
    expect(calls).toContain('git clean -ffdx -e node_modules');
    expect(calls.some((c) => c.startsWith('git checkout -f --detach'))).toBe(true);
    expect(calls.some((c) => c.startsWith('git branch -D nightly-fix/2026-11-20'))).toBe(true);
  });
  it('gate:commit red: no push, needs-human with a gate tail, the fixes stay on the kept branch', () => {
    go({ gate: 1 });
    expect(pushes()).toEqual([]);
    expect(kept()).toBe(true);
    expect(status().state).toBe('needs-human');
    expect(status().blockers.join(' ')).toContain('gate:commit failed');
    expect(calls.some((c) => c.includes('gate:push'))).toBe(false);
  });
  it('a diff inside the re-run specs needs no collateral full run', () => {
    go();
    expect(fullRunCalls()).toEqual([]);
  });
  it('a collateral full run is triggered when the merged diff leaves the re-run specs, green runs push M', () => {
    go({ mergedNames: WIDE });
    expect(fullRunCalls()).toHaveLength(1);
    const full = calls.filter((c) => c.includes('e2e-route.ts'));
    expect(full.some((c) => c.includes('--full') && c.includes('--pc-detach'))).toBe(true);
    expect(full.some((c) => c.includes('--pc-attach raw-9'))).toBe(true);
    expect(full.every((c) => !/--local|--mac/.test(c))).toBe(true);
    expect(calls.findIndex((c) => c.includes('gate:commit'))).toBeLessThan(calls.findIndex((c) => c.includes('--pc-attach raw-9')));
    expect(pushes()).toEqual([`git push origin ${MERGED}:main`]);
    expect(kept()).toBe(false);
  });
  it('the full run goes through the queue without credentials, never forcing the Mac', () => {
    go({ mergedNames: WIDE, env: { SSH_AUTH_SOCK: '/s', GITHUB_TOKEN: 't' } });
    for (const k of ['detach', 'attach']) {
      expect(envs[k]).toMatchObject({ TTE_E2E_VIA_QUEUE: '1' });
      for (const bad of ['SSH_AUTH_SOCK', 'GITHUB_TOKEN', 'TTE_ALLOW_MAC_E2E', 'TTE_E2E_LOCAL', 'CI']) expect(envs[k]).not.toHaveProperty(bad);
      expect(envs[k]?.['TTE_E2E_VIA_QUEUE']).toBe('1');
    }
    expect(calls.filter((c) => c.includes('e2e-route.ts')).some((c) => c.includes('TTE_ALLOW_MAC_E2E'))).toBe(false);
  });
  it('collateral: a new red in the full run means no push, needs-human, and the fixes stay on a kept local branch', () => {
    go({ mergedNames: WIDE, fullReds: [['collateral victim']] });
    expect(pushes()).toEqual([]);
    expect(status().state).toBe('needs-human');
    expect(status().results.some((r) => r.outcome === 'needs-human' && r.reason.includes('collateral'))).toBe(true);
    expect(status().blockers.join(' ')).toContain('new reds');
    expect(kept()).toBe(true);
    expect(fullRunCalls()).toHaveLength(1);
  });
  it('flaky specs in the full run do not block the push', () => {
    go({ mergedNames: WIDE, fullFlaky: ['wobbly'] });
    expect(pushes()).toEqual([`git push origin ${MERGED}:main`]);
    expect(claudeCalls()).toHaveLength(1);
  });
  it('the full run did not finish (attach exit 95): nothing pushed, the full job is cancelled, fixes kept', () => {
    go({ mergedNames: WIDE, fullAttach: 95 });
    expect(pushes()).toEqual([]);
    expect(calls.some((c) => c.includes('--pc-cancel raw-9'))).toBe(true);
    expect(status().blockers.join(' ')).toContain('did not finish');
    expect(kept()).toBe(true);
  });
  it('no job id from the full submit: nothing pushed', () => {
    go({ mergedNames: WIDE, fullSubmit: 95 });
    expect(pushes()).toEqual([]);
    expect(status().blockers.join(' ')).toContain('did not finish');
  });
  it.each([
    ['fewer specs than the pre-fix nightly', { preSpecs: 3, env: { TTE_NIGHTLY_FIX_FULL: '1' } }, 'specs ran'], // whole-suite count; the important-set count is in nightly-fix-full-run-incomplete.test.ts
    ['an interrupted run', { fullStats: { interrupted: 1 } }, 'interrupted'],
    ['a surge of skipped tests', { fullStats: { skipped: 40 } }, 'skipped'],
  ])('an incomplete full run (%s) is not verified: no push, needs-human, branch kept', (_n, sc, why) => {
    go({ ...sc, mergedNames: WIDE });
    expect(pushes()).toEqual([]);
    expect(status().state).toBe('needs-human');
    expect(status().blockers.join(' ')).toContain(why);
    expect(kept()).toBe(true);
  });
  it('verify red three times: no round cap, a fourth round (new diff each time) turns green and pushes M', () => {
    go({ verifyRed: [1, 2, 3], varyDiff: true });
    expect(claudeCalls()).toHaveLength(4);
    expect(pushes()).toEqual([`git push origin ${MERGED}:main`]);
  });
  it('a round that turns green after a red verify still lands (round 2 pushes M)', () => {
    go({ verifyRed: [1] });
    expect(claudeCalls()).toHaveLength(2);
    expect(pushes()).toEqual([`git push origin ${MERGED}:main`]);
  });
  it('integration refused (dirty main checkout): no push, the merge is kept on its own branch, F is not deleted blindly', () => {
    go({ dirtyMain: true });
    expect(pushes()).toEqual([]);
    expect(calls.some((c) => c.includes('merge --ff-only') || c.includes('merge --no-ff') && c.includes('--no-edit'))).toBe(false);
    expect(status().integrated).toBe(false);
    expect(status().blockers.join(' ')).toContain('integration refused');
    expect(status()).toMatchObject({ pushed: false, mergeSha: MERGED, mergedBranch: expect.stringContaining('nightly-fix-merged/') as string });
    expect(calls.some((c) => c.startsWith(`git branch nightly-fix-merged/`) && c.endsWith(` ${MERGED}`))).toBe(true);
  });
  it('a visual change is never integrated into local main: main is unmoved, no push, M kept on its own branch', () => {
    go({ mergedNames: 'tests/e2e/menu.spec.ts-snapshots/a.png\0' });
    expect(pushes()).toEqual([]);
    expect(calls.some((c) => c.includes('merge --ff-only') || (c.includes('merge --no-ff') && c.includes('--no-edit')))).toBe(false);
    expect(status()).toMatchObject({ integrated: false, pushed: false, mergeSha: MERGED, mergedBranch: expect.stringContaining('nightly-fix-merged/') as string });
    expect(status().blockers.join(' ')).toContain('visual change');
    expect(calls.some((c) => c.startsWith('git branch nightly-fix-merged/') && c.endsWith(` ${MERGED}`))).toBe(true);
  });
  it('a push that finds M already on origin is recorded as landed', () => {
    const d = deps();
    writeRed();
    const run: FixDeps['run'] = (cmd, args, cwd, env) => {
      if (cmd === 'git' && args[0] === 'merge-base' && args[2] === MERGED && (args[3] === 'refs/remotes/origin/main' || args[3] === 'origin/main')) return { code: 0, stdout: '', stderr: '' };
      return d.run(cmd, args, cwd, env);
    };
    expect(fix({ ...d, run }, false)).toBe(0);
    expect(pushes()).toEqual([]);
    expect(status().pushedSha).toBe(MERGED);
    const st = JSON.parse(readFileSync(join(dir, 'gate', 'nightly-fix-status.json'), 'utf8')) as FixStatus;
    expect(morningReport({ status: readStatus(join(dir, 'gate')), fix: st, push: undefined, nowMs: NOON().getTime() })[0]).toBe(`PUSHED ${MERGED.slice(0, 7)} to origin/main`);
  });
  it('the merge worktree must still be at M and clean before M is integrated', () => {
    const d = deps();
    writeRed();
    const run: FixDeps['run'] = (cmd, args, cwd, env) => {
      if (cmd === 'git' && args[0] === 'status' && inMergeWt(cwd)) return { code: 0, stdout: '?? junk.txt\n', stderr: '' };
      return d.run(cmd, args, cwd, env);
    };
    expect(fix({ ...d, run }, false)).toBe(0);
    expect(pushes()).toEqual([]);
    expect(calls.some((c) => c.includes('merge --ff-only'))).toBe(false);
    expect(status().blockers.join(' ')).toContain('merge worktree changed');
  });
  it('pnpm install in both worktrees carries a timeout', () => {
    writeRed();
    const d = deps();
    const timeouts: (number | undefined)[] = [];
    const run: FixDeps['run'] = (cmd, args, cwd, env, t) => {
      if (cmd === 'corepack' && args[1] === 'install') timeouts.push(t);
      return d.run(cmd, args, cwd, env, t);
    };
    fix({ ...d, run }, false);
    expect(timeouts.length).toBeGreaterThanOrEqual(2);
    expect(timeouts.every((t) => typeof t === 'number' && t > 0)).toBe(true);
  });
  it('F is never deleted when the kept branch could not be created or sits at another sha', () => {
    for (const mode of ['missing', 'other']) {
      resetCalls();
      writeRed();
      const d = deps({ gate: 1 });
      const run: FixDeps['run'] = (cmd, args, cwd, env, t) => {
        if (cmd === 'git' && args[0] === 'branch' && args[1]?.startsWith('nightly-fix-kept/')) {
          calls.push(`git ${args.join(' ')}`);
          return mode === 'missing' ? { code: 128, stdout: '', stderr: 'no' } : { code: 0, stdout: '', stderr: '' };
        }
        if (cmd === 'git' && args[0] === 'rev-parse' && args.some((a) => a.startsWith('refs/heads/nightly-fix-kept/'))) return mode === 'missing' ? { code: 1, stdout: '', stderr: '' } : { code: 0, stdout: `${MOVED}\n`, stderr: '' };
        return d.run(cmd, args, cwd, env, t);
      };
      rmSync(join(dir, 'gate', 'nightly-fix-status.json'), { force: true });
      fix({ ...d, run }, false);
      expect(kept(), mode).toBe(true);
      expect(calls.some((c) => c.startsWith('git branch -D nightly-fix/2026-11-20')), mode).toBe(false);
    }
  });
  it('an exception with an unreadable rev-list count keeps the branch (never deleted blind)', () => {
    writeRed();
    const d = deps();
    let thrown = false;
    const run: FixDeps['run'] = (cmd, args, cwd, env, t) => {
      if (cmd === 'corepack' && args.join(' ').includes('gate:commit')) {
        thrown = true;
        throw new Error('boom');
      }
      if (thrown && cmd === 'git' && args[0] === 'rev-list') return { code: 128, stdout: '', stderr: 'bad' };
      return d.run(cmd, args, cwd, env, t);
    };
    expect(fix({ ...d, run }, false)).toBe(1);
    expect(kept()).toBe(true);
  });
  it('an existing kept branch is never overwritten', () => {
    go({ gate: 1, keptExists: true });
    expect(calls).toContain('git branch nightly-fix-kept/2026-11-20-2 nightly-fix/2026-11-20');
    expect(calls.some((c) => c === 'git branch nightly-fix-kept/2026-11-20 nightly-fix/2026-11-20')).toBe(false);
  });
  it('the merge worktree is removed on a non-push return, and no per-round merge branch is created', () => {
    go({ gate: 1 });
    expect(calls.some((c) => c.startsWith('git worktree remove --force') && c.endsWith(MERGE_WT))).toBe(true);
    expect(calls.some((c) => c.includes('-merge') && c.startsWith('git branch'))).toBe(false);
  });
  it('the merge worktree is removed when a step throws, and a branch ahead of origin is kept', () => {
    writeRed();
    const d = deps();
    const run: FixDeps['run'] = (cmd, args, cwd, env) => {
      if (cmd === 'corepack' && args.join(' ').includes('gate:commit')) throw new Error('boom');
      return d.run(cmd, args, cwd, env);
    };
    expect(fix({ ...d, run }, false)).toBe(1);
    expect(calls.some((c) => c.startsWith('git worktree remove --force') && c.endsWith(MERGE_WT))).toBe(true);
    expect(kept()).toBe(true);
  });
});
