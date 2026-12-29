import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { runRecentTests } from '../../tools/ci/merge-queue-recent';
import { repoTestsGuard } from '../../tools/ci/merge-queue-repo-guard';

const OVERRIDES = { MQ_ADD_SKIP_CHECKS: '1', MQ_ADD_ALLOW_STRAY: '1', MQ_ADD_ALLOW_REVERTED: '1', MQ_ADD_SKIP_GUARDS: '1' };
const tsx = ['--import', resolve('node_modules/tsx/dist/loader.mjs')];

function tempRepo(prefix: string): { repo: string; git: (...a: string[]) => string; put: (f: string, text: string) => void } {
  mkdirSync('.scratch', { recursive: true });
  const repo = mkdtempSync(join(resolve('.scratch'), prefix));
  const git = (...a: string[]): string => execFileSync('git', a, { cwd: repo, encoding: 'utf8', stdio: 'pipe', timeout: 60_000 });
  const put = (f: string, text: string): void => {
    mkdirSync(join(repo, f, '..'), { recursive: true });
    writeFileSync(join(repo, f), text);
  };
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  git('config', 'commit.gpgsign', 'false');
  git('commit', '-q', '--allow-empty', '-m', 'base');
  return { repo, git, put };
}

/** A `corepack` that runs nothing and logs one line per call: its arguments, a `|`, then the MQ_ADD_ names it was given. */
function fakeCorepack(dir: string): { path: string; calls: () => string[] } {
  const log = join(dir, 'corepack.log');
  mkdirSync(join(dir, 'bin'));
  writeFileSync(join(dir, 'bin', 'corepack'), `#!/bin/sh\necho "$* | $(env | grep -o '^MQ_ADD_[A-Z_]*' | tr '\\n' ' ')" >> "${log}"\n`);
  chmodSync(join(dir, 'bin', 'corepack'), 0o755);
  return {
    path: `${join(dir, 'bin')}${delimiter}${process.env['PATH'] ?? ''}`,
    calls: () => (existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean) : []),
  };
}

/** No call was given an override: each logged line ends right after the `|`. */
const expectClean = (calls: string[]): void => { expect(calls.filter((c) => !c.endsWith('| '))).toEqual([]); };

describe('tests started by the queue tools inherit no MQ_ADD_ override', () => {
  it('the touched-guards precheck (a real vitest run)', () => {
    const { repo, git, put } = tempRepo('mq-env-guards-');
    const seen = join(repo, 'seen.json');
    git('checkout', '-q', '-b', 'feat');
    put('vitest.config.mjs', "export default { test: { projects: [{ test: { name: 'repo', include: ['tests/repo/**/*.test.ts'] } }] } };\n");
    put('tests/repo/touched-specs.test.ts', `import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
it('records', () => { writeFileSync(${JSON.stringify(seen)}, JSON.stringify(Object.keys(process.env).filter((k) => k.startsWith('MQ_ADD_')))); });
`);
    git('add', '-A');
    git('commit', '-q', '-m', 'Add it (wp-1)');
    const env: NodeJS.ProcessEnv = { ...process.env, MQ_ADD_SKIP_CHECKS: '1' };
    const r = spawnSync(process.execPath, [...tsx, resolve('tools/ci/mq-add-guards-precheck.ts'), 'feat'], { cwd: repo, env, encoding: 'utf8', timeout: 120_000 });
    expect(r.status, r.stderr).toBe(0);
    expect(JSON.parse(readFileSync(seen, 'utf8'))).toEqual([]);
  });

  it('the own checks of mq-add (eslint, touched tests, idea checks)', () => {
    const { repo, git, put } = tempRepo('mq-env-checks-');
    const fake = fakeCorepack(mkdtempSync(join(resolve('.scratch'), 'mq-env-bin-')));
    git('checkout', '-q', '-b', 'feat');
    put('tests/repo/a-idea.test.ts', 'export {};\n');
    put('ideas/done/wp-1.md', '# i\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'Add it (wp-1)');
    const env: NodeJS.ProcessEnv = { ...process.env, ...OVERRIDES, MQ_ADD_SKIP_CHECKS: '', PATH: fake.path };
    const r = spawnSync(process.execPath, [...tsx, resolve('tools/ci/mq-add-guard.ts'), 'checks', 'feat', repo, ''], { cwd: repo, env, encoding: 'utf8', timeout: 120_000 });
    expect(r.status, r.stderr).toBe(0);
    const calls = fake.calls();
    for (const what of ['exec eslint', 'exec vitest run tests/repo/a-idea.test.ts', 'idea:lint', 'tests/repo/ideas-queue.test.ts']) expect(calls.join('\n')).toContain(what);
    expectClean(calls);
  });

  it('the recent-merges run and the tests/repo guard of merge:queue', () => {
    const { repo, git, put } = tempRepo('mq-env-merge-');
    const fake = fakeCorepack(repo);
    git('checkout', '-q', '-b', 'feat');
    put('tests/repo/a.test.ts', 'export {};\n');
    git('add', 'tests');
    git('commit', '-q', '-m', 'Add it (wp-1)');
    git('checkout', '-q', 'main');
    git('merge', '-q', '--no-ff', '-m', 'Merge it', 'feat');
    runRecentTests(() => true, { ...process.env, ...OVERRIDES, PATH: fake.path }, repo);
    for (const [k, v] of Object.entries({ ...OVERRIDES, PATH: fake.path })) vi.stubEnv(k, v);
    try {
      repoTestsGuard(repo, join(repo, 'parent'), () => undefined, undefined, undefined, ['tests/repo/a.test.ts'], () => 'feat', { mergeSha: () => 'abc' });
    } finally {
      vi.unstubAllEnvs();
    }
    expect(fake.calls()).toHaveLength(2);
    expectClean(fake.calls());
  });

  // These launches sit inside each tool's real dependencies, which no test can call without touching this checkout.
  it.each(['mq-add.ts', 'merge-queue.ts', 'merge-queue-sheets-conflict.ts'])('%s gives its test launches the cleaned environment', (file) => {
    const launches = readFileSync(`tools/ci/${file}`, 'utf8').split('\n').filter((l) => l.includes("spawnSync('corepack'") && !/'eslint'|\['pnpm', \.\.\.args\]/.test(l));
    expect(launches.length).toBeGreaterThan(0);
    for (const l of launches) expect(l).toContain('queueTestEnv(');
  });
});
