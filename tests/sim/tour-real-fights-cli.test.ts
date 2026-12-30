import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from '../repo/helpers/repo-root';
import { runTool } from './tool-cli-run';

describe('tour-real-fights-cli', () => {
  it.each([
    [['1', 'sprint'], 'unknown mode "sprint"'],
    [['1', 'tour', 'a.json', 'b.json'], 'unexpected extra argument "b.json"'],
    [['1', '--fast'], 'unknown flag "--fast"'],
    [['1', '--players=god'], 'unknown player "god"'],
    [['1', '--stages=0'], 'stage: expected an integer'],
    [['1', 'tour', '--players=idle', '--stages=10'], 'stage: expected an integer in [1,9], got 10'],
    [['1', 'tour', '--players=idle', '--stages=1', '--retry=4'], 'retry: expected an integer in [0,3], got 4'],
    [['1', '--curve=easy'], 'a curve has 9 stages, got 1'],
    [['1', '--curve='], 'bad curve stage ""'],
    [['1', '--retry=1=2'], 'retry: expected an integer in [0,3], got 1=2'],
    [['1', 'runs', '--stages=2'], '--stages is for tour only'],
    [['1', 'survival', '--players=idle'], 'survival needs a player other than idle'],
  ])('refuses %j', (args, why) => {
    const r = runTool('tour-real-fights-cli.ts', args);
    expect(r.stderr).toContain(why);
    expect(r.status).toBe(2);
    expect(r.stdout).toBe('');
  });

  it('saves one row per fight of the last stage, at the last continue', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const dir = mkdtempSync(join(resolve('.scratch'), 'tte-tour-cli-'));
    try {
      const out = join(dir, 'new', 'rows.json');
      const r = runTool('tour-real-fights-cli.ts', ['1', 'tour', out, '--players=idle', '--stages=9', '--retry=3']);
      expect(r.status).toBe(0);
      expect(r.stdout).toMatch(/^idle {3}stage 9 foeLife=\d+ \| n=\d+ /);
      const rows = JSON.parse(readFileSync(out, 'utf8')) as { stage: number; retry: number }[];
      expect(rows.length).toBe(Number(/n=(\d+)/.exec(r.stdout)?.[1]));
      expect(rows.every((x) => x.stage === 9 && x.retry === 3)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('has the finished fights on disk while a challenges run is still on its first line', { timeout: 40_000 }, async () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const dir = mkdtempSync(join(resolve('.scratch'), 'tte-tour-cli-'));
    const out = join(dir, 'rows.json');
    const args = ['--tsconfig', 'tsconfig.app.json', 'tools/sim/tour-real-fights-cli.ts', '1', 'challenges', out, '--players=masher'];
    // Its own process group, so the kill reaches the node process under tsx.
    const child = spawn(resolve(repoRoot, 'node_modules/.bin/tsx'), args, { cwd: repoRoot, detached: true, stdio: 'ignore' });
    const closed = new Promise((done) => child.on('close', done));
    try {
      await expect.poll(() => existsSync(out), { timeout: 30_000, interval: 100 }).toBe(true);
      const rows = JSON.parse(readFileSync(out, 'utf8')) as { mode: string; player: string }[];
      expect(rows[0]).toMatchObject({ mode: 'survival', player: 'masher' });
      expect(child.exitCode).toBeNull();
    } finally {
      if (child.pid !== undefined && child.exitCode === null) process.kill(-child.pid, 'SIGKILL');
      await closed;
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
