import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { addReds, decide, EMPTY, inQuietHours, keyOf, loadState, runOnce, stateFile, type QueueState, type RunDeps } from '../../tools/ci/e2e-red-queue';

const at = (h: number, m = 0): Date => new Date(2026, 11, 2, h, m);
const red = { spec: 'tests/e2e/a.spec.ts', sha: 'abc' };

describe('e2e red queue quiet window follows the OS hour (node-tz-offset-vs-os)', () => {
  it('a 60 min offset moves the 22:30 and 07:00 edges', () => {
    const s = addReds(EMPTY, [red]);
    // Node 06:30 is OS 07:30: out of quiet hours.
    expect(decide(s, at(6, 30), 60).submit).toBe(true);
    // Node 21:45 is OS 22:45: quiet.
    expect(decide(s, at(21, 45), 60)).toEqual({ submit: false, reason: 'quiet-hours' });
    // Node 07:30 is OS 06:30: quiet.
    expect(decide(s, at(7, 30), -60)).toEqual({ submit: false, reason: 'quiet-hours' });
    expect(inQuietHours(at(6, 30), 60)).toBe(false);
  });
});

function deps(clock: { t: Date }, exits: number[], calls: string[][] = []): RunDeps {
  return {
    now: () => clock.t,
    save: () => undefined,
    submit: (specs) => {
      calls.push([...specs]);
      return Promise.resolve(exits.shift() ?? 0);
    },
  };
}

describe('e2e red rerun queue', () => {
  it('two reds of the same spec+sha give one job', async () => {
    const s = addReds(addReds(EMPTY, [red]), [red]);
    const calls: string[][] = [];
    const r = await runOnce(s, deps({ t: at(10) }, [1], calls));
    expect(calls).toEqual([[red.spec]]);
    expect(r.state.entries[keyOf(red)]?.rounds).toBe(1);
  });

  it('round 4 gives needs-human', async () => {
    const clock = { t: at(8) };
    let s: QueueState = addReds(EMPTY, [red]);
    for (let i = 0; i < 3; i++) {
      s = (await runOnce(s, deps(clock, [1]))).state;
      clock.t = new Date(clock.t.getTime() + 2 * 3_600_000);
      s = addReds(s, [red]);
    }
    expect(s.entries[keyOf(red)]?.state).toBe('needs-human');
    expect(decide(s, clock.t)).toEqual({ submit: false, reason: 'empty' });
  });

  it('refuses 23:00 and a second submit within 1 h', async () => {
    const s = addReds(EMPTY, [red]);
    expect(decide(s, at(23))).toEqual({ submit: false, reason: 'quiet-hours' });
    expect(decide(s, at(6, 59))).toEqual({ submit: false, reason: 'quiet-hours' });
    const clock = { t: at(10) };
    const first = await runOnce(s, deps(clock, [0]));
    const s2 = addReds(first.state, [{ spec: 'tests/e2e/b.spec.ts', sha: 'abc' }]);
    clock.t = at(10, 30);
    expect(decide(s2, clock.t)).toEqual({ submit: false, reason: 'rate-limit' });
    clock.t = at(11, 1);
    expect(decide(s2, clock.t).submit).toBe(true);
  });

  it('records a hold exit and does not count it as a round', async () => {
    const clock = { t: at(10) };
    const r = await runOnce(addReds(EMPTY, [red]), deps(clock, [95]));
    const e = r.state.entries[keyOf(red)];
    expect(e?.rounds).toBe(0);
    expect(e?.state).toBe('pending');
    expect(r.state.lastHold?.exit).toBe(95);
    expect(r.state.lastSubmitAt).toBeNull();
    clock.t = at(10, 5);
    expect(decide(r.state, clock.t)).toEqual({ submit: false, reason: 'hold' });
  });

  it('caps a batch at 150 tests', () => {
    const reds = [1, 2, 3].map((i) => ({ spec: `s${String(i)}.spec.ts`, sha: 'x', tests: 70 }));
    const d = decide(addReds(EMPTY, reds), at(10));
    expect(d.submit && d.specs.length).toBe(2);
  });
});

describe('loadState corrupt file', () => {
  const fresh = (name: string): string => {
    const d = resolve(import.meta.dirname, '../../.scratch/e2e-red-queue-state-corrupt-silent', name);
    rmSync(d, { recursive: true, force: true });
    mkdirSync(d, { recursive: true });
    return d;
  };

  it('warns and backs up an unparsable file, keeping its bytes', () => {
    const d = fresh('corrupt');
    const bytes = '{"entries": {"a@b": ';
    writeFileSync(stateFile(d), bytes);
    const w = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      expect(loadState(d)).toEqual(EMPTY);
      const msg = w.mock.calls.map((c) => String(c[0])).join('');
      expect(msg).toContain(stateFile(d));
      expect(msg).toContain('does not parse');
    } finally {
      w.mockRestore();
    }
    expect(readFileSync(`${stateFile(d)}.corrupt-1`, 'utf8')).toBe(bytes);
    expect(readFileSync(stateFile(d), 'utf8')).toBe(bytes);
  });

  it('is quiet for a missing file', () => {
    const d = fresh('missing');
    const w = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      expect(loadState(d)).toEqual(EMPTY);
      expect(w).not.toHaveBeenCalled();
    } finally {
      w.mockRestore();
    }
    expect(existsSync(`${stateFile(d)}.corrupt-1`)).toBe(false);
    expect(readdirSync(d)).toEqual([]);
  });
});
