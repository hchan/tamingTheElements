/**
 * PC lane concurrency (pc-lane-concurrency-1220): let short and unit jobs run beside a full job (full e2e or the reserved
 * hourly gate:commit) while the PC has room, instead of queueing behind it.
 *
 * Before: every non-reserved job waited for PC load1 <= 10 before its lane lock, but a full e2e runs at load1 12-17 on the
 * 12-core PC (measured, health.csv of the 2026-12-12 full runs), so short/unit jobs waited up to 20 min and exited 95; builder
 * check:pc jobs also shared the single unit clone and lock with the hourly gate.
 *
 * full-lane-exclusive-1223: while the full lane lock is held, admit refuses every short/unit job and the reserved gate waits too
 * (builders may wait about 18 min); this partly reverses the beside-a-full-run part below.
 *
 * Now (unless serial): short/unit jobs admit at load1 <= BESIDE_MAX_LOAD; a unit job may take a second unit slot
 * (lanes/unit-b clone, locks/unit-b.lock, tmp/unit-b) when slot a is busy, the clone exists, load and RAM allow, and fewer
 * than SHORT_UNIT_CAP other short/unit jobs run. The reserved gate always takes slot a and the full lane is unchanged, so two
 * full jobs never run at once. `admit` is the pure decision; `ADMIT_SH` is its shell mirror inside job.sh (a test runs both
 * over the same table).
 *
 * Rollback switch: `touch .claude/pc-lanes-serial.on` (main checkout or worktree; gitignored by `.claude/*.on`) or
 * TTE_PC_LANES_SERIAL=1 renders the old serial job.sh and restores the router's short hold.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** Highest PC load1 (integer part) at which a short or unit job starts beside other work. Estimate: 12 cores; full e2e 12-17 measured. */
export const BESIDE_MAX_LOAD = 16;
/** Free RAM (MB) the second unit slot needs. Estimate: vitest/tsc/eslint unit job about 3 GB (ctl.py LANE_RESERVE_MB) plus headroom; measured min free during full e2e 12-15 GB. */
export const SLOT_B_MIN_MEM_MB = 8192;
/** At most this many short/unit jobs run at once (the reserved gate in slot a is a full job and does not count). */
export const SHORT_UNIT_CAP = 2;
/** Rollback switch file, relative to the repo root. */
export const SERIAL_FILE = '.claude/pc-lanes-serial.on';

export type Slot = 'unit-a' | 'unit-b' | 'short';

export interface LaneView {
  /** Integer part of load1 (job.sh reads `cut -d. -f1 /proc/loadavg`). */
  load: number;
  memMb: number;
  /** The unit-b clone exists on the PC. */
  slotBReady: boolean;
  /** Lock held: unit slot a, whether that holder is the reserved (full) gate, unit slot b, the short lane. */
  unitA: boolean;
  unitAFull: boolean;
  unitB: boolean;
  short: boolean;
  /** The full-lane lock (locks/full.lock) is held: a full e2e runs (full-lane-exclusive-1223). */
  full: boolean;
}

/** Short/unit jobs running in slots other than `slot`. */
export function othersRunning(slot: Slot, v: LaneView): number {
  return (v.unitA && !v.unitAFull && slot !== 'unit-a' ? 1 : 0) + (v.unitB && slot !== 'unit-b' ? 1 : 0) + (v.short && slot !== 'short' ? 1 : 0);
}

/** May a non-reserved job try to take `slot` now? Pure; the same checks, in the same order, as ADMIT_SH. */
export function admit(slot: Slot, v: LaneView): { ok: boolean; why: string } {
  // full-lane-exclusive-1223: a full e2e run holds the PC alone (partly reverses pc-lane-concurrency-1220).
  if (v.full) return { ok: false, why: 'full lane held' };
  const n = othersRunning(slot, v);
  if (n >= SHORT_UNIT_CAP) return { ok: false, why: `cap: ${String(n)} short/unit jobs run` };
  if (v.load > BESIDE_MAX_LOAD) return { ok: false, why: `load ${String(v.load)}` };
  if (slot === 'unit-b') {
    if (!v.slotBReady) return { ok: false, why: 'unit-b clone missing' };
    if (v.unitB) return { ok: false, why: 'unit-b busy' };
    if (v.memMb < SLOT_B_MIN_MEM_MB) return { ok: false, why: `RAM ${String(v.memMb)} MB` };
  }
  return { ok: true, why: 'ok' };
}

/** Shell mirror of `admit`: `tte_admit SLOT LOAD MEM_MB READY A_HELD A_FULL B_HELD SHORT_HELD FULL_HELD` (flags 0/1); exit 0 ok, 1 wait, prints why. */
export const ADMIT_SH = `tte_admit() {
  local s=$1 load=$2 mem=$3 ready=$4 a=$5 af=$6 b=$7 sh=$8 fl=$9 n=0
  [ "$fl" = 1 ] && { echo "full lane held"; return 1; }
  [ "$a" = 1 ] && [ "$af" != 1 ] && [ "$s" != unit-a ] && n=$((n + 1))
  [ "$b" = 1 ] && [ "$s" != unit-b ] && n=$((n + 1))
  [ "$sh" = 1 ] && [ "$s" != short ] && n=$((n + 1))
  [ "$n" -ge ${String(SHORT_UNIT_CAP)} ] && { echo "cap: $n short/unit jobs run"; return 1; }
  [ "$load" -gt ${String(BESIDE_MAX_LOAD)} ] && { echo "load $load"; return 1; }
  if [ "$s" = unit-b ]; then
    [ "$ready" = 1 ] || { echo "unit-b clone missing"; return 1; }
    [ "$b" = 1 ] && { echo "unit-b busy"; return 1; }
    [ "$mem" -ge ${String(SLOT_B_MIN_MEM_MB)} ] || { echo "RAM $mem MB"; return 1; }
  fi
  echo ok
}`;

/** Unit slot b paths, relative to ~/tte-offload. */
export const SLOT_B = { clone: 'lanes/unit-b/tamingTheElements', lock: 'locks/unit-b.lock', tmp: 'tmp/unit-b' } as const;
/** Marker the reserved gate writes (its job id) while it holds unit slot a; it counts as full only while it matches unit.lock.holder. */
export const FULL_HOLDER = 'locks/unit.full-holder';

/** job.sh helpers: lock probe, the live view (sets V_* vars), and tte_admit. Needs $BASE. */
export const VIEW_SH = `tte_held() { if flock -n "$1" true 2>/dev/null; then echo 0; else echo 1; fi; }
tte_view() {
  V_LOAD=$(cut -d. -f1 /proc/loadavg); V_MEM=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)
  V_A=$(tte_held "$BASE/locks/unit.lock"); V_B=$(tte_held "$BASE/${SLOT_B.lock}"); V_S=$(tte_held "$BASE/locks/short.lock"); V_F=$(tte_held "$BASE/locks/full.lock")
  V_AF=0; [ "$V_A" = 1 ] && [ -s "$BASE/${FULL_HOLDER}" ] && [ "$(cat "$BASE/${FULL_HOLDER}")" = "$(cat "$BASE/locks/unit.lock.holder" 2>/dev/null)" ] && V_AF=1
  V_READY=0; [ -d "$BASE/${SLOT_B.clone}/.git" ] && V_READY=1
}
tte_try() { tte_view; tte_admit "$1" "$V_LOAD" "$V_MEM" "$V_READY" "$V_A" "$V_AF" "$V_B" "$V_S" "$V_F"; }
${ADMIT_SH}`;

/** Serial when TTE_PC_LANES_SERIAL=1 or the switch file is present. Pure. */
export function serialFrom(env: Readonly<Record<string, string | undefined>>, switchFilePresent: boolean): boolean {
  return env['TTE_PC_LANES_SERIAL'] === '1' || switchFilePresent;
}

/** Reads the rollback switch in `cwd` and in the main checkout (parent of the git common dir). */
export function lanesSerial(env: Readonly<Record<string, string | undefined>> = process.env, cwd: string = process.cwd(), mainRoot: (cwd: string) => string | undefined = gitMainRoot): boolean {
  const roots = [cwd, mainRoot(cwd)].filter((x): x is string => !!x);
  return serialFrom(env, roots.some((root) => existsSync(join(root, SERIAL_FILE))));
}

function gitMainRoot(cwd: string): string | undefined {
  const r = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd, encoding: 'utf8', timeout: 30_000 });
  return r.status === 0 && r.stdout.trim() ? dirname(r.stdout.trim()) : undefined;
}
