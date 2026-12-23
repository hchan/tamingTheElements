import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXIT_BY_KIND, EXIT_NOT_CLEAN_MAIN, EXIT_USAGE, parseArgs, realDeps, runCli } from '../../tools/ci/push-main';
import type { PusherDeps } from '../../tools/ci/pusher';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('b');
const ok = { code: 0, stdout: '', stderr: '' };
const scratch = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', 'push-main-'));
};
const deps = (branch: string, porcelain: string, calls: string[][]): PusherDeps => ({
  env: {}, repo: '.', leaseDir: scratch(), now: () => 1_000_000, sleep: () => Promise.resolve(), hardStopMs: 1_000_000, pidAlive: () => true,
  run: (_c, args) => {
    calls.push([...args]);
    if (args[0] === 'symbolic-ref') return { ...ok, stdout: `${branch}\n` };
    if (args[0] === 'status') return { ...ok, stdout: porcelain };
    if (args[0] === 'merge-base') return args[3] === 'origin/main' ? { ...ok, code: 1 } : ok;
    return ok;
  },
});

describe('push:main CLI', () => {
  it('requires exactly one full hex sha', () => {
    expect(parseArgs([]).error).toMatch(/^usage: push:main/);
    expect(parseArgs(['--force']).error).toBe('refusing "--force": not a commit-ish');
    expect(parseArgs([SHA, SHA]).error).toMatch(/^usage: push:main/);
    expect(parseArgs([SHA]).sha).toBe(SHA);
  });
  it('resolves an abbreviated sha to the full sha before pushing, and refuses an unknown one', async () => {
    const calls: string[][] = [];
    const d = deps('main', '', calls);
    const base = d.run;
    const run: PusherDeps['run'] = (c, a, w, e, t) =>
      a[0] === 'rev-parse' && a[2] === '--quiet' ? (a[3] === `${SHA.slice(0, 8)}^{commit}` ? { ...ok, stdout: `${SHA}\n` } : { ...ok, code: 1 }) : base(c, a, w, e, t);
    const r = await runCli([SHA.slice(0, 8)], { ...d, run });
    expect(r.code).toBe(0);
    expect(calls).toContainEqual(['push', 'origin', `${SHA}:main`]);
    const c2: string[][] = [];
    const d2 = deps('main', '', c2);
    const r2 = await runCli(['deadbeef'], { ...d2, run: (c, a, w, e, t) => (a[0] === 'rev-parse' ? { ...ok, code: 1 } : d2.run(c, a, w, e, t)) });
    expect(r2.code).toBe(EXIT_USAGE);
    expect(r2.line).toMatch(/unknown or ambiguous/);
    expect(c2.some((a) => a[0] === 'push')).toBe(false);
  });
  it('maps every outcome kind to an exit code; only pushed and already-on-origin are 0', () => {
    expect(EXIT_BY_KIND).toEqual({ pushed: 0, 'already-on-origin': 0, blocked: 4, 'lease-held': 5, 'push-failed': 6 });
  });
  it('refuses a non-main checkout and a dirty tree without touching origin', async () => {
    const c1: string[][] = [];
    expect((await runCli([SHA], deps('feature', '', c1))).code).toBe(EXIT_NOT_CLEAN_MAIN);
    const c2: string[][] = [];
    expect((await runCli([SHA], deps('main', ' M x.ts\n', c2))).code).toBe(EXIT_NOT_CLEAN_MAIN);
    expect([...c1, ...c2].some((a) => a[0] === 'push' || a[0] === 'fetch')).toBe(false);
    expect((await runCli(['nope'], deps('main', '', []))).code).toBe(EXIT_USAGE);
  });
  it('pushes the given sha as a plain fast-forward on a clean main', async () => {
    const calls: string[][] = [];
    const r = await runCli([SHA], deps('main', '', calls));
    expect(r.code).toBe(0);
    expect(r.line).toMatch(/^push:main pushed lease=\w+: .*manual push:main/);
    expect(calls).toContainEqual(['push', 'origin', `${SHA}:main`]);
    expect(calls.flat()).not.toContain('--force');
  });
  it('real deps carry the shadow evidence path under the git common dir', () => {
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8', timeout: 60_000 }).trim();
    const d = realDeps();
    expect(d.evidencePath).toBe(join(common, 'tte-gate', 'evidence.jsonl'));
    expect(d.bindEvidence).toBe(false);
  });
  it('TTE_BIND_EVIDENCE=1 turns bindEvidence on in real deps', () => {
    const prev = process.env.TTE_BIND_EVIDENCE;
    try {
      process.env.TTE_BIND_EVIDENCE = '1';
      expect(realDeps().bindEvidence).toBe(true);
      process.env.TTE_BIND_EVIDENCE = '0';
      expect(realDeps().bindEvidence).toBe(false);
    } finally {
      if (prev === undefined) delete process.env.TTE_BIND_EVIDENCE;
      else process.env.TTE_BIND_EVIDENCE = prev;
    }
  });
  it('a refusing ledger blocks the push only when the flag is set', async () => {
    const refusing = async (flag: string | undefined): Promise<{ code: number; pushed: boolean }> => {
      const prev = process.env.TTE_BIND_EVIDENCE;
      if (flag === undefined) delete process.env.TTE_BIND_EVIDENCE;
      else process.env.TTE_BIND_EVIDENCE = flag;
      try {
        const calls: string[][] = [];
        const d = deps('main', '', calls);
        const run = d.run;
        const r = await runCli([SHA], {
          ...d, bindEvidence: realDeps().bindEvidence, evidencePath: join(scratch(), 'evidence.jsonl'), out: () => undefined,
          run: (c, a, w, e) => (a[0] === 'rev-parse' ? { ...ok, stdout: 'tree1\n' } : run(c, a, w, e)),
        });
        return { code: r.code, pushed: calls.some((a) => a[0] === 'push') };
      } finally {
        if (prev === undefined) delete process.env.TTE_BIND_EVIDENCE;
        else process.env.TTE_BIND_EVIDENCE = prev;
      }
    };
    expect(await refusing(undefined)).toEqual({ code: 0, pushed: true });
    expect(await refusing('1')).toEqual({ code: EXIT_BY_KIND.blocked, pushed: false });
  });
  it('a ledger that would refuse still pushes (shadow only) and logs a shadow row', async () => {
    const calls: string[][] = [];
    const d = deps('main', '', calls);
    const dir = scratch();
    const out: string[] = [];
    const run = d.run;
    const r = await runCli([SHA], { ...d, evidencePath: join(dir, 'evidence.jsonl'), out: (s) => out.push(s), run: (c, a, w, e) => (a[0] === 'rev-parse' ? { ...ok, stdout: 'tree1\n' } : run(c, a, w, e)) });
    expect(r.code).toBe(0);
    expect(calls).toContainEqual(['push', 'origin', `${SHA}:main`]);
    expect(out.join('')).toContain('would refuse');
    expect(readFileSync(join(dir, 'evidence-shadow.jsonl'), 'utf8')).toContain('"verdict":"refuse"');
  });
  it('is wired: package.json script and skill step 3 use it', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['push:main']).toBe('tsx tools/ci/push-main.ts');
    const skill = readFileSync('.claude/skills/push-to-main-and-deploy-if-green/SKILL.md', 'utf8');
    expect(skill).toContain('pnpm push:main');
    expect(skill).not.toContain('`git push origin T:main`');
  });
});
