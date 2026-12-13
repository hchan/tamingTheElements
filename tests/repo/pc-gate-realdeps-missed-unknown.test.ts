import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { emitMissedAlarm, realDeps } from '../../tools/ci/pc-gate';
import { gitInit } from './helpers/git-fixture';

const scratch = resolve(import.meta.dirname, '../../.scratch');
let root: string;
beforeEach(() => { mkdirSync(scratch, { recursive: true }); root = mkdtempSync(join(scratch, 'realdeps-missed-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

const git = (cwd: string, args: string[], env: NodeJS.ProcessEnv): string => execFileSync('git', args, { cwd, env, encoding: 'utf8', timeout: 60_000 }).trim();

describe('pc-gate realDeps wiring of the MISSED UNKNOWN alarm', () => {
  it('a main log read failure through the real gateFacts writes the UNKNOWN line', () => {
    const env = { ...process.env, GIT_CEILING_DIRECTORIES: root };
    const repo = join(root, 'repo');
    mkdirSync(repo);
    gitInit(repo, ['-b', 'main'], env);
    writeFileSync(join(repo, 'a'), '1');
    git(repo, ['add', 'a'], env);
    git(repo, ['commit', '-q', '-m', 'one'], env);
    const parent = git(repo, ['rev-parse', 'HEAD'], env);
    writeFileSync(join(repo, 'a'), '2');
    git(repo, ['commit', '-qam', 'two'], env);
    // main still resolves, but `git log` cannot walk to the missing parent.
    rmSync(join(repo, '.git', 'objects', parent.slice(0, 2), parent.slice(2)));

    const notify = join(root, 'notify.log');
    const real = realDeps(repo);
    const d = { ...real, env: { ...process.env, TTE_GATE_NOTIFY_FILE: notify, GIT_CEILING_DIRECTORIES: root }, out: () => undefined };
    expect(() => real.mainSha()).not.toThrow();
    emitMissedAlarm(d);
    expect(existsSync(notify)).toBe(true);
    expect(readFileSync(notify, 'utf8')).toMatch(/pc-gate RED stage=missed pc-gate MISSED UNKNOWN \(git log of main failed: /);
  });
});
