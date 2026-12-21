import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dropsRow, keepsRow, queueLine, removeBranchRows } from '../../tools/ci/mq-runner-pure';

vi.mock('node:child_process', async (orig) => {
  const actual = await orig<typeof import('node:child_process')>();
  return { ...actual, spawnSync: vi.fn(actual.spawnSync) };
});

describe('mq-runner drop policy', () => {
  it.each([21, 20, 19, 9, 4, 1, 0])('rc %i drops the row', (rc) => {
    expect(dropsRow(rc)).toBe(true);
    expect(keepsRow(rc)).toBe(false);
  });
  it.each([6, 13, 17])('rc %i keeps the row', (rc) => {
    expect(dropsRow(rc)).toBe(false);
    expect(keepsRow(rc)).toBe(true);
  });
  it('a failed --fix row drops like any other row (the rc decides, not the row kind)', () => {
    expect(dropsRow(21)).toBe(true);
    expect(removeBranchRows(queueLine('a', 'x', true) + queueLine('b', 'y', false), 'a')).toBe('b\ty\n');
  });
});

describe('removeBranchRows', () => {
  it('removes every row of the branch, fix rows too, and keeps other rows and later appends', () => {
    const raw = 'a\tone\nb\ttwo\na\tone again\t--fix\n\nc\tappended\n';
    expect(removeBranchRows(raw, 'a')).toBe('b\ttwo\nc\tappended\n');
  });
  it('does not eat a different branch with an identical subject, or a name prefix', () => {
    expect(removeBranchRows('a\tsame\nab\tsame\nb\tsame\n', 'a')).toBe('ab\tsame\nb\tsame\n');
  });
  it('returns the text unchanged for an unknown branch', () => {
    expect(removeBranchRows('a\tone\n', 'zz')).toBe('a\tone\n');
  });
});

describe('mq-runner main loop with rc 21', () => {
  const home = process.env['HOME'];
  const argv = [...process.argv];
  afterEach(() => {
    vi.restoreAllMocks();
    if (home === undefined) delete process.env['HOME']; else process.env['HOME'] = home;
    process.argv = argv;
  });
  it('drops the row, logs exactly one `mq: a rc=21` line and writes a ready.md note', async () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const d = mkdtempSync(join(process.cwd(), '.scratch', 'mqd-'));
    const q = join(d, 'q');
    const common = join(d, 'common');
    mkdirSync(join(d, 'claudetmp'), { recursive: true });
    mkdirSync(join(common, 'tte-gate', 'coord'), { recursive: true });
    writeFileSync(q, 'a\tone\n');
    const cp = await import('node:child_process');
    vi.mocked(cp.spawnSync).mockImplementation(((_cmd: string, args: string[]) => {
      if (args[0] === 'rev-parse') return { status: 0, stdout: `${common}\n` };
      if (args[0] === 'rev-list') return { status: 0, stdout: '2\n' };
      if (args[0] === 'merge-base') return { status: 0, stdout: '' };
      return { status: 21, stdout: '' };
    }) as unknown as typeof cp.spawnSync);
    const sleeps: number[] = [];
    let parked!: () => void;
    const park = new Promise<void>((r) => { parked = r; });
    vi.spyOn(globalThis, 'setTimeout').mockImplementation(((_f: unknown, ms: number) => { sleeps.push(ms); parked(); return 0; }) as unknown as typeof setTimeout);
    const lines: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => { lines.push(a.join(' ')); });
    process.env['HOME'] = d;
    process.argv[1] = '/x/tools/ci/mq-runner.ts';
    process.argv[2] = q;
    vi.resetModules();
    await import('../../tools/ci/mq-runner');
    await park;
    const queue = readFileSync(q, 'utf8');
    const ready = readFileSync(join(common, 'tte-gate', 'coord', 'ready.md'), 'utf8');
    rmSync(d, { recursive: true, force: true });
    expect(sleeps).toEqual([15000]); // the empty queue's idle sleep ends the case
    expect(queue).toBe('');
    expect(lines.filter((l) => l.startsWith('mq: a rc=21'))).toHaveLength(1);
    expect(ready).toContain('rc 21');
  });
});
