import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCheckLog, worktreeCheckLine, worktreeCheckLines } from '../../tools/ci/pc-gate-worktree-checks';

describe('pc-gate worktree checks', () => {
  it('submitted without a result is RUNNING', () => {
    const c = parseCheckLog('x\ngate: submitted raw-1 for abc1234 (gate:commit)\nnoise\n');
    expect(c).toEqual({ state: 'running', job: 'raw-1', sha: 'abc1234' });
    if (!c) throw new Error('no check parsed');
    expect(worktreeCheckLine('a', c)).toBe('pc-gate: worktree a: check RUNNING job raw-1 for abc1234');
  });
  it('gate ran on ... exit N is DONE N, and a later submit restarts it', () => {
    const done = 'gate: submitted raw-1 for abc\ngate ran on: PC (job raw-1, cpu-short lane) -> exit 1\n';
    expect(parseCheckLog(done)).toMatchObject({ state: 'done', exit: 1 });
    expect(parseCheckLog(`${done}gate: submitted raw-2 for def\n`)).toMatchObject({ state: 'running', job: 'raw-2' });
  });
  it('rc= line also ends it; no submit gives null', () => {
    expect(parseCheckLog('gate: submitted j for s\nrc=0\n')).toMatchObject({ state: 'done', exit: 0 });
    expect(parseCheckLog('nothing')).toBeNull();
  });
  it('reads one line per worktree and tolerates a missing dir', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const root = mkdtempSync(join(process.cwd(), '.scratch', 'wtc-'));
    mkdirSync(join(root, 'w1', '.scratch'), { recursive: true });
    mkdirSync(join(root, 'w2'), { recursive: true });
    writeFileSync(join(root, 'w1', '.scratch', 'cb.log'), 'gate: submitted j1 for s1\n');
    expect(worktreeCheckLines(root)).toEqual(['pc-gate: worktree w1: check RUNNING job j1 for s1']);
    expect(worktreeCheckLines(join(root, 'nope'))).toEqual([]);
  });
  it('with a seen file a DONE row prints once, RUNNING rows every time', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const root = mkdtempSync(join(process.cwd(), '.scratch', 'wts-'));
    for (const [n, log] of [['d', 'gate: submitted j1 for s1\nrc=0\n'], ['r', 'gate: submitted j2 for s2\n']] as const) {
      mkdirSync(join(root, n, '.scratch'), { recursive: true });
      writeFileSync(join(root, n, '.scratch', 'cb.log'), log);
    }
    const seen = join(root, 'seen.txt');
    expect(worktreeCheckLines(root, seen)).toHaveLength(2);
    expect(worktreeCheckLines(root, seen)).toEqual(['pc-gate: worktree r: check RUNNING job j2 for s2']);
  });
});
