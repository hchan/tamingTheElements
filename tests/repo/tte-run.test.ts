import { spawnSync } from 'node:child_process';
import { chmodSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { beatsDir, readBeat, type Beat } from '../../tools/ci/beats';

// Never the real .git/tte-gate/beats: that folder feeds the detector (a stray dashx.json came from here).
const scratch = join(process.cwd(), '.scratch', `tte-run-test-${String(process.pid)}`);
const prevDir = process.env.TTE_BEATS_DIR;
beforeAll(() => {
  mkdirSync(scratch, { recursive: true });
  process.env.TTE_BEATS_DIR = scratch;
});
afterAll(() => {
  if (prevDir === undefined) delete process.env.TTE_BEATS_DIR;
  else process.env.TTE_BEATS_DIR = prevDir;
  rmSync(scratch, { recursive: true, force: true });
});

const script = join(process.cwd(), 'tools/ci/launchd/tte-run.sh');
const labels: string[] = [];
const label = (n: string): string => {
  const l = `test-${n}-${String(process.pid)}`;
  labels.push(l);
  return l;
};
const run = (l: string, timeout: number, cmd: string[]) =>
  spawnSync('sh', [script, '--label', l, '--timeout', String(timeout), '--', ...cmd], { encoding: 'utf8', timeout: 30000 });
const groupAlive = (pgid: number): boolean => {
  try {
    process.kill(-pgid, 0);
    return true;
  } catch {
    return false;
  }
};

afterEach(() => {
  for (const l of labels.splice(0)) {
    rmSync(join(beatsDir(), `${l}.json`), { force: true });
    rmSync(join(beatsDir(), `${l}.pid`), { force: true });
  }
});

describe('tte-run.sh', () => {
  it('passes exit 7 through and records it', () => {
    const l = label('exit7');
    expect(run(l, 30, ['sh', '-c', 'exit 7']).status).toBe(7);
    expect(readBeat(l)).toMatchObject({ label: l, exit: 7 });
  });

  it('writes start and end beats on success', () => {
    const l = label('ok');
    expect(run(l, 30, ['true']).status).toBe(0);
    const b = readBeat(l) as Beat | undefined;
    expect(b?.startedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(b?.endedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(b?.exit).toBe(0);
  });

  it('kills the whole process group on timeout and exits 124', () => {
    const l = label('timeout');
    const pidFile = join(beatsDir(), `${l}.pid`);
    const r = run(l, 1, ['sh', '-c', `echo $$ > ${pidFile}; sleep 60 & sleep 60`]);
    expect(r.status).toBe(124);
    expect((readBeat(l) as Beat | undefined)?.exit).toBe(124);
    const pgid = Number(readFileSync(pidFile, 'utf8').trim());
    expect(groupAlive(pgid)).toBe(false);
  });

  // The PC gate runs Linux where sh is dash: `set -m` fails there without a tty and the command never starts its own group.
  it('does not rely on shell job control (set -m)', () => {
    expect(readFileSync(script, 'utf8')).not.toMatch(/^\s*set\s+-[a-z]*m/m);
  });

  it.runIf(existsSync('/bin/dash'))('works under dash without a tty', () => {
    const l = label('dash');
    const r = spawnSync('/bin/dash', [script, '--label', l, '--timeout', '30', '--', 'sh', '-c', 'exit 7'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    expect(r.status).toBe(7);
  });

  it.each([['abc'], ['0'], ['-5'], ['1.5'], ['']])('rejects --timeout %j with exit 2 and no beat', (t) => {
    const l = label('badtimeout');
    const r = spawnSync('sh', [script, '--label', l, '--timeout', t, '--', 'true'], { encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('usage');
    expect(existsSync(join(beatsDir(), `${l}.json`))).toBe(false);
  });

  it('rejects a missing value for --timeout or --label with exit 2', () => {
    expect(spawnSync('sh', [script, '--label', 'x', '--timeout'], { encoding: 'utf8', timeout: 20000 }).status).toBe(2);
    expect(spawnSync('sh', [script, '--timeout', '5', '--label'], { encoding: 'utf8', timeout: 20000 }).status).toBe(2);
  });
});

// launchd opens StandardOutPath for append and the script inherits it, so these tests hand it the same kind of fd under a temporary HOME.
describe('tte-run.sh log cap', () => {
  const MB = 1024 * 1024;
  const oldLines = (mb: number): string => `old ${'x'.repeat(95)}\n`.repeat(Math.ceil((mb * MB) / 100));
  const newest = 'newest 1\nnewest 2\n';
  const expectNotCut = (file: string, before: number): void => {
    expect(statSync(file).size).toBeGreaterThanOrEqual(before);
    expect(statSync(file).size).toBeLessThan(before + 4096);
  };
  const fakeHome = (name: string): { home: string; logs: string } => {
    const home = join(scratch, `home-${name}`);
    const logs = join(home, 'Library', 'Logs');
    mkdirSync(logs, { recursive: true });
    return { home, logs };
  };
  const runLogged = (home: string, log: string, l: string, cmd: string[], flags = 'a'): number | null => {
    const fd = openSync(log, flags);
    try {
      return spawnSync('sh', [script, '--label', l, '--timeout', '30', '--', ...cmd], {
        env: { ...process.env, HOME: home },
        stdio: ['ignore', fd, fd],
        timeout: 30000,
      }).status;
    } finally {
      closeSync(fd);
    }
  };

  // The label and the log name differ for the real detect tick and disk guard, so neither may be assumed from the other.
  it.each([
    ['detect-tick', 'dev.tte.detect-tick.log'],
    ['dev.tte.disk-guard', 'dev.tte.disk-guard-90pct.log'],
    ['dev.tte.pc-gate-tick', 'dev.tte.pc-gate-tick.log'],
  ])('cuts the over-limit log of %s in place to its newest whole lines', (l, file) => {
    const { home, logs } = fakeHome(`over-${l}`);
    const log = join(logs, file);
    writeFileSync(log, oldLines(21) + newest);
    const inode = statSync(log).ino;
    labels.push(l);
    expect(runLogged(home, log, l, ['sh', '-c', 'echo job-out; echo job-err >&2'])).toBe(0);
    const text = readFileSync(log, 'utf8');
    expect(statSync(log).ino).toBe(inode);
    expect(text.length).toBeGreaterThan(MB - 200);
    expect(text.length).toBeLessThan(MB + 4096); // room for the job's output and the shell's occasional "Terminated" notice
    expect(text.startsWith('old x')).toBe(true);
    expect(text).toContain(`${newest}job-out\njob-err\n`);
    expect(text.includes('\0')).toBe(false);
  });

  it('keeps the end of a single line longer than the kept part', () => {
    const { home, logs } = fakeHome('oneline');
    const l = label('oneline');
    const log = join(logs, `dev.tte.${l}.log`);
    writeFileSync(log, `${'x'.repeat(21 * MB)}END\n`);
    expect(runLogged(home, log, l, ['true'])).toBe(0);
    expect(statSync(log).size).toBeLessThan(MB + 4096);
    expect(readFileSync(log, 'utf8')).toContain('xEND\n');
  });

  it('leaves a log under the limit, and every log that is not its own output, untouched', () => {
    const { home, logs } = fakeHome('under');
    const l = label('under');
    const log = join(logs, `dev.tte.${l}.log`);
    const other = join(logs, 'dev.tte.other-job.log');
    const notALog = join(logs, 'mine.txt');
    writeFileSync(log, oldLines(19));
    writeFileSync(other, oldLines(21));
    writeFileSync(notALog, oldLines(21));
    const files = [log, other, notALog];
    const sizes = files.map((f) => statSync(f).size);
    expect(runLogged(home, log, l, ['true'])).toBe(0);
    expect(runLogged(home, notALog, l, ['true'])).toBe(0);
    files.forEach((f, i) => { expectNotCut(f, sizes[i] as number); });
  });

  // A writer without O_APPEND keeps its offset, so cutting the file under it would leave a run of NULs.
  it('leaves a log alone when its output is not opened for append', () => {
    const { home, logs } = fakeHome('noappend');
    const l = label('noappend');
    const log = join(logs, `dev.tte.${l}.log`);
    writeFileSync(log, oldLines(21));
    const size = statSync(log).size;
    expect(runLogged(home, log, l, ['true'], 'r+')).toBe(0);
    expectNotCut(log, size);
  });

  it('runs the job when there is no logs folder', () => {
    const l = label('nologs');
    const home = join(scratch, 'home-nologs');
    mkdirSync(home, { recursive: true });
    expect(runLogged(home, join(home, 'out.log'), l, ['sh', '-c', 'exit 7'])).toBe(7);
    expect(readBeat(l)).toMatchObject({ exit: 7 });
  });

  it('does not follow a symlink out of the logs folder', () => {
    const { home, logs } = fakeHome('symlink');
    const l = label('symlink');
    const target = join(home, 'outside.log');
    const link = join(logs, `dev.tte.${l}.log`);
    writeFileSync(target, oldLines(21));
    symlinkSync(target, link);
    const size = statSync(target).size;
    expect(runLogged(home, link, l, ['true'])).toBe(0);
    expectNotCut(target, size);
  });

  // Root can read a write-only file, so the failure cannot be produced there.
  it.skipIf(process.getuid?.() === 0)('passes the exit code through when the log cannot be read back to trim it', () => {
    const { home, logs } = fakeHome('unreadable');
    const l = label('unreadable');
    const log = join(logs, `dev.tte.${l}.log`);
    writeFileSync(log, oldLines(21));
    const size = statSync(log).size;
    chmodSync(log, 0o200);
    expect(runLogged(home, log, l, ['sh', '-c', 'echo ran; exit 7'])).toBe(7);
    chmodSync(log, 0o600);
    expectNotCut(log, size);
    expect(readFileSync(log, 'utf8')).toContain('ran\n');
  });
});
