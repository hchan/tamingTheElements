/** The 02:00 push gates an older tested sha: only that gate child gets TTE_GATE_ALLOW_STALE=1 (nightly-push-gate-stale-base). Real git, fake gate/gh. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NIGHTLY_WT_REL, pushCleanNight, type PushDeps } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';

const IDENT = ['-c', 'user.name=T', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false'];
const START = new Date(2026, 10, 30, 1, 0, 0);

describe('nightly push gate child env', () => {
  let root: string;
  let origin: string;
  let clone: string;
  let statusDir: string;
  const env = (): Record<string, string> => ({ PATH: process.env.PATH ?? '', HOME: root, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' });
  const git = (cwd: string, ...a: string[]): string => execFileSync('git', [...IDENT, ...a], { timeout: 60_000, cwd, env: env(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const commit = (file: string): string => {
    writeFileSync(join(clone, file), `${file}\n`);
    git(clone, 'add', file);
    git(clone, 'commit', '-q', '-m', file);
    return git(clone, 'rev-parse', 'HEAD');
  };
  const gateEnvs: (string | undefined)[] = [];
  const sloSeen: { dir: string | undefined; existed: boolean; entries: number }[] = [];
  const deps = (): PushDeps => ({
    env: env(), repo: clone, statusDir, now: () => START, out: () => undefined,
    run: (cmd, args, cwd, e) => {
      if (cmd === 'gh') return { code: 0, stdout: '', stderr: '' };
      if (cmd === 'corepack') {
        if (args.includes('gate:commit')) {
          gateEnvs.push(e['TTE_GATE_ALLOW_STALE']);
          const dir = e['TTE_SLO_DIR'];
          sloSeen.push({ dir, existed: !!dir && existsSync(dir), entries: dir && existsSync(dir) ? readdirSync(dir).length : -1 });
        }
        return { code: 0, stdout: '', stderr: '' };
      }
      try {
        return { code: 0, stdout: execFileSync(cmd, args, { timeout: 120_000, cwd, env: e, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }), stderr: '' };
      } catch (err) {
        const x = err as { status?: number; stdout?: string; stderr?: string };
        return { code: x.status ?? 1, stdout: x.stdout ?? '', stderr: x.stderr ?? '' };
      }
    },
  });
  const night = (sha: string) => finishStatus(pendingStatus(sha, 'raw-1', START.toISOString()), 0, { passed: 3, failed: [], flaky: [] }, [], START.toISOString(), 'PC');

  beforeEach(() => {
    sloSeen.length = 0;
    gateEnvs.length = 0;
    mkdirSync(resolve('.scratch'), { recursive: true });
    root = mkdtempSync(join(resolve('.scratch'), 'push-gate-red-'));
    origin = join(root, 'origin.git');
    clone = join(root, 'clone');
    statusDir = join(root, 'status');
    git(root, 'init', '-q', '--bare', '-b', 'main', origin);
    git(root, 'clone', '-q', origin, clone);
    git(clone, 'checkout', '-q', '-B', 'main');
    commit('base.txt');
    git(clone, 'push', '-q', 'origin', 'main');
    git(clone, 'worktree', 'add', '-q', '--detach', join(clone, NIGHTLY_WT_REL), 'HEAD');
  });
  afterEach(() => { rmSync(root, { recursive: true, force: true }); });

  it('passes TTE_GATE_ALLOW_STALE=1 to the nightly gate child only, and never from the parent env', () => {
    const t = commit('tested.txt');
    pushCleanNight(deps(), night(t), START.getTime());
    expect(gateEnvs).toEqual(['1']);
    expect(env()['TTE_GATE_ALLOW_STALE']).toBeUndefined();
  });

  it('gives the gate child a fresh, existing, empty TTE_SLO_DIR (not the live shared slo-status.json) and removes it afterwards', () => {
    const t = commit('tested2.txt');
    pushCleanNight(deps(), night(t), START.getTime());
    expect(sloSeen).toHaveLength(1);
    expect(sloSeen[0]).toMatchObject({ existed: true, entries: 0 });
    expect(existsSync(sloSeen[0]?.dir ?? '')).toBe(false);
    expect(env()['TTE_SLO_DIR']).toBeUndefined();
  });
});
