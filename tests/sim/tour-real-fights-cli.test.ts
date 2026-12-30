import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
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
});
