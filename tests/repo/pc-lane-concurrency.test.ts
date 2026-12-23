import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { shortHold, type Ask, type PcView } from '../../tools/ci/pc-decide';
import { renderJob, type JobSpec } from '../../tools/ci/pc-job';
import {
  ADMIT_SH, BESIDE_MAX_LOAD, SERIAL_FILE, SHORT_UNIT_CAP, SLOT_B_MIN_MEM_MB, admit, lanesSerial, serialFrom, type LaneView, type Slot,
} from '../../tools/ci/pc-lane-concurrency';

// pc-lane-concurrency-1220: short/unit jobs run beside a full job when the PC has room; `.claude/pc-lanes-serial.on` restores serial.
const idle: LaneView = { load: 12, memMb: 14_000, slotBReady: true, unitA: false, unitAFull: false, unitB: false, short: false, full: false };
const scratch = (prefix: string): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', prefix));
};
const v = (o: Partial<LaneView>): LaneView => ({ ...idle, ...o });

describe('admit (pure queue decision)', () => {
  it('lets a unit job take slot b beside the reserved gate in slot a at full-e2e load', () => {
    expect(admit('unit-b', v({ unitA: true, unitAFull: true, load: 15 })).ok).toBe(true);
  });
  it('caps short/unit jobs at SHORT_UNIT_CAP; the reserved gate does not count', () => {
    expect(SHORT_UNIT_CAP).toBe(2);
    expect(admit('unit-b', v({ unitA: true, short: true }))).toEqual({ ok: false, why: 'cap: 2 short/unit jobs run' });
    expect(admit('unit-b', v({ unitA: true, unitAFull: true, short: true })).ok).toBe(true);
    expect(admit('short', v({ unitA: true, unitB: true })).ok).toBe(false);
    expect(admit('unit-a', v({ unitB: true, short: true })).ok).toBe(false);
    expect(admit('short', v({ unitA: true, unitAFull: true, unitB: true })).ok).toBe(true);
  });
  it('refuses every short and unit job while the full lane is held, even when idle and unreserved (full-lane-exclusive-1223)', () => {
    for (const slot of ['unit-a', 'unit-b', 'short'] as Slot[]) expect(admit(slot, v({ full: true, load: 1 }))).toEqual({ ok: false, why: 'full lane held' });
    expect(admit('short', v({ full: false })).ok).toBe(true);
  });
  it('refuses above BESIDE_MAX_LOAD, below the slot-b RAM floor, without the clone, or when b is busy', () => {
    expect(admit('short', v({ load: BESIDE_MAX_LOAD + 1 })).ok).toBe(false);
    expect(admit('short', v({ load: BESIDE_MAX_LOAD })).ok).toBe(true);
    expect(admit('unit-b', v({ unitA: true, unitAFull: true, memMb: SLOT_B_MIN_MEM_MB - 1 })).ok).toBe(false);
    expect(admit('short', v({ memMb: SLOT_B_MIN_MEM_MB - 1 })).ok).toBe(true);
    expect(admit('unit-b', v({ unitA: true, slotBReady: false }))).toEqual({ ok: false, why: 'unit-b clone missing' });
    expect(admit('unit-b', v({ unitB: true })).why).toBe('unit-b busy');
  });
});

describe('ADMIT_SH mirrors admit', () => {
  it('gives the same verdict and reason over a grid of views', () => {
    const cases: [Slot, LaneView][] = [];
    const bits = [false, true];
    for (const slot of ['unit-a', 'unit-b', 'short'] as Slot[])
      for (const load of [3, BESIDE_MAX_LOAD, BESIDE_MAX_LOAD + 1])
        for (const memMb of [SLOT_B_MIN_MEM_MB - 1, SLOT_B_MIN_MEM_MB])
          for (const slotBReady of bits) for (const unitA of bits) for (const unitAFull of bits) for (const unitB of bits) for (const short of bits) for (const full of bits)
            cases.push([slot, { load, memMb, slotBReady, unitA, unitAFull, unitB, short, full }]);
    const f = (b: boolean): string => (b ? '1' : '0');
    const lines = cases.map(([s, x]) => `tte_admit ${s} ${String(x.load)} ${String(x.memMb)} ${f(x.slotBReady)} ${f(x.unitA)} ${f(x.unitAFull)} ${f(x.unitB)} ${f(x.short)} ${f(x.full)}; echo "rc=$?"`);
    const r = spawnSync('bash', ['-c', `${ADMIT_SH}\n${lines.join('\n')}`], { encoding: 'utf8', timeout: 60_000 });
    expect(r.status).toBe(0);
    const out = r.stdout.trim().split('\n');
    const got = cases.map((_, i) => `${out[2 * i + 1] ?? ''} ${out[2 * i] ?? ''}`);
    const want = cases.map(([s, x]) => { const a = admit(s, x); return `rc=${a.ok ? "0" : "1"} ${a.why}`; });
    expect(got).toEqual(want);
  });
});

describe('renderJob concurrent vs serial', () => {
  const base = { command: [] as string[], env: {}, fetch: [] as string[], preflight: false, source: { sha: 'a'.repeat(40) } };
  const unit: JobSpec = { ...base, id: 'u1', lane: 'unit', kind: 'gate' };
  const gate: JobSpec = { ...unit, id: 'g1', reserved: true, waitSec: 2400 };
  const short: JobSpec = { ...base, id: 's1', lane: 'short', command: ['x'] };
  const full: JobSpec = { ...base, id: 'f1', lane: 'full', command: ['x'] };
  const sh = (s: JobSpec, concurrent?: boolean): string => renderJob(s, concurrent === undefined ? {} : { concurrent }).jobSh;

  it('a concurrent unit job may take slot b and waits for load <= BESIDE_MAX_LOAD; serial (default) keeps the old single lock', () => {
    const c = sh(unit, true);
    expect(c).toContain(`"$load" -le ${String(BESIDE_MAX_LOAD)}`);
    expect(c).toContain('tte_try unit-b');
    expect(c).toContain('CLONE=$BASE/lanes/unit-b/tamingTheElements');
    expect(c).not.toContain('flock -w');
    for (const s of [sh(unit), sh(unit, false)]) {
      expect(s).toContain('"$load" -le 10');
      expect(s).toContain('flock -w');
      expect(s).not.toContain('unit-b');
    }
  });
  it('a concurrent short job checks the short/unit cap before its lock; full and reserved jobs are unchanged', () => {
    expect(sh(short, true)).toContain('tte_try short');
    expect(sh(short, false)).not.toContain('tte_try');
    expect(sh(full, true)).toBe(sh(full, false));
    expect(sh(gate, true)).toBe(sh(gate, false));
  });
  it('the reserved gate also waits while the full lane lock is held', () => {
    expect(sh(gate, true)).toContain('flock -n "$BASE/locks/full.lock" true');
  });
  it('the reserved gate marks itself as the full holder of slot a and clears the mark on exit', () => {
    const g = sh(gate, true);
    expect(g).toContain(`echo g1 > "$BASE/locks/unit.full-holder"`);
    expect(g).toContain(`rm -f "$BASE/locks/unit.full-holder"`);
    expect(sh(unit, true)).not.toContain('> "$BASE/locks/unit.full-holder"');
  });
  it('every concurrent variant is valid bash', () => {
    const dir = scratch('plc-');
    try {
      for (const s of [unit, gate, short, full]) {
        const f = join(dir, `${s.id}.sh`);
        writeFileSync(f, sh(s, true));
        expect(spawnSync('bash', ['-n', f], { encoding: 'utf8', timeout: 60_000 }).status).toBe(0);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('router short hold beside a full run', () => {
  const ask = (o: Partial<Ask> = {}): Ask => ({ kind: 'run', tests: 5, lane: 'short', laneForced: false, pc: false, detach: false, policy: 'wait', allowMac: false, ...o });
  const view = (load1: number): PcView => ({ state: 'busy', lanes: { short: 'idle', full: 'busy', unit: 'idle' }, gpuJobs: 0, young: false, load1 });
  it('submits a short run beside a busy full lane at load <= BESIDE_MAX_LOAD only when lanes are concurrent', () => {
    expect(shortHold(ask({ besideFull: true }), view(BESIDE_MAX_LOAD), 0)).toBeUndefined();
    expect(shortHold(ask({ besideFull: true }), view(BESIDE_MAX_LOAD + 1), 0)).toMatchObject({ do: 'wait' });
    expect(shortHold(ask({ besideFull: false }), view(5), 0)).toMatchObject({ do: 'wait' });
    expect(shortHold(ask(), view(5), 0)).toMatchObject({ do: 'wait' });
  });
});

describe('rollback switch', () => {
  it('TTE_PC_LANES_SERIAL=1 or the switch file makes lanes serial', () => {
    expect(serialFrom({}, false)).toBe(false);
    expect(serialFrom({ TTE_PC_LANES_SERIAL: '1' }, false)).toBe(true);
    expect(serialFrom({}, true)).toBe(true);
    const dir = scratch('plc-sw-');
    try {
      expect(lanesSerial({}, dir, () => undefined)).toBe(false);
      mkdirSync(join(dir, '.claude'));
      writeFileSync(join(dir, SERIAL_FILE), '');
      expect(lanesSerial({}, dir, () => undefined)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
