import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { baseContaminationRefusal } from '../../tools/ci/base-contamination';
import { runCheckPc, type CheckDeps } from '../../tools/ci/check-pc';
import { CHECK_PC_BASE_CONTAMINATED, GATE_CODES, MQ_ADD_CODES, MQ_ADD_GUARD_CODES, RC_TABLE } from '../../tools/ci/mq-rc';

function setup(): { repo: string; env: NodeJS.ProcessEnv } {
  mkdirSync('.scratch', { recursive: true });
  const repo = mkdtempSync(join(resolve('.scratch'), 'base-contam-'));
  const git = (...a: string[]): string => execFileSync('git', a, { cwd: repo, encoding: 'utf8', stdio: 'pipe', timeout: 60_000 }).trim();
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  git('config', 'commit.gpgsign', 'false');
  git('commit', '-q', '--allow-empty', '-m', 'base');
  git('checkout', '-q', '-b', 'other');
  git('commit', '-q', '--allow-empty', '-m', 'Other work (other-1)');
  const tip = git('rev-parse', 'HEAD');
  git('checkout', '-q', '-b', 'leaky'); // cut while the rolled-back commit was reachable
  git('commit', '-q', '--allow-empty', '-m', 'Leaky work (leaky-1)');
  git('checkout', '-q', '-b', 'clean', 'main');
  git('commit', '-q', '--allow-empty', '-m', 'Clean work (clean-1)');
  const file = join(repo, 'reverted.txt');
  writeFileSync(file, `${tip}  # branch=other rc=21\n`); // what merge:queue records on a rc=21 rollback
  return { repo, env: { MQ_REVERTED_SHAS_FILE: file } };
}

describe('check:pc base-contamination precheck', () => {
  it('refuses a branch carrying a recorded rolled-back commit, with the recovery hint, and accepts a clean branch', () => {
    const { repo, env } = setup();
    const msg = baseContaminationRefusal(repo, 'leaky', env);
    expect(msg).toContain('base contaminated');
    expect(msg).toContain('git reset --hard main');
    expect(msg).toContain('cherry-pick');
    expect(baseContaminationRefusal(repo, 'clean', env)).toBeUndefined();
    expect(baseContaminationRefusal(repo, 'leaky', { ...env, MQ_ADD_ALLOW_REVERTED: '1' })).toBeUndefined();
  });

  it('runCheckPc exits with the distinct code before any PC submit', async () => {
    let submitted = false;
    const queue = { ready: () => Promise.resolve(true), submit: () => { submitted = true; return Promise.resolve('x'); }, poll: () => Promise.resolve(0), fetch: () => Promise.resolve(), cancel: () => Promise.resolve() };
    const d: CheckDeps = { queue, prepare: () => undefined, changed: () => ['src/a.ts'], preflight: () => ({ ok: true }), contamination: () => 'check:pc: REFUSED, base contaminated', dir: '.scratch', newId: () => 'u', out: () => undefined };
    expect(await runCheckPc(d)).toBe(CHECK_PC_BASE_CONTAMINATED);
    expect(submitted).toBe(false);
  });

  it('the code collides with no other table', () => {
    const others = [...RC_TABLE, ...MQ_ADD_CODES, ...MQ_ADD_GUARD_CODES, ...GATE_CODES].map((e) => e.code);
    expect(others).not.toContain(CHECK_PC_BASE_CONTAMINATED);
  });
});
