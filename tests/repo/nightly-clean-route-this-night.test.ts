import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { main, type FixDeps } from '../../tools/ci/nightly-fix';
import { nightStartFor, statusIsThisNights } from '../../tools/ci/nightly-fix-logic-schedule';
import { finishStatus, pendingStatus, type NightlyStatus } from '../../tools/ci/nightly-status';
import { readPushStatus } from '../../tools/ci/nightly-push';
import { fakeSha } from './helpers/fake-sha';

// Host-local clock, as the other schedule tests: the Dec 8 shape (MST, job 09:00Z = 02:00 local, run 23:00 to 00:28 local) is 23:00 / 00:28 / 02:00 here.
const at = (day: number, h: number, m = 0): Date => new Date(2026, 11, day, h, m, 0, 0);
const SHA = fakeSha('c');
const JOB = at(8, 2);
const green = (startedAt: Date, finishedAt: Date): NightlyStatus => finishStatus(pendingStatus(SHA, 'raw-1', startedAt.toISOString()), 0, { passed: 386, failed: [], flaky: [] }, [], finishedAt.toISOString(), 'PC');
const newRed = (startedAt: Date, finishedAt: Date): NightlyStatus => finishStatus(pendingStatus(SHA, 'raw-1', startedAt.toISOString()), 1, { passed: 1, failed: [{ file: 'a.spec.ts', title: 'x' }], flaky: [] }, [], finishedAt.toISOString(), 'PC');

describe('statusIsThisNights: "this night" starts at the previous 23:00 slot', () => {
  it('nightStartFor maps a 02:00 job to 23:00 the evening before, and a 23:30 job to 23:00 the same day', () => {
    expect(nightStartFor(JOB).getTime()).toBe(at(7, 23).getTime());
    expect(nightStartFor(at(8, 23, 30)).getTime()).toBe(at(8, 23).getTime());
    expect(nightStartFor(at(8, 22, 59)).getTime()).toBe(at(7, 23).getTime());
  });
  it('honours the injected OS offset (OS clock one hour ahead: the 02:00 OS job is 01:00 host-local, slot 22:00 host-local)', () => {
    expect(nightStartFor(at(8, 1), 60).getTime()).toBe(at(7, 22).getTime());
  });
  it('Dec 8 shape: a run that started 23:00 and finished 00:28, before the 02:00 job, belongs to this night', () => {
    expect(statusIsThisNights(green(at(7, 23), at(8, 0, 28)), JOB.getTime(), JOB)).toBe(true);
  });
  it('a run that started before the slot but finished after it still counts (finishedAt arm)', () => {
    expect(statusIsThisNights(green(at(7, 22, 30), at(8, 0, 28)), JOB.getTime(), JOB)).toBe(true);
  });
  it('an earlier night\'s status is refused (finished the evening before the slot, or a day earlier)', () => {
    expect(statusIsThisNights(green(at(7, 20), at(7, 22, 30)), JOB.getTime(), JOB)).toBe(false);
    expect(statusIsThisNights(green(at(6, 23), at(7, 0, 28)), JOB.getTime(), JOB)).toBe(false);
  });
  it('a stale status is refused whatever its night', () => {
    expect(statusIsThisNights(green(at(7, 23), at(8, 0, 28)), JOB.getTime() + 40 * 3600_000, JOB)).toBe(false);
  });
});

describe('collect-and-fix with a full run that finished before the job (fake runner)', () => {
  let dir: string;
  let gate: string;
  let calls: string[];
  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'clean-route-this-night-'));
    gate = join(dir, 'gate');
    mkdirSync(gate, { recursive: true });
    calls = [];
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  const write = (s: NightlyStatus): void => {
    writeFileSync(join(gate, 'nightly-status.json'), JSON.stringify(s));
  };
  const deps = (): FixDeps => ({
    env: {}, repo: dir, statusDir: gate, now: () => JOB, sleep: () => undefined, out: () => undefined, err: () => undefined,
    run: (cmd, args) => {
      const line = `${cmd} ${args.join(' ')}`;
      calls.push(line);
      const ok = (stdout = '', code = 0) => ({ code, stdout, stderr: '' });
      if (line.includes('--pc-attach')) return ok('', 0); // collect finds the already-finished status and leaves it as is
      if (line === 'git rev-parse HEAD') return ok(`${SHA}\n`);
      if (line === `git merge-base --is-ancestor origin/main ${SHA}`) return ok();
      if (line === `git merge-base --is-ancestor ${SHA} origin/main`) return ok('', 1);
      if (line === 'git rev-parse main') return ok(`${SHA}\n`);
      if (line === `git merge-base --is-ancestor ${SHA} main`) return ok();
      if (line === `git rev-list --count origin/main..${SHA}`) return ok('2\n');
      if (line === `git rev-list --count ${SHA}..main`) return ok('0\n');
      if (cmd === 'claude') throw new Error('no fix round expected');
      return ok();
    },
  });
  const pushes = (): string[] => calls.filter((c) => /^git push /.test(c));

  it('green run from 23:00 to 00:28, job at 02:00: pushes the tested sha, fast-forward only', () => {
    write(green(at(7, 23), at(8, 0, 28)));
    main(['collect-and-fix'], deps());
    expect(pushes()).toEqual([`git push origin ${SHA}:main`]);
    expect(readPushStatus(gate)).toMatchObject({ verdict: 'green', pushed: true });
  });
  it('a green run from the night before is not pushed by the clean route', () => {
    write(green(at(6, 23), at(7, 0, 28)));
    main(['collect-and-fix'], deps());
    expect(pushes()).toEqual([]);
    expect(readPushStatus(gate)?.pushed).not.toBe(true);
  });
  it('a run with new reds does not push, even when it belongs to this night', () => {
    write(newRed(at(7, 23), at(8, 0, 28)));
    main(['collect-and-fix'], deps());
    expect(pushes()).toEqual([]);
  });
  it('a run still pending at job time keeps its behaviour: nothing is pushed', () => {
    write(pendingStatus(SHA, 'raw-1', at(7, 23).toISOString()));
    main(['collect-and-fix'], deps());
    expect(pushes()).toEqual([]);
  });
});
