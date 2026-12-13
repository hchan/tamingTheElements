import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { blockedByReason, bodyBlocked } from '../../tools/ci/pool-check-deps';

const none = (): boolean => false;
const body = (line: string): string => `---\nstatus: idea\n---\n# x\n\n${line}\n`;

describe('pool:check body blockers (pure)', () => {
  it('Blocked until / Blocked by / blocked-by: body lines block', () => {
    expect(bodyBlocked(body('Blocked until the hud feed lands.'))).toBe('Blocked until the hud feed lands.');
    expect(blockedByReason(body('- **Blocked by** the pkill idea'), none, none)).toContain('Blocked by');
    expect(blockedByReason(body('blocked-by: other-idea'), none, none)).toContain('blocked-by: other-idea');
  });
  it('prose that merely mentions blocking does not block', () => {
    expect(blockedByReason(body('This idea is not blocked by anything.'), none, none)).toBeUndefined();
  });
});

describe('pool:check --next (CLI in a temp repo)', () => {
  const base = join(process.cwd(), '.scratch', 'pool-next-body-blocker-test');
  mkdirSync(base, { recursive: true });
  const repo = mkdtempSync(join(base, 'repo-'));
  afterAll(() => { rmSync(repo, { recursive: true, force: true }); rmSync(base, { recursive: true, force: true }); });
  const g = (...a: string[]): void => { const r = spawnSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', timeout: 60_000 }); if (r.status !== 0) throw new Error(r.stderr); };
  const put = (rel: string, text: string): void => { mkdirSync(join(repo, rel, '..'), { recursive: true }); writeFileSync(join(repo, rel), text); };
  const run = (args: string[]) => spawnSync(join(process.cwd(), 'node_modules/.bin/tsx'), [join(process.cwd(), 'tools/ci/pool-check.ts'), ...args], { cwd: repo, encoding: 'utf8', env: { ...process.env, TTE_POOL_BATTERY: '90' }, timeout: 120_000 });

  it('lists neither a body-blocked idea nor one done on an unmerged branch', () => {
    g('init', '-q', '-b', 'main');
    put('.claude/agent-pool.on', '');
    put('ideas/brainstorm/free-one.md', '---\nstatus: idea\n---\n# free one\n');
    put('ideas/brainstorm/body-blocked.md', body('Blocked until free-one ships.'));
    put('ideas/brainstorm/done-elsewhere.md', '---\nstatus: idea\n---\n# done elsewhere\n');
    g('add', '-A'); g('commit', '-q', '-m', 'base');
    g('checkout', '-q', '-b', 'feat');
    mkdirSync(join(repo, 'ideas/done'), { recursive: true });
    g('mv', 'ideas/brainstorm/done-elsewhere.md', 'ideas/done/done-elsewhere.md');
    g('commit', '-q', '-m', 'finish on branch');
    g('checkout', '-q', 'main');
    g('checkout', '-q', '-b', 'other');

    const out = run(['--next']).stdout;
    expect(out).toContain('candidate free-one');
    expect(out).not.toContain('candidate body-blocked');
    expect(out).not.toContain('candidate done-elsewhere');
    expect(out).toContain('blocked-by body-blocked: Blocked until free-one ships.');
  });
});
