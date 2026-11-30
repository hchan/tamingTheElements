import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readStored, SUMMARY_FETCH, tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';
import { EMPTY_HOURLY, hourlyDecide, hourlyFinished, hourlySubmitted } from '../../tools/ci/pc-gate-logic';
import { hourlyFastBase } from '../../tools/ci/gate-pure';
import { GATE_COMMAND, GATE_FAST_COMMAND } from '../../tools/ci/pc-job';

const at = (h: number, m: number): Date => new Date(2026, 10, 27, h, m);

describe('hourlyDecide (pure)', () => {
  const base = { hourly: EMPTY_HOURLY, inFlight: false, mainPending: false, nightly: 'idle' as const, optIn: true };
  it('submits with no previous hourly run, skips 10 min later, submits after 55 min', () => {
    expect(hourlyDecide({ ...base, now: at(12, 0) }).action).toBe('submit');
    const h = hourlyFinished(hourlySubmitted(EMPTY_HOURLY, 'abc', at(12, 0)), at(12, 3), 0);
    expect(hourlyDecide({ ...base, hourly: h, now: at(12, 10) }).action).toBe('skip');
    expect(hourlyDecide({ ...base, hourly: h, now: at(12, 55) }).action).toBe('submit');
  });
  it('collects or expires an in-flight job; skips in the window, nightly, main pending and opt-out', () => {
    const h = hourlySubmitted(EMPTY_HOURLY, 'abc', at(12, 0));
    expect(hourlyDecide({ ...base, hourly: h, inFlight: true, now: at(12, 10) }).action).toBe('collect');
    expect(hourlyDecide({ ...base, hourly: h, inFlight: true, now: at(13, 1) }).action).toBe('cancel-stale');
    expect(hourlyDecide({ ...base, now: at(23, 0) }).action).toBe('skip');
    expect(hourlyDecide({ ...base, now: at(12, 0), nightly: 'pending' }).action).toBe('skip');
    expect(hourlyDecide({ ...base, now: at(12, 0), mainPending: true }).action).toBe('skip');
    expect(hourlyDecide({ ...base, now: at(12, 0), optIn: false }).action).toBe('skip');
  });
  it('hourlyFinished maps rc to a state', () => {
    expect(hourlyFinished(EMPTY_HOURLY, at(1, 0), 1, ['x'])).toMatchObject({ state: 'red', failed: ['x'] });
    expect(hourlyFinished(EMPTY_HOURLY, at(1, 0), 94).state).toBe('not-run');
  });
  it('the fast job command runs gate:fast, the default stays gate:commit', () => {
    expect(GATE_FAST_COMMAND).toContain('gate:fast');
    expect(GATE_COMMAND).toContain('gate:commit');
  });
});

describe('pc-gate tick hourly gate:fast', () => {
  let dir: string;
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'pc-gate-hourly-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  type Fake = GateQueue & { submitted: string[]; pollRc: number | undefined };
  const fakeQueue = (): Fake => {
    const f: Fake = {
      submitted: [], pollRc: undefined,
      ready: () => Promise.resolve(true),
      submit: (id) => { f.submitted.push(id); return Promise.resolve(`raw-${id}`); },
      poll: () => Promise.resolve(f.pollRc),
      fetch: () => Promise.resolve(),
      cancel: () => Promise.resolve(),
    };
    return f;
  };
  const prepared: boolean[] = [];
  let n = 0;
  const hdeps = (q: Fake, t: Date, hourly = true): Deps => ({
    env: {}, repo: dir, dir, now: () => t, mainSha: () => 'aaa1111', queue: q, optIn: () => true, hourly,
    prepare: (_s, _i, _d, fast) => { prepared.push(fast === true); },
    newId: () => `id${String(++n)}`, out: () => undefined,
  });

  it('submits one with no hourly run in 55 min, none 10 min later, another after 55 min', async () => {
    const q = fakeQueue();
    prepared.length = 0;
    await tick(hdeps(q, at(12, 0)));
    expect(q.submitted).toHaveLength(1); // gate:commit first, hourly waits for it
    q.pollRc = 0;
    await tick(hdeps(q, at(12, 5))); // commit collected, hourly due -> submitted
    expect(q.submitted).toHaveLength(2);
    expect(prepared).toEqual([false, true]);
    expect(readStored(dir).hourly.state).toBe('pending');
    await tick(hdeps(q, at(12, 15))); // collects the hourly (rc 0), 10 min later: no new submit
    expect(readStored(dir)).toMatchObject({ hourlyRawId: null, hourly: { state: 'pass' }, state: 'pass' });
    expect(q.submitted).toHaveLength(2);
    await tick(hdeps(q, at(12, 20)));
    expect(q.submitted).toHaveLength(2);
    await tick(hdeps(q, at(13, 6)));
    expect(q.submitted).toHaveLength(3);
  });

  it('a red hourly is recorded without touching the gate:commit verdict', async () => {
    const q = fakeQueue();
    await tick(hdeps(q, at(12, 0)));
    q.pollRc = 0;
    await tick(hdeps(q, at(12, 5)));
    q.pollRc = 1;
    await tick(hdeps(q, at(12, 20)));
    expect(readStored(dir)).toMatchObject({ state: 'pass', hourly: { state: 'red', failed: ['gate:fast'] } });
  });

  it('hands the previous green sha to prepare as the gate:fast base', async () => {
    const q = fakeQueue();
    const bases: (string | undefined)[] = [];
    const d = (t: Date): Deps => ({ ...hdeps(q, t), prepare: (_s, _i, _d, fast, b) => { if (fast) bases.push(b); } });
    const green = 'b'.repeat(40);
    writeFileSync(join(dir, 'pc-gate-status.json'), JSON.stringify({ hourly: { ...EMPTY_HOURLY, state: 'pass', sha: green } }));
    await tick(d(at(12, 0)));
    q.pollRc = 0;
    await tick(d(at(12, 5)));
    expect(bases).toEqual([green]);
  });

  it('a red hourly lists the failed test files from the fetched summary', async () => {
    const q = fakeQueue();
    q.fetch = (_raw, dest) => {
      const f = join(dest, 'fetch', SUMMARY_FETCH);
      mkdirSync(dirname(f), { recursive: true });
      writeFileSync(f, JSON.stringify({ steps: [{ name: 'test:core', ok: false, failingFiles: ['tests/core/a.test.ts'] }, { name: 'lint', ok: true }] }));
      return Promise.resolve();
    };
    await tick(hdeps(q, at(12, 0)));
    q.pollRc = 0;
    await tick(hdeps(q, at(12, 5)));
    q.pollRc = 1;
    await tick(hdeps(q, at(12, 20)));
    expect(readStored(dir).hourly).toMatchObject({ state: 'red', failed: ['tests/core/a.test.ts'] });
  });

  it('does nothing hourly when not enabled', async () => {
    const q = fakeQueue();
    await tick(hdeps(q, at(12, 0), false));
    q.pollRc = 0;
    await tick(hdeps(q, at(12, 5), false));
    expect(q.submitted).toHaveLength(1);
  });
});

describe('hourlyFastBase', () => {
  it('uses the first candidate that differs from the sha under test', () => {
    const a = 'a'.repeat(40);
    const b = 'b'.repeat(40);
    expect(hourlyFastBase(a, b)).toBe(b);
    expect(hourlyFastBase(a, a, b)).toBe(b);
    expect(hourlyFastBase(a, a)).toBeUndefined();
    expect(hourlyFastBase(a, null, 'not a sha')).toBeUndefined();
  });
});
