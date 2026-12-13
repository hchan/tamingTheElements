import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { runningGateReason, runningGates, waitsOnGate } from '../../tools/ci/pool-check-running-gate';

const idea = (body: string): string => `---\nstatus: idea\n---\n# x\n\n${body}\n`;

describe('pool:check running-gate skip (pure)', () => {
  it('detects ideas whose only step is a gate', () => {
    expect(waitsOnGate(idea('The only remaining step is the PC gate run.'))).toBe('pc-gate');
    expect(waitsOnGate(idea('Only step: wait for the nightly.'))).toBe('nightly');
    expect(waitsOnGate('---\nwaits-on-gate: any\n---\n# x')).toBe('any');
    expect(waitsOnGate(idea('Implement the thing, then run the gate.'))).toBeUndefined();
  });
  it('skips only while that gate runs', () => {
    const t = idea('Only remaining step: the pc gate.');
    expect(runningGateReason(t, ['pc-gate'])).toContain('running pc-gate');
    expect(runningGateReason(t, ['nightly'])).toBeUndefined();
    expect(runningGateReason(t, [])).toBeUndefined();
    expect(runningGateReason(idea('Build it.'), ['pc-gate'])).toBeUndefined();
  });
});

describe('runningGates staleness', () => {
  it('counts pending only while fresh', () => {
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'rg-'));
    try {
      const now = Date.parse('2026-11-30T12:00:00Z');
      writeFileSync(join(dir, 'nightly-status.json'), JSON.stringify({ state: 'pending', startedAt: '2026-11-30T11:50:00Z' }));
      expect(runningGates(dir, now)).toEqual(['nightly']);
      writeFileSync(join(dir, 'nightly-status.json'), JSON.stringify({ state: 'pending', startedAt: '2026-11-30T08:00:00Z' }));
      expect(runningGates(dir, now)).toEqual([]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('pool:check running-gate skip (CLI, fake gate state)', () => {
  const base = join(process.cwd(), '.scratch', 'pool-check-running-gate-test');
  mkdirSync(base, { recursive: true });
  const repo = mkdtempSync(join(base, 'repo-'));
  afterAll(() => { rmSync(repo, { recursive: true, force: true }); rmSync(base, { recursive: true, force: true }); });
  const g = (...a: string[]): void => { const r = spawnSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', timeout: 60_000 }); if (r.status !== 0) throw new Error(r.stderr); };
  const put = (rel: string, text: string): void => { mkdirSync(join(repo, rel, '..'), { recursive: true }); writeFileSync(join(repo, rel), text); };
  const tsx = join(process.cwd(), 'node_modules/.bin/tsx');
  const script = join(process.cwd(), 'tools/ci/pool-check.ts');
  const run = (args: string[]) => spawnSync(tsx, [script, ...args], { cwd: repo, encoding: 'utf8', timeout: 120_000, env: { ...process.env, TTE_POOL_BATTERY: '90' } });
  const claims = (): string[] => { const d = join(repo, '.git/tte-locks/claims'); return existsSync(d) ? readdirSync(d) : []; };

  it('--next hides and --claim refuses (exit 22) while the PC gate is pending, allows once idle', () => {
    g('init', '-q', '-b', 'main');
    put('.claude/agent-pool.on', '');
    put('ideas/brainstorm/wait-gate.md', idea('Only remaining step: the PC gate.'));
    put('ideas/brainstorm/free-one.md', idea('Build it.'));
    g('add', '-A'); g('commit', '-q', '-m', 'base');
    put('.git/tte-gate/pc-gate-status.json', JSON.stringify({ state: 'pending', pendingSince: Date.now() }));

    const next = run(['--next']);
    expect(next.stdout).toContain('candidate free-one');
    expect(next.stdout).not.toContain('candidate wait-gate');
    expect(next.stdout).toContain('wait-gate: skipped, only remaining step is the running pc-gate');
    const c = run(['wait-gate', '--claim', '--no-wait']);
    expect(c.status).toBe(22);
    expect(c.stdout).toContain('running pc-gate');
    expect(claims()).toEqual([]);

    put('.git/tte-gate/pc-gate-status.json', JSON.stringify({ state: 'pending', pendingSince: Date.now() - 2 * 3600_000 }));
    expect(run(['--next']).stdout).toContain('candidate wait-gate');
    put('.git/tte-gate/pc-gate-status.json', JSON.stringify({ state: 'pass' }));
    expect(run(['--next']).stdout).toContain('candidate wait-gate');
    expect(run(['wait-gate', '--claim', '--no-wait']).status).toBe(0);
  });
});
