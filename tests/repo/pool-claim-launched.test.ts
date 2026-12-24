import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { parseArgs } from '../../tools/ci/pool-check';
import { pacingLoad1 } from '../../tools/ci/pool-pacing';

const idea = (): string => '---\nstatus: idea\n---\n# x\n\nBuild it.\n';

describe('pool:check --claim --launched (claim kept despite launch pacing)', () => {
  it('parses --launched', () => {
    expect(parseArgs(['x', '--claim', '--launched'])?.launched).toBe(true);
    expect(parseArgs(['x', '--claim'])?.launched).toBe(false);
  });

  it('pacingLoad1 prefers TTE_POOL_LOAD1 over the live load', () => {
    expect(pacingLoad1({ TTE_POOL_LOAD1: '50' }, () => 1)).toBe(50);
    expect(pacingLoad1({ TTE_POOL_LOAD1: '0' }, () => 99)).toBe(0);
    expect(pacingLoad1({ TTE_POOL_LOAD1: 'x' }, () => 7)).toBe(7);
    expect(pacingLoad1({}, () => 3)).toBe(3);
  });

  const base = join(process.cwd(), '.scratch', 'pool-claim-launched-test');
  mkdirSync(base, { recursive: true });
  const repo = mkdtempSync(join(base, 'repo-'));
  afterAll(() => { rmSync(repo, { recursive: true, force: true }); });
  const g = (...a: string[]): void => { const r = spawnSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', timeout: 60_000 }); if (r.status !== 0) throw new Error(r.stderr); };
  const put = (rel: string, text: string): void => { mkdirSync(join(repo, rel, '..'), { recursive: true }); writeFileSync(join(repo, rel), text); };
  const tsx = join(process.cwd(), 'node_modules/.bin/tsx');
  const script = join(process.cwd(), 'tools/ci/pool-check.ts');
  const run = (args: string[]) => spawnSync(tsx, [script, ...args], { cwd: repo, encoding: 'utf8', timeout: 120_000, env: { ...process.env, TTE_POOL_BATTERY: '90', TTE_POOL_LOAD1: '50' } });
  const claims = (): string[] => { const d = join(repo, '.git/tte-locks/claims'); return existsSync(d) ? readdirSync(d) : []; };

  it('records the claim under pacing; shared-file (11) and sim-slot (12) refusals stay hard', () => {
    g('init', '-q', '-b', 'main');
    put('.claude/agent-pool.on', '');
    for (const s of ['first', 'second', 'third', 'shared-a', 'shared-b', 'sim-a', 'sim-b']) put(`ideas/brainstorm/${s}.md`, idea());
    g('add', '-A'); g('commit', '-q', '-m', 'base');

    expect(run(['first', '--sim', 'no', '--claim', '--no-wait']).status).toBe(0);
    // A second slug now is inside the pacing gap: plain --no-wait exits 19 but still records the claim.
    const refused = run(['second', '--sim', 'no', '--claim', '--no-wait']);
    // Load is injected (TTE_POOL_LOAD1=50 -> strict 5 min gap), so a slow runner cannot outlast the gap.
    expect(refused.status).toBe(19);
    expect(claims().some((c) => c.includes('second'))).toBe(true);
    // Already launched: the same call with --launched records the claim.
    const kept = run(['third', '--sim', 'no', '--claim', '--no-wait', '--launched']);
    expect(kept.status).toBe(0);
    expect(kept.stderr).toContain('pacing ignored');
    expect(claims().some((c) => c.includes('third'))).toBe(true);

    // Hard refusals still hold under --launched.
    expect(run(['shared-a', '--shared', 'docs/REPO-MAP.md', '--sim', 'no', '--claim', '--no-wait', '--launched']).status).toBe(0);
    expect(run(['shared-b', '--shared', 'docs/REPO-MAP.md', '--sim', 'no', '--claim', '--no-wait', '--launched']).status).toBe(11);
    expect(run(['sim-a', '--sim', 'yes', '--claim', '--no-wait', '--launched']).status).toBe(0);
    expect(run(['sim-b', '--sim', 'yes', '--claim', '--no-wait', '--launched']).status).toBe(12);
  });
});
