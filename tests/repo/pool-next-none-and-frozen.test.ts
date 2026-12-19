import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { blockedByReason, blockedByValue } from '../../tools/ci/pool-check-deps';
import { hasBlockedBy } from '../../tools/ci/pool-check-next';
import { FROZEN_PREFIXES, frozenPath } from '../../tools/ci/pool-frozen';

const fm = (v: string): string => `---\nstatus: idea\nblocked-by: ${v}\n---\n# x\n`;
const no = (): boolean => false;

describe('blocked-by values starting with none', () => {
  it.each(['none for phase 1', 'None (standing backlog, see list)', 'none', 'NONE.'])('%s does not block', (v) => {
    expect(blockedByValue(fm(v))).toBeUndefined();
    expect(hasBlockedBy(fm(v))).toBe(false);
    expect(blockedByReason(fm(v), no, no)).toBeUndefined();
  });
  it('a value merely beginning with the letters none still blocks', () => {
    expect(blockedByValue(fm('nonexistent-backend'))).toBe('nonexistent-backend');
    expect(hasBlockedBy(fm('owner approval'))).toBe(true);
  });
});

describe('frozenPath', () => {
  it('names the frozen path, whole token', () => {
    expect(frozenPath('Edit `tools/ci/nightly-push.ts`, then')).toBe('tools/ci/nightly-push.ts');
    expect(frozenPath('files: tools/ci/merge-queue-lock.ts')).toBe('tools/ci/merge-queue-lock.ts');
    expect(frozenPath('tools/ci/pool-check.ts only')).toBeUndefined();
    expect(frozenPath('`recordEarlyExit` (nightly-push.ts, frozen)')).toBe('nightly-push.ts');
    expect(frozenPath('# nightly-push: name a run')).toBeUndefined();
  });
  it('TTE_FROZEN_OFF=1 or an empty list lifts the freeze', () => {
    expect(frozenPath('tools/ci/nightly-push.ts', { TTE_FROZEN_OFF: '1' })).toBeUndefined();
    expect(frozenPath('tools/ci/nightly-push.ts', {}, [])).toBeUndefined();
    expect(FROZEN_PREFIXES).toEqual(['tools/ci/merge-queue', 'tools/ci/nightly-push']);
  });
});

describe('pool:check --next (CLI in a temp repo)', () => {
  const base = join(process.cwd(), '.scratch', 'pool-next-none-frozen-test');
  mkdirSync(base, { recursive: true });
  const repo = mkdtempSync(join(base, 'repo-'));
  afterAll(() => { rmSync(repo, { recursive: true, force: true }); rmSync(base, { recursive: true, force: true }); });
  const g = (...a: string[]): void => { const r = spawnSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', timeout: 60_000 }); if (r.status !== 0) throw new Error(r.stderr); };
  const put = (rel: string, text: string): void => { mkdirSync(join(repo, rel, '..'), { recursive: true }); writeFileSync(join(repo, rel), text); };
  const run = (env: Record<string, string> = {}) => spawnSync(join(process.cwd(), 'node_modules/.bin/tsx'), [join(process.cwd(), 'tools/ci/pool-check.ts'), '--next'], { cwd: repo, encoding: 'utf8', env: { ...process.env, TTE_POOL_BATTERY: '90', ...env }, timeout: 120_000 });

  it('none-for-phase-1 is a candidate; a body naming nightly-push.ts is blocked frozen', () => {
    g('init', '-q', '-b', 'main');
    put('.claude/agent-pool.on', '');
    put('ideas/brainstorm/weather-thing.md', fm('none for phase 1'));
    put('ideas/brainstorm/push-thing.md', '---\nstatus: idea\n---\n# push\n\nEdit tools/ci/nightly-push.ts to fix it.\n');
    g('add', '-A'); g('commit', '-q', '-m', 'base');
    const out = run().stdout;
    expect(out).toContain('candidate weather-thing');
    expect(out).not.toContain('candidate push-thing');
    expect(out).toContain('blocked push-thing: frozen (tools/ci/nightly-push.ts)');
    expect(run({ TTE_FROZEN_OFF: '1' }).stdout).toContain('candidate push-thing');
  });
});
