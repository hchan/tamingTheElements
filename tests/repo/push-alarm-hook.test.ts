import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const hooks = resolve(import.meta.dirname, '../../.claude/hooks');
const alarm = join(hooks, 'push-alarm.mjs');
const wrapper = join(hooks, 'prompt-push-alarm.sh');
const dirs: string[] = [];

const cleanEnv = (): NodeJS.ProcessEnv => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const T = (iso: string): number => Date.parse(iso);

function git(repo: string, ...a: string[]): void {
  const r = spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...a], { env: cleanEnv() });
  if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${String(r.stderr)}`);
}

interface Opts {
  /** origin/main move time (reflog) */
  moved?: string;
  /** false: origin/main equals main */
  ahead?: boolean;
  status?: Record<string, unknown> | string;
  statusFile?: string;
}

function fixture(o: Opts = {}): string {
  const repo = mkdtempSync(join(tmpdir(), 'tte-alarm-'));
  dirs.push(repo);
  git(repo, 'init', '-q', '-b', 'main');
  git(repo, 'commit', '-q', '--allow-empty', '-m', 'one');
  git(repo, 'commit', '-q', '--allow-empty', '-m', 'two');
  git(repo, 'update-ref', 'refs/remotes/origin/main', o.ahead === false ? 'HEAD' : 'HEAD~1');
  const moved = Math.floor(T(o.moved ?? '2026-11-27T02:05:00Z') / 1000);
  mkdirSync(join(repo, '.git/logs/refs/remotes'), { recursive: true });
  writeFileSync(join(repo, '.git/logs/refs/remotes/origin/main'), `0 0 t <t@t> ${String(moved)} +0000\tfetch: x\n`);
  if (o.status !== undefined) {
    mkdirSync(join(repo, '.git/tte-gate'), { recursive: true });
    writeFileSync(join(repo, '.git/tte-gate', o.statusFile ?? 'nightly-fix-status.json'), typeof o.status === 'string' ? o.status : JSON.stringify(o.status));
  }
  return repo;
}

function env(repo: string, now: string, extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  return { ...cleanEnv(), TZ: 'UTC', TTE_NOW_MS: String(T(now)), CLAUDE_PROJECT_DIR: repo, TTE_AGENT_POOL: '', ...extra };
}
const runAlarm = (repo: string, now: string) => spawnSync('node', [alarm], { env: env(repo, now), encoding: 'utf8' });
const failed = { pushed: false, finishedAt: '2026-11-28T02:13:00Z', blockers: ['claude failed'] };

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('push-alarm.mjs', () => {
  it('prints NOT PUSHED with the blocker after a failed night', () => {
    const r = runAlarm(fixture({ status: failed }), '2026-11-28T09:00:00Z');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('NOT PUSHED');
    expect(r.stdout).toContain('claude failed');
  });
  it('prints nothing when main equals origin/main', () => {
    expect(runAlarm(fixture({ status: failed, ahead: false }), '2026-11-28T09:00:00Z').stdout).toBe('');
  });
  it('prints nothing when a newer pushed:true status and a move after the slot exist', () => {
    const repo = fixture({ moved: '2026-11-28T02:20:00Z', status: { pushed: true, finishedAt: '2026-11-28T02:15:00Z' } });
    expect(runAlarm(repo, '2026-11-28T09:00:00Z').stdout).toBe('');
  });
  it('without status files: alarms 6 h after the slot, not before', () => {
    const repo = fixture();
    expect(runAlarm(repo, '2026-11-28T09:00:00Z').stdout).toContain('NOT PUSHED');
    expect(runAlarm(repo, '2026-11-28T07:00:00Z').stdout).toBe('');
  });
  it('says pushed since, not NOT PUSHED, after a hand push following the failure', () => {
    const repo = fixture({ moved: '2026-11-28T05:00:00Z', status: failed });
    const out = runAlarm(repo, '2026-11-28T09:00:00Z').stdout;
    expect(out).toContain('pushed since');
    expect(out).toContain('status stale');
    expect(out).not.toContain('NOT PUSHED');
  });
  it('says pushed since when the status sha is an ancestor of origin/main even if the move time is old, and names the nightly state', () => {
    const repo = fixture({ moved: '2026-11-28T01:00:00Z' });
    const sha = spawnSync('git', ['-C', repo, 'rev-parse', 'origin/main'], { env: cleanEnv(), encoding: 'utf8' }).stdout.trim();
    mkdirSync(join(repo, '.git/tte-gate'), { recursive: true });
    writeFileSync(join(repo, '.git/tte-gate/nightly-fix-status.json'), JSON.stringify({ ...failed, sha }));
    writeFileSync(join(repo, '.git/tte-gate/nightly-status.json'), JSON.stringify({ state: 'pass' }));
    const out = runAlarm(repo, '2026-11-28T09:00:00Z').stdout;
    expect(out).toContain(`pushed since (${sha.slice(0, 7)}`);
    expect(out).toContain('the nightly itself pass');
    expect(out).not.toContain('NOT PUSHED');
  });
  it('tells the coordinator to file a process idea when the same blocker repeats a night later, not on the first night', () => {
    const repo = fixture({ status: failed });
    const first = runAlarm(repo, '2026-11-28T09:00:00Z').stdout;
    expect(first).toContain('NOT PUSHED');
    expect(first).not.toContain('REPEAT');
    writeFileSync(join(repo, '.git/tte-gate/nightly-fix-status.json'), JSON.stringify({ ...failed, finishedAt: '2026-11-29T02:13:00Z' }));
    const second = runAlarm(repo, '2026-11-29T09:00:00Z').stdout;
    expect(second).toContain('REPEAT');
    expect(second).toContain('ideas/brainstorm/process-<cause>.md');
    expect(second).toContain('first free builder');
    writeFileSync(join(repo, '.git/tte-gate/nightly-fix-status.json'), JSON.stringify({ ...failed, finishedAt: '2026-11-30T02:13:00Z', blockers: ['other'] }));
    expect(runAlarm(repo, '2026-11-30T09:00:00Z').stdout).not.toContain('REPEAT');
  });
  it('fails open on a non-repo folder and on corrupt JSON', () => {
    const plain = mkdtempSync(join(tmpdir(), 'tte-alarm-plain-'));
    dirs.push(plain);
    const a = runAlarm(plain, '2026-11-28T09:00:00Z');
    expect([a.status, a.stdout]).toEqual([0, '']);
    const b = runAlarm(fixture({ status: '{not json', moved: '2026-11-28T05:00:00Z' }), '2026-11-28T09:00:00Z');
    expect([b.status, b.stdout]).toEqual([0, '']);
  });
});

describe('prompt-push-alarm.sh', () => {
  it('is silent without the opt-in, prints with TTE_AGENT_POOL=1, and always exits 0', () => {
    const repo = fixture({ status: failed });
    const run = (extra: Record<string, string>) => spawnSync('bash', [wrapper], { input: '{}', env: env(repo, '2026-11-28T09:00:00Z', extra), encoding: 'utf8' });
    const off = run({});
    expect([off.status, off.stdout]).toEqual([0, '']);
    const on = run({ TTE_AGENT_POOL: '1' });
    expect(on.status).toBe(0);
    expect(on.stdout).toContain('NOT PUSHED');
  });
});
