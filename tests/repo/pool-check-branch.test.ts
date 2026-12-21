import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseArgs } from '../../tools/ci/pool-check';
import { branchReader } from '../../tools/ci/pool-check-branch';

const scratch = resolve(__dirname, '../../.scratch');
let top: string;
const git = (...a: string[]): string => execFileSync('git', a, { cwd: top, encoding: 'utf8', timeout: 60_000 });
beforeEach(() => {
  mkdirSync(scratch, { recursive: true });
  top = mkdtempSync(join(scratch, 'branch-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@t');
  git('config', 'user.name', 't');
  writeFileSync(join(top, 'a.txt'), 'a');
  git('add', '.');
  git('commit', '-qm', 'init');
  git('checkout', '-qb', 'builder');
  mkdirSync(join(top, 'ideas/brainstorm'), { recursive: true });
  writeFileSync(join(top, 'ideas/brainstorm/only-on-branch.md'), '# Only on branch\n');
  git('add', '.');
  git('commit', '-qm', 'idea');
  git('checkout', '-q', 'main');
});
afterEach(() => { rmSync(top, { recursive: true, force: true }); });

describe('pool-check --branch', () => {
  it('parses --branch <name> and rejects a missing value', () => {
    expect(parseArgs(['s', '--claim', '--branch', 'builder'])?.branch).toBe('builder');
    expect(parseArgs(['s', '--branch'])).toBeUndefined();
    expect(parseArgs(['s', '--claim'])?.branch).toBeUndefined();
  });

  it('reads an idea that exists only on the named branch', () => {
    expect(branchReader('builder', top)('ideas/brainstorm/only-on-branch.md')).toBe('# Only on branch\n');
    expect(branchReader('builder', top)('ideas/brainstorm/missing.md')).toBeUndefined();
    expect(branchReader(undefined, top)('ideas/brainstorm/only-on-branch.md')).toBeUndefined();
  });

  it('claim from the main checkout: exit 13 without --branch, not 13 with it', () => {
    const script = resolve(__dirname, '../../tools/ci/pool-check.ts');
    mkdirSync(join(top, '.claude'), { recursive: true });
    writeFileSync(join(top, '.claude/agent-pool.on'), '');
    const run = (...extra: string[]) => {
      const r = spawnSync(process.execPath, ['--import', 'tsx', script, 'only-on-branch', '--claim', '--no-wait', '--sim', 'no', ...extra], { cwd: top, encoding: 'utf8', timeout: 60_000 });
      return `${String(r.status)}${r.stdout}${r.stderr}`;
    };
    expect(run()).toMatch(/^13\{/);
    expect(run('--branch', 'builder')).not.toMatch(/^13\{/);
  });
});
