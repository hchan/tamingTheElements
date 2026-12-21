import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dropArgsError, dropBranch } from '../../tools/ci/mq-drop';
import type { QueueIo } from '../../tools/ci/mq-runner-pure';

function fakeFs(initial: string, onWriteTmp?: (fs: { text: string }, n: number) => void) {
  const fs = { text: initial, tmp: '', writes: 0 };
  const io: QueueIo = {
    read: () => fs.text,
    size: () => Buffer.byteLength(fs.text),
    writeTmp: (t) => {
      fs.tmp = t;
      fs.writes++;
      onWriteTmp?.(fs, fs.writes);
    },
    commit: () => {
      fs.text = fs.tmp;
    },
  };
  return { fs, io };
}

describe('mq-drop', () => {
  it('drops every row for the branch, --fix rows too, and counts them', () => {
    const { fs, io } = fakeFs('a\tone\nb\ttwo\na\tagain\t--fix\n');
    expect(dropBranch(io, 'a')).toBe(2);
    expect(fs.text).toBe('b\ttwo\n');
  });
  it('a row appended during the run survives (retry re-reads the live file)', () => {
    const { fs, io } = fakeFs('a\tone\nb\ttwo\n', (f, n) => {
      if (n === 1) f.text += 'c\tnew\n';
    });
    expect(dropBranch(io, 'a')).toBe(1);
    expect(fs.text).toBe('b\ttwo\nc\tnew\n');
  });
  it('reports 0 and writes nothing for a branch that is not queued', () => {
    const { fs, io } = fakeFs('b\ttwo\n');
    expect(dropBranch(io, 'a')).toBe(0);
    expect(fs.writes).toBe(0);
  });
  it('rejects unknown flags and a wrong argument count', () => {
    expect(dropArgsError(['--force'])).toContain('unknown flag --force');
    expect(dropArgsError(['--force'])).toContain('usage');
    expect(dropArgsError([])).toContain('usage');
    expect(dropArgsError(['a', 'b'])).toContain('usage');
    expect(dropArgsError(['a'])).toBeUndefined();
  });
  it('mq-drop.sh parses with sh -n, exits 2 on an unknown flag and drops through the real CLI', () => {
    const sh = resolve('tools/ci/mq-drop.sh');
    expect(spawnSync('sh', ['-n', sh], { timeout: 60_000 }).status).toBe(0);
    mkdirSync('.scratch', { recursive: true });
    const d = mkdtempSync(join(resolve('.scratch'), 'mqdrop-'));
    const q = join(d, 'mq.queue');
    writeFileSync(q, 'a\tone\nb\ttwo\n');
    const env = { ...process.env, TTE_MQ_DIR: d, MQ_QUEUE_FILE: q };
    const bad = spawnSync('sh', [sh, '--force'], { env, encoding: 'utf8', timeout: 120_000 });
    expect(bad.status).toBe(2);
    expect(bad.stderr).toContain('usage');
    const ok = spawnSync('sh', [sh, 'a'], { env, encoding: 'utf8', timeout: 120_000 });
    expect(ok.status).toBe(0);
    expect(ok.stdout.trim()).toBe('dropped 1');
    expect(readFileSync(q, 'utf8')).toBe('b\ttwo\n');
    const log = readFileSync(join(d, 'mq-runner.log'), 'utf8');
    expect(log).toBe('mq: drop a (manual, 1 rows)\n');
    expect(/^mq: (\S+) rc=\d+/.test(log)).toBe(false);
    rmSync(d, { recursive: true, force: true });
  });
});
