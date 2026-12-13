import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { stripAmbientGitEnv } from '../setup/git-env';

/**
 * Owner rule: only the nightly push slots (23:00, 02:00, 05:00) push. A test that spawns a REAL `git push` (not a fake-runner string assertion) must run it against a
 * temp bare repo it creates itself, never the project's origin (nightly precheck e580ded: a fixture push failed). The setup file also
 * rewrites pushes to the real origin URL to a dead path (tests/setup/git-env.ts); this audit is the second line.
 */
const REAL_PUSH = [
  /['"]push['"]\s*,\s*['"]-q['"]/, // helper call: git(dir, 'push', '-q', 'origin', 'main')
  /(?:execSync|spawnSync|exec)\(\s*[`'"]git push/, // shell string
];

/** Pure: the reasons a test source spawns a real `git push` without an explicit temp bare remote of its own. */
export function unsafePushReasons(text: string): string[] {
  if (!REAL_PUSH.some((r) => r.test(text))) return [];
  const reasons: string[] = [];
  if (!/['"]--bare['"]/.test(text)) reasons.push('spawns git push but never creates a temp bare repo (--bare)');
  if (/process\.cwd\(\)\s*,\s*['"]push['"]|cwd:\s*process\.cwd\(\)/.test(text)) reasons.push('pushes with cwd = the real repo');
  return reasons;
}

function specFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === 'fixtures' || n === 'node_modules' ? [] : specFiles(p);
    return p.endsWith('.ts') ? [p] : [];
  });
}

describe('tests never push to the real origin', () => {
  it('flags a real push with no temp bare remote, or with cwd = the repo', () => {
    expect(unsafePushReasons("git(work, 'push', '-q', 'origin', 'main');")).toHaveLength(1);
    expect(unsafePushReasons("git(root,'init','--bare',b); git(work, 'push', '-q', 'origin', 'main');")).toEqual([]);
    expect(unsafePushReasons("execSync('git push origin main', { timeout: 60_000 }); x('--bare')")).toEqual([]);
    expect(unsafePushReasons("execSync('git push origin main', { cwd: process.cwd(), timeout: 60_000 }); x('--bare')")).toHaveLength(1);
    expect(unsafePushReasons("expect(calls).toEqual(['git push origin x:main'])")).toEqual([]);
  });

  it('every spec under tests/ that spawns a real git push makes its own temp bare remote', () => {
    const bad = specFiles('tests').filter((f) => !f.endsWith('tests-never-push-real-origin.test.ts')).flatMap((f) => unsafePushReasons(readFileSync(f, 'utf8')).map((r) => `${f}: ${r}`));
    expect(bad).toEqual([]);
  });

  it('the repo-project setup blocks config that could re-point a remote and the user/system config files', () => {
    const env: NodeJS.ProcessEnv = { PATH: 'p' };
    stripAmbientGitEnv(env, 'git@example.com:o/r.git');
    expect(env['GIT_CONFIG_GLOBAL']).toBe('/dev/null');
    expect(env['GIT_CONFIG_NOSYSTEM']).toBe('1');
  });

  it('this run sees no real push path: the real origin url is dead for pushes', () => {
    expect(process.env['GIT_CONFIG_GLOBAL']).toBe('/dev/null');
  });
});
