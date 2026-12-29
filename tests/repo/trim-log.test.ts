import { spawnSync } from 'node:child_process';
import { closeSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { waitForResult } from '../../tools/ci/mq-wait-pure';

// trim-log.sh on a stand-in for mq-runner.log (never the real one), and the one reader that remembers a position in it.
const script = join(process.cwd(), 'tools/ci/launchd/trim-log.sh');
const MB = 1024 * 1024;
const filler = (mb: number): string => `old ${'x'.repeat(95)}\n`.repeat(Math.ceil((mb * MB) / 100));
const newest = 'mq: wt/a rc=0 \nmq: wt/b rc=4 conflict\n';

describe('trim-log.sh on mq-runner.log', () => {
  let dir: string;
  beforeAll(() => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    dir = mkdtempSync(join(process.cwd(), '.scratch', 'trimlog-'));
  });
  afterAll(() => { rmSync(dir, { recursive: true, force: true }); });

  const trim = (stdoutFile: string, flags: string): number | null => {
    const fd = openSync(stdoutFile, flags);
    try {
      return spawnSync('sh', [script, dir, 'mq-runner\\.log'], { stdio: ['ignore', fd, 'pipe'], timeout: 30000 }).status;
    } finally {
      closeSync(fd);
    }
  };

  it('cuts it in place when over 20 MB and keeps the newest whole lines', () => {
    const log = join(dir, 'mq-runner.log');
    writeFileSync(log, filler(21) + newest);
    const inode = statSync(log).ino;
    expect(trim(log, 'a')).toBe(0);
    const text = readFileSync(log, 'utf8');
    expect(statSync(log).ino).toBe(inode);
    expect(text.length).toBeGreaterThan(MB - 200);
    expect(text.length).toBeLessThanOrEqual(MB);
    expect(text.startsWith('old x')).toBe(true);
    expect(text.endsWith(newest)).toBe(true);
  });

  it('leaves it alone under the limit, without append, or when it is not the output', () => {
    const log = join(dir, 'mq-runner.log');
    const other = join(dir, 'other.log');
    writeFileSync(log, filler(19));
    writeFileSync(other, filler(21));
    const size = statSync(log).size;
    expect(trim(log, 'a')).toBe(0);
    expect(statSync(log).size).toBe(size);
    writeFileSync(log, filler(21));
    const big = statSync(log).size;
    expect(trim(log, 'r+')).toBe(0);
    expect(trim(other, 'a')).toBe(0);
    expect(statSync(log).size).toBe(big);
    expect(statSync(other).size).toBeGreaterThanOrEqual(21 * MB);
  });

  it('wants both arguments', () => {
    expect(spawnSync('sh', [script, dir], { encoding: 'utf8', timeout: 30000 }).status).toBe(2);
  });
});

describe('waitForResult across a trim', () => {
  // The first read is the log at the call, every later one the log after the runner trimmed it.
  const wait = (before: string, after: string): ReturnType<typeof waitForResult> => {
    let t = 0;
    let reads = 0;
    return waitForResult('b', 3000, { readLog: () => (reads++ === 0 ? before : after), now: () => t, sleep: (ms) => { t += ms; } }, 1000);
  };
  const lines = (tag: string, n: number): string => Array.from({ length: n }, (_, i) => `${tag} line ${String(i)}\n`).join('');
  const before = `${lines('older', 500)}${lines('old', 500)}mq: b rc=1 \n`;

  it('finds a new result and not the old one when the old end survived', () => {
    const kept = before.slice(before.indexOf('old line 0'));
    expect(wait(before, `${kept}busy\n`)).toBeUndefined();
    expect(wait(before, `${kept}mq: b rc=0 \n`)?.rc).toBe(0);
  });

  it('finds a new result when the old end was cut away too', () => {
    expect(wait(before, `${lines('new', 3)}mq: b rc=7 \n`)?.rc).toBe(7);
  });

  it('works from an empty log', () => {
    expect(wait('', 'mq: b rc=0 \n')?.rc).toBe(0);
  });
});
