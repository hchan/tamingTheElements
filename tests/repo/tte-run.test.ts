import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { beatsDir, readBeat } from '../../tools/ci/beats';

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
    const b = readBeat(l);
    expect(b?.startedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(b?.endedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(b?.exit).toBe(0);
  });

  it('kills the whole process group on timeout and exits 124', () => {
    const l = label('timeout');
    const pidFile = join(beatsDir(), `${l}.pid`);
    const r = run(l, 1, ['sh', '-c', `echo $$ > ${pidFile}; sleep 60 & sleep 60`]);
    expect(r.status).toBe(124);
    expect(readBeat(l)?.exit).toBe(124);
    const pgid = Number(readFileSync(pidFile, 'utf8').trim());
    expect(groupAlive(pgid)).toBe(false);
  }, 30000);
});
