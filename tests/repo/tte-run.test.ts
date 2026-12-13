import { existsSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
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
  spawnSync('sh', [script, '--label', l, '--timeout', String(timeout), '--', ...cmd], { encoding: 'utf8' });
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
