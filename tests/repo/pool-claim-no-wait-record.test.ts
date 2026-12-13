import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const idea = (): string => '---\nstatus: idea\n---\n# x\n\nBuild it.\n';

describe('pool:check --claim --no-wait under launch pacing', () => {
  const base = join(process.cwd(), '.scratch', 'pool-claim-no-wait-record-test');
  mkdirSync(base, { recursive: true });
  const repo = mkdtempSync(join(base, 'repo-'));
  afterAll(() => { rmSync(repo, { recursive: true, force: true }); });
  const g = (...a: string[]): void => { const r = spawnSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', timeout: 60_000 }); if (r.status !== 0) throw new Error(r.stderr); };
  const put = (rel: string, text: string): void => { mkdirSync(join(repo, rel, '..'), { recursive: true }); writeFileSync(join(repo, rel), text); };
  const tsx = join(process.cwd(), 'node_modules/.bin/tsx');
  const script = join(process.cwd(), 'tools/ci/pool-check.ts');
  const run = (args: string[]) => spawnSync(tsx, [script, ...args], { cwd: repo, encoding: 'utf8', timeout: 120_000, env: { ...process.env, TTE_POOL_BATTERY: '90' } });
  const claims = (): string[] => { const d = join(repo, '.git/tte-locks/claims'); return existsSync(d) ? readdirSync(d) : []; };

  it('pacing clear: records and exits 0; pacing refuses: exits 19 yet the claim file exists; hard refusals record nothing', () => {
    g('init', '-q', '-b', 'main');
    put('.claude/agent-pool.on', '');
    for (const s of ['first', 'second', 'sim-a', 'sim-b']) put(`ideas/brainstorm/${s}.md`, idea());
    g('add', '-A'); g('commit', '-q', '-m', 'base');

    expect(run(['first', '--sim', 'no', '--claim', '--no-wait']).status).toBe(0);
    const firstAt = Date.now();
    expect(claims().some((c) => c.includes('first'))).toBe(true);
    const paced = run(['second', '--sim', 'no', '--claim', '--no-wait']);
    // Under low load the pacing gap is 30 s; a slow runner (PC unit job) can outlast it, so only assert inside the gap.
    if (Date.now() - firstAt < 20_000) expect(paced.status).toBe(19);
    expect(claims().some((c) => c.includes('second'))).toBe(true);
    // Hard refusals (sim slot held) are not overridden by the late record.
    expect(run(['sim-a', '--sim', 'yes', '--claim', '--no-wait', '--launched']).status).toBe(0);
    expect(run(['sim-b', '--sim', 'yes', '--claim', '--no-wait']).status).toBe(12);
    expect(claims().some((c) => c.includes('sim-b'))).toBe(false);
  });
});
