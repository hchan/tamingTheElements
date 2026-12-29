/**
 * Renders the two shell scripts of a PC e2e job (job.sh, start.sh). They are uploaded to ~/tte-offload/jobs/<id>/ on
 * the PC and run there by tools/ci/pc-remote.ts; nothing is quoted through Windows (the upload is a tar stream).
 * Only $HOME-relative paths appear: no host, user, address or Mac path is ever rendered.
 * Exit codes written by job.sh: 92 bundle rejected, 93 killed by the memory guard, 95 busy (lock/load/RAM wait
 * timed out), 125 vitest teardown hang (gate jobs), 96 frame preflight, 97 clone missing or disk low, 98 sha unknown, 99 install failed, 124 hard timeout,
 * otherwise the command's own. Files next to job.sh: pgid, status.json, health.csv, output.log, out/.
 */
import { FULL_LANE_HARD_SEC, softDeadlineSec } from './soft-deadline';
import { createHash } from 'node:crypto';
import { HANG_EXIT, HANG_IDLE_SEC } from './vitest-hang-detect';
import { BESIDE_MAX_LOAD, FULL_HOLDER, SLOT_B, VIEW_SH } from './pc-lane-concurrency';
import { WAIT_SH, WAIT_UNIT_SH } from './pc-wait-line';

/** Header of health.csv (sampled every 30 s by job.sh; cores is nproc, constant per run). */
export const HEALTH_HEADER = 'ts,load1,memavail_mb,gpu_temp,gpu_util,cores';

/** One health.csv row (pure mirror of what job.sh appends; gpu is "temp,util" or ","). */
export function formatHealthRow(s: { ts: number; load1: number; memMb: number; gpu?: string; cores: number }): string {
  return `${String(s.ts)},${String(s.load1)},${String(s.memMb)},${s.gpu ?? ','},${String(s.cores)}`;
}

/** One-line summary of a health.csv for the run report; null when there are no samples. */
export function summarizeHealth(csv: string): string | null {
  const rows = csv.split('\n').slice(1).map((l) => l.trim().split(',')).filter((c) => c.length >= 6 && Number.isFinite(Number(c[1])));
  if (rows.length === 0) return null;
  const load = rows.map((c) => Number(c[1]));
  const mem = rows.map((c) => Number(c[2]));
  const cores = Number(rows[rows.length - 1]?.[5]);
  const avg = load.reduce((a, b) => a + b, 0) / load.length;
  return `health: ${String(rows.length)} samples, nproc ${String(cores)}, load1 avg ${avg.toFixed(1)} max ${String(Math.max(...load))}, min free RAM ${String(Math.min(...mem))} MB`;
}

export type LaneName = 'short' | 'full' | 'unit';

export interface Lane {
  /** Clone dir, relative to ~/tte-offload. */
  clone: string;
  /** Lock file, relative to ~/tte-offload. */
  lock: string;
  port: number;
  /** TMPDIR for browsers, relative to ~/tte-offload (wiped per job). */
  tmp: string;
  workers: number;
  waitSec: number;
  hardSec: number;
}

/** Full-lane Playwright workers and retries (owner 2026-12-20: nightly e2e to 30 min; 3 workers plus 1 retry on the PC; measured 2026-12-22 on the important tier: 15m36s on 3 workers against 17m56s on 4).
 * Measured 2026-12-20: the important tier took 10.9 min on 4 workers on the Mac, against 1.5-2.3 h on the PC's 1 worker. */
export const FULL_LANE_WORKERS = 3;
export const FULL_LANE_RETRIES = 1;

export const LANES: Record<LaneName, Lane> = {
  short: { clone: 'lanes/short/tamingTheElements', lock: 'locks/short.lock', port: 7970, tmp: 'tmp/short', workers: 1, waitSec: 45 * 60, hardSec: 40 * 60 },
  unit: { clone: 'lanes/unit/tamingTheElements', lock: 'locks/unit.lock', port: 7980, tmp: 'tmp/unit', workers: 1, waitSec: 10 * 60, hardSec: 25 * 60 },
  full: { clone: 'tamingTheElements', lock: 'locks/full.lock', port: 7960, tmp: 'tmp/full', workers: FULL_LANE_WORKERS, waitSec: 3 * 3600, hardSec: FULL_LANE_HARD_SEC },
};

/** 'e2e' (default): the command runs under browser-slot with the Playwright env. 'gate': the unit-lane gate, no browser. */
/** Minutes a unit.gate-pending marker keeps other unit jobs off unit.lock. */
export const PENDING_FRESH_MIN = 45;

export type JobKind = 'e2e' | 'gate';

/** The command a gate job runs (argv is ignored for kind 'gate'; one fixed, quoted-free line). */
/**
 * Gate jobs reap leftover `sh -c "sleep 1xxxxx; :"` processes (and their sleep) from the old wait-until leak
 * before the run: 100000-2200000 s sleeps that stay for days. Runs only while the lane lock is held.
 */
export const LEFTOVER_SLEEP_REAP = `# 5. Reap leftover long sleeps from the old wait-until leak (lane lock held).
pkill -f -- 'sleep [12][0-9]{5,6}; :$' 2>/dev/null
pkill -f -- '^sleep [12][0-9]{5,6}$' 2>/dev/null
:`;

export const GATE_COMMAND = 'env VITEST_MAX_WORKERS=4 TTE_CPU_SLOT_SKIP=1 corepack pnpm gate:commit --keep-going --full';

/** The cheap gate:fast job; same env as GATE_COMMAND. */
const GATE_FAST_COMMAND = 'env VITEST_MAX_WORKERS=4 TTE_CPU_SLOT_SKIP=1 corepack pnpm gate:fast';

/** gate:fast with an explicit `--base <sha>` (a 7-40 hex sha); falls back to HEAD~1 when the clone lacks that commit, so the detached checkout never diffs against nothing. */
export function gateFastCommand(base?: string): string {
  if (base === undefined) return GATE_FAST_COMMAND;
  if (!/^[0-9a-f]{7,40}$/.test(base)) throw new Error(`gate:fast base must be a hex sha, got ${JSON.stringify(base)}`);
  return `${GATE_FAST_COMMAND} --base "$(git cat-file -e ${base}^{commit} 2>/dev/null && echo ${base} || echo HEAD~1)"`;
}

export interface JobSpec {
  id: string;
  /** For kind 'gate': run gate:fast instead of gate:commit (default false). */
  fast?: boolean;
  /** For kind 'gate': run this exact command line (built by check-pc.ts from shellQuote'd words) instead of a gate. */
  checkCommand?: string;
  /** With `fast`: the sha gate:fast diffs against (the previous green sha); default HEAD~1. */
  fastBase?: string;
  lane: LaneName;
  /** Job kind (default 'e2e'). A 'gate' job needs lane 'unit' and renders no browser-slot/Playwright env. */
  kind?: JobKind;
  source: { sha: string; ref?: string; sha256?: string; bundle?: string };
  /** argv run under browser-slot inside the clone, e.g. ['corepack','pnpm','e2e','--','--grep','a b']. */
  command: readonly string[];
  /** Extra env for the command (keys must be identifiers). */
  env: Readonly<Record<string, string>>;
  /** Paths (relative to the clone) copied into out/fetch/ after the run. */
  fetch: readonly string[];
  /** Run the frame preflight (exit 96 on a stall). */
  preflight: boolean;
  /** Worker count for the lane guards and, with `direct`, the --workers flag (default: the lane's). */
  workers?: number;
  /** Seconds to wait for the lane lock before exit 95 (default: the lane's waitSec). */
  waitSec?: number;
  /** The hourly gate job: no load wait (RAM floor kept), marks unit.gate-pending while it waits for the lock. Unit lane only. */
  reserved?: boolean;
  /** git tree of the job source (snapshot write-tree or `<sha>^{tree}`); the job key hashes it instead of the commit sha. */
  tree?: string;
  /** The command is a direct `playwright test`: append reporter, trace, output and worker flags. */
  direct?: boolean;
}

/** POSIX single-quote one word. */
export function shellQuote(s: string): string {
  return `'${s.replace(/'/g, `'\\''`)}'`;
}

/** The one job-id shape every PC tool accepts (pc-job, pc-snapshot, pc-remote; also what ctl.sh's case pattern allows). */
export const JOB_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const OUT_FLAG = '--output=$OUT/test-results';


/** Shell lines that bring the commit into the lane clone (bundle verify or sha mode). */
function fetchSourceLines(source: JobSpec['source']): string[] {
  return source.ref
    ? [
        `if [ -f "$JOB/src.bundle" ]; then`,
        `  git bundle verify "$JOB/src.bundle" >/dev/null 2>&1 || { echo "bundle rejected (verify)"; fail 92; }`,
        `  [ "$(sha256sum "$JOB/src.bundle" | cut -d' ' -f1)" = ${shellQuote(source.sha256 ?? '')} ] || { echo "bundle rejected (sha256)"; fail 92; }`,
        `  git fetch -q "$JOB/src.bundle" +${shellQuote(source.ref)}:${shellQuote(source.ref)} || { echo "bundle rejected (fetch)"; fail 92; }`,
        `else echo "bundle missing"; fail 92; fi`,
      ]
    : [`# sha mode: the commit must already be on origin`];
}

/** Section 3 body: the gate or e2e environment exports, then the spec's own env lines. */
function envSection(spec: JobSpec, lane: Lane, gate: boolean, envLines: string[]): string {
  const { id, lane: laneName, source } = spec;
  return `${gate ? `rm -rf "$TMPDIR"; mkdir -p "$TMPDIR"
export TTE_RESULTS=$OUT
export TTE_JOB_ID=${shellQuote(id)} TTE_LANE=${shellQuote(laneName)} TTE_JOB_SHA=${shellQuote(source.sha)}
` : `unset DISPLAY WAYLAND_DISPLAY
export E2E_PORT=${lane.port} E2E_PAGES_PORT=${lane.port + 1}
rm -rf "$TMPDIR"; mkdir -p "$TMPDIR"
export TTE_RESULTS=$OUT
export PLAYWRIGHT_HTML_OPEN=never
${laneName === 'full' ? `export TTE_E2E_RETRIES=${FULL_LANE_RETRIES}\nexport TTE_E2E_GLOBAL_TIMEOUT_SEC=${String(softDeadlineSec(laneName, lane.hardSec))}\n` : ''}export PLAYWRIGHT_JSON_OUTPUT_FILE=$OUT/results.json
export PLAYWRIGHT_HTML_OUTPUT_DIR=$OUT/report PLAYWRIGHT_HTML_REPORT=$OUT/report
export TTE_JOB_ID=${shellQuote(id)} TTE_LANE=${shellQuote(laneName)} TTE_JOB_SHA=${shellQuote(source.sha)}
# The custom reporter only exists in newer checkouts; an older sha still runs with the stock ones.
R=list,json,html; [ -f tools/ci/e2e-reporter.ts ] && R="$R,./tools/ci/e2e-reporter.ts"
`}${envLines.join('\n')}`;
}

/** Section 5: the health sampler subshell; sets SAMPLER. */
function samplerSection(lane: Lane): string {
  return `# 5. Health sampler: every 30 s; kills the job group when MemAvailable stays under 1 GB twice.
CORES=$(nproc 2>/dev/null || echo 0)
echo "nproc=$CORES workers=${lane.workers} lane=${lane.clone} node=$(node -v 2>/dev/null) arch=$(uname -m)" > "$OUT/run-summary.txt"
echo "${HEALTH_HEADER}" > "$JOB/health.csv"
(
  low=0
  while sleep 30; do
    mem=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)
    gpu=$(nvidia-smi --query-gpu=temperature.gpu,utilization.gpu --format=csv,noheader,nounits 2>/dev/null | tr -d ' ' | head -1)
    echo "$(date +%s),$(cut -d' ' -f1 /proc/loadavg),$mem,\${gpu:-,},$CORES" >> "$JOB/health.csv"
    cp "$JOB/health.csv" "$OUT/health.csv" 2>/dev/null
    if [ "$mem" -lt 1024 ]; then low=$((low + 1)); else low=0; fi
    if [ "$low" -ge 2 ]; then touch "$JOB/killed-mem"; kill -TERM -- "-$PGID" 2>/dev/null; fi
  done
) &
SAMPLER=$!`;
}

/** Section 5b (gate jobs): the vitest teardown hang watchdog; sets WATCHDOG. Kills the job group early with exit ${HANG_EXIT} instead of waiting out the cap. */
function hangWatchdogSection(): string {
  return `# 5b. Hang watchdog (pc-gate-vitest-teardown-hang-watchdog): all test files reported, no output for ${HANG_IDLE_SEC} s, no Test Files summary.
(
  while sleep 15; do
    idle=$(( $(date +%s) - $(stat -c %Y "$OUT/output.log" 2>/dev/null || date +%s) ))
    [ "$idle" -ge ${HANG_IDLE_SEC} ] || continue
    if why=$(tail -n 400 "$OUT/output.log" | node_modules/.bin/tsx tools/ci/vitest-hang-watchdog.ts --idle "$idle" 2>/dev/null); then
      echo "$why (killing the stage early, exit ${HANG_EXIT}; process tree follows)"
      ps -eo pid,ppid,etimes,args --forest 2>/dev/null | grep -E 'vitest|node' | grep -v grep | head -30
      touch "$JOB/killed-hang"; kill -TERM -- "-$PGID" 2>/dev/null
    fi
  done
) &
WATCHDOG=$!`;
}

/** The start.sh text: detached by default, foreground with "fg". */
function renderStartSh(id: string): string {
  return `#!/bin/bash
# Starts job ${id}: detached by default (survives the ssh session), or in the foreground with "fg".
cd "$(dirname "$0")" || exit 3
mkdir -p out
if [ "\${1:-}" = fg ]; then
  bash job.sh 2>&1 | tee out/output.log
  exit "\${PIPESTATUS[0]}"
fi
setsid -f bash job.sh > out/output.log 2>&1 < /dev/null
echo started
`;
}

/**
 * Sort only the spec-file positionals of the args after `--`; `--opt value` pairs and `--opt=value` stay in order. A token is positional when it
 * does not start with `-` and does not follow an option without `=` (that is its value, unless it ends in `.spec.ts`: then the flag is boolean). Positionals fill their own slots, sorted.
 */
export function sortSpecArgs(args: readonly string[]): string[] {
  const slots: number[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string;
    if (a.startsWith('-')) {
      const next = args[i + 1];
      if (!a.includes('=') && next !== undefined && !next.startsWith('-') && !next.endsWith('.spec.ts')) i++; // its value
    } else slots.push(i);
  }
  const specs = slots.map((i) => args[i] as string).sort();
  const out = [...args];
  slots.forEach((i, k) => (out[i] = specs[k] as string));
  return out;
}

/**
 * Stable job key: sha256 of JSON [kind, lane, tree, runLine, env, workers]. Two jobs that run the same command on the same
 * tree share it whatever their id or snapshot commit; e2e spec args (after the first `--`) are sorted.
 */
export function jobKey(spec: JobSpec, runLine: string, workers: number): string {
  let line = runLine;
  if (spec.kind !== 'gate') {
    const at = spec.command.indexOf('--');
    const sorted = at < 0 ? [...spec.command] : [...spec.command.slice(0, at + 1), ...sortSpecArgs(spec.command.slice(at + 1))];
    line = sorted.map(shellQuote).join(' ');
  }
  const env = Object.entries(spec.env).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return createHash('sha256').update(JSON.stringify([spec.kind ?? 'e2e', spec.lane, spec.tree ?? spec.source.sha, line, env, workers])).digest('hex');
}

/** Render options. `concurrent` (pc-lane-concurrency-1220; callers pass `!lanesSerial()`): short/unit jobs run beside a full job and unit jobs may use slot b. Default: the old serial job.sh. */
export interface RenderOpts { concurrent?: boolean }

/** Concurrent unit lane (non-reserved): slot a unless the gate's pending marker reserves it, else slot b when tte_admit allows; polls every 15 s. */
function unitSlotLoop(id: string, waitSec: number): string {
  return `# Lock: unit slot a, or slot b (${SLOT_B.clone}) beside a busy slot a when tte_admit allows (pc-lane-concurrency-1220).
while :; do
  if [ -z "$(find "$PENDING" -mmin -${PENDING_FRESH_MIN} 2>/dev/null)" ] && tte_try unit-a >/dev/null; then
    exec 9>"$LOCK"; flock -n 9 && break
  fi
  if why=$(tte_try unit-b); then
    exec 9>"$BASE/${SLOT_B.lock}"
    if flock -n 9; then LOCK=$BASE/${SLOT_B.lock}; CLONE=$BASE/${SLOT_B.clone}; export TMPDIR=$BASE/${SLOT_B.tmp}; mkdir -p "$TMPDIR"; echo "unit slot b (beside $(tte_owner "$BASE/locks/unit.lock"))"; break; fi
  fi
  exec 9>&-
  tte_wait_unit "\${why:-n/a}" "$(find "$PENDING" -mmin -${PENDING_FRESH_MIN} 2>/dev/null)"
  [ $((SECONDS - T0)) -ge ${waitSec} ] && { echo "PC busy: lock wait timed out"; fail 95; }
  sleep 15
done
HOLDING=1
echo ${id} > "$LOCK.holder"`;
}

export function renderJob(spec: JobSpec, opts: RenderOpts = {}): { jobSh: string; startSh: string } {
  const { id, lane: laneName, source } = spec;
  if (!JOB_ID_RE.test(id)) throw new Error(`bad job id: ${id}`);
  for (const k of Object.keys(spec.env)) if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) throw new Error(`bad env key: ${k}`);
  const lane = LANES[laneName];
  const gate = spec.kind === 'gate';
  if (gate && laneName !== 'unit') throw new Error('gate jobs run in the unit lane');
  if (!gate && laneName === 'unit') throw new Error('the unit lane only runs gate jobs');
  const workers = spec.workers ?? lane.workers;
  const words = spec.command.map(shellQuote);
  if (spec.direct) {
    const flakeHunt = spec.command.some((w) => w.startsWith('--repeat-each')); // flake hunts keep a trace of every failing attempt
    words.push('"--reporter=$R"', shellQuote(flakeHunt ? '--trace=retain-on-failure' : '--trace=on-first-retry'), `"${OUT_FLAG}"`, shellQuote(`--workers=${workers}`));
  }
  const cmdLine = words.join(' ');
  const envLines = Object.entries(spec.env).map(([k, v]) => `export ${k}=${shellQuote(v)}`);
  const fetchLines = spec.fetch.map((p) => `  [ -e ${shellQuote(p)} ] && cp -R --parents ${shellQuote(p)} "$OUT/fetch/" 2>/dev/null`);
  const waitSec = spec.waitSec ?? lane.waitSec;
  if (!Number.isInteger(waitSec) || waitSec < 0) throw new Error(`bad waitSec: ${String(waitSec)}`);
  const minMemKb = `$(( (2048 + 1536 * ${workers}) * 1024 ))`;

  const reserved = spec.reserved === true;
  if (reserved && laneName !== 'unit') throw new Error('reserved jobs run in the unit lane');
  // Concurrent: short/unit jobs (never full, never the reserved gate) admit at BESIDE_MAX_LOAD and check the short/unit cap.
  const beside = opts.concurrent === true && !reserved && laneName !== 'full';
  const maxLoad = beside ? BESIDE_MAX_LOAD : 10;
  const unitSlots = beside && laneName === 'unit';
  const fetchSource = fetchSourceLines(source);
  const key = jobKey(spec, gate ? (spec.checkCommand ?? (spec.fast ? gateFastCommand(spec.fastBase) : GATE_COMMAND)) : cmdLine, workers);

  const jobSh = `#!/bin/bash
# PC ${gate ? 'gate' : 'e2e'} job ${id} (lane ${laneName}); generated by tools/ci/pc-job.ts. Runs on the PC inside WSL.
# tte-key: ${key}
set -uo pipefail
# Become a process group leader so cancel (kill -TERM -<pgid>) and the guards reach every child.
[ "\${TTE_JOB_LEADER:-}" = 1 ] || exec env TTE_JOB_LEADER=1 setsid -w bash "$0" "$@"
export NVM_DIR=$HOME/.nvm; . "$NVM_DIR/nvm.sh" >/dev/null 2>&1
BASE=$HOME/tte-offload
JOB=$BASE/jobs/${id}
CLONE=$BASE/${lane.clone}
LOCK=$BASE/${lane.lock}
OUT=$JOB/out
PGID=$$
PENDING=$BASE/locks/unit.gate-pending; PENDING_MINE=0
mkdir -p "$OUT/test-results" "$OUT/fetch" "$BASE/locks"
echo $$ > "$JOB/pgid"; cp "$JOB/pgid" "$JOB/pid"
T0=$SECONDS; TQ=0; TS=0; TR=0; SAMPLER=0; WATCHDOG=0; HOLDING=0
# The commit actually checked out in the lane clone (git rev-parse HEAD after the checkout); status.json carries it, or why it is unknown.
TESTED_SHA=""; SHA_REASON="job ended before the checkout"
${gate ? '' : 'export TTE_E2E_LOCAL=1\n'}export TMPDIR=$BASE/${lane.tmp}

status() { # state rc result
  local maxload; maxload=$(awk -F, 'NR>1 && $2>m {m=$2} END {print m+0}' "$JOB/health.csv" 2>/dev/null)
  printf '{"state":"%s","rc":%s,"result":"%s","queueSec":%s,"syncSec":%s,"runSec":%s,"maxLoad":%s,"sha":"%s","shaReason":"%s"}\\n' \\
    "$1" "$2" "$3" "$TQ" "$TS" "$TR" "\${maxload:-0}" "$TESTED_SHA" "$SHA_REASON" > "$JOB/status.json.tmp" && mv "$JOB/status.json.tmp" "$JOB/status.json"
}
finish() { # rc: record status, stop helpers, kill stray browsers and children
  local rc=$1 res=error
  trap - EXIT INT
  cp "$JOB/health.csv" "$OUT/health.csv" 2>/dev/null
  trap '' TERM
  [ "$SAMPLER" -gt 0 ] && kill "$SAMPLER" 2>/dev/null
  [ "$WATCHDOG" -gt 0 ] && kill "$WATCHDOG" 2>/dev/null
  [ -f "$JOB/killed-mem" ] && rc=93
  [ -f "$JOB/killed-hang" ] && rc=${HANG_EXIT}
  # Invariant: a green job always names the sha it tested; a green with none (the checkout never ran) is red, never an anonymous pass.
  [ "$rc" = 0 ] && [ -z "$TESTED_SHA" ] && { echo "job ended green without a tested sha"; rc=98; }
  case $rc in 0) res=ok ;; 1) res=fail ;; esac
  # Last line of the job log: a run that dies without a summary still says its exit, elapsed time, free RAM and disk.
  echo "job end rc=$rc after $((SECONDS - T0))s MemAvailable=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo 2>/dev/null)MB disk_free=$(df -Pk "$HOME" 2>/dev/null | awk 'NR==2 {print int($4/1048576)}')GB"
  [ "$PENDING_MINE" = 1 ] && rm -f "$PENDING"
${reserved ? `  [ "$HOLDING" = 1 ] && [ "$(cat "$BASE/${FULL_HOLDER}" 2>/dev/null)" = ${shellQuote(id)} ] && rm -f "$BASE/${FULL_HOLDER}"\n` : ''}  # Only the lane holder may clean the shared TMPDIR browsers: a queued waiter would kill the holder's Chromium.
  [ "$HOLDING" = 1 ] && pkill -f -- "--user-data-dir=$TMPDIR" 2>/dev/null
  status done "$rc" "$res"
  kill -TERM -- "-$PGID" 2>/dev/null
  exit "$rc"
}
fail() { finish "$1"; }
trap 'fail 143' TERM INT
trap 'finish $?' EXIT
status queued 0 pending
${WAIT_SH}
${beside ? `${VIEW_SH}\n` : ''}${unitSlots ? `${WAIT_UNIT_SH}\n` : ''}
# 1. Queue: the RAM${reserved ? '' : ', load'} guard${reserved ? '' : 's'} first (no lane lock held while waiting), then the lane lock, then disk.
mkdir -p "$(dirname "$LOCK")" "$TMPDIR"
GW=$SECONDS
${reserved ? `# Reserved (the hourly gate): no load wait, only the RAM floor.
while :; do
  mem=$(awk '/MemAvailable/ {print $2}' /proc/meminfo)
  if [ "$mem" -ge ${minMemKb} ] && flock -n "$BASE/locks/full.lock" true 2>/dev/null; then break; fi
  tte_blocked 0 0 "$mem" ${minMemKb} "full lane held"
  [ $((SECONDS - GW)) -gt 1200 ] && { echo "PC busy: MemAvailable $mem kB or full lane held"; fail 95; }
  sleep 15
done
touch "$PENDING"; PENDING_MINE=1` : `while :; do
  load=$(cut -d. -f1 /proc/loadavg)
  mem=$(awk '/MemAvailable/ {print $2}' /proc/meminfo)
  if [ "$load" -le ${maxLoad} ] && [ "$mem" -ge ${minMemKb} ]${beside && laneName === 'short' ? ' && why=$(tte_try short)' : ''}; then break; fi
  tte_blocked "$load" ${maxLoad} "$mem" ${minMemKb} "\${why:-}"
  [ $((SECONDS - GW)) -gt 1200 ] && { echo "PC busy: load $load, MemAvailable $mem kB"; fail 95; }
  sleep 15
done
${unitSlots ? unitSlotLoop(id, waitSec) : laneName === 'unit' ? `# A fresh gate-pending marker means the reserved gate job waits for this lane: do not take the lock ahead of it.
while [ -n "$(find "$PENDING" -mmin -${PENDING_FRESH_MIN} 2>/dev/null)" ]; do
  echo "unit lane reserved for the gate job"
  [ $((SECONDS - T0)) -ge ${waitSec} ] && { echo "PC busy: gate job has the lane reserved"; fail 95; }
  sleep 15
done` : ':'}`}
${unitSlots ? '' : `exec 9>"$LOCK"
until flock -w ${Math.min(60, waitSec)} 9; do
  echo "queued behind $(tte_owner "$LOCK")"
  [ $((SECONDS - T0)) -ge ${waitSec} ] && { echo "PC busy: lock wait timed out"; fail 95; }
  ${reserved ? 'touch "$PENDING"' : ':'}
done
HOLDING=1
echo ${id} > "$LOCK.holder"
`}${reserved ? `rm -f "$PENDING"; PENDING_MINE=0\necho ${id} > "$BASE/${FULL_HOLDER}"\n` : ''}echo "lane acquired after $((SECONDS - T0)) s"
[ "$(df -Pk "$HOME" | awk 'NR==2 {print $4}')" -ge 10485760 ] || { echo "PC disk under 10 GB free"; fail 97; }
TQ=$((SECONDS - T0)); T1=$SECONDS; status syncing 0 pending

# 2. Sync the source into the lane clone.
cd "$CLONE" || { echo "lane clone missing: ${lane.clone}"; fail 97; }
git fetch -q origin
${fetchSource.join('\n')}
git checkout -q --detach ${shellQuote(source.sha)} || { SHA_REASON="commit unknown on the PC"; echo "commit unknown on the PC"; fail 98; }
TESTED_SHA=$(git rev-parse HEAD 2>/dev/null); if [ -n "$TESTED_SHA" ]; then SHA_REASON=""; else SHA_REASON="git rev-parse HEAD failed after checkout"; fi
echo "tested sha: \${TESTED_SHA:-unknown ($SHA_REASON)}"
${source.ref ? `git update-ref -d ${shellQuote(source.ref)} 2>/dev/null` : ':'}
git clean -fdq -e node_modules
# Pin Node to the checked-out .nvmrc (exit 99 when that version is not installed on the PC).
if [ -f .nvmrc ]; then nvm use >/dev/null 2>&1 || { echo "node $(cat .nvmrc) from .nvmrc is not installed on the PC (nvm install it)"; fail 99; }; fi
corepack pnpm install --frozen-lockfile >/dev/null 2>&1 || { echo "pnpm install failed"; fail 99; }
${gate ? ':' : 'corepack pnpm exec playwright install chromium >/dev/null 2>&1 || echo "WARN pc-job: playwright install exit $?"'}
TS=$((SECONDS - T1))

# 3. Environment (the PC-safe one) and per-lane temp.
${envSection(spec, lane, gate, envLines)}

# 4. Frame preflight: a compositor stall is an error, not a test failure.
${spec.preflight && !gate ? `if [ -f tools/dev/pc-frame-check.cjs ]; then
  mkdir -p "$BASE/state"
  if node tools/dev/pc-frame-check.cjs; then touch "$BASE/state/frames-ok"; else touch "$BASE/state/frames-stall"; echo "ERROR: PC compositor is not producing frames (preflight)"; fail 96; fi
fi` : ':'}

${gate ? LEFTOVER_SLEEP_REAP : ':'}

${samplerSection(lane)}

${gate ? hangWatchdogSection() : ':'}

# 6. Run.
status running 0 pending
T2=$SECONDS
timeout -k 30 ${lane.hardSec} ${gate ? (spec.checkCommand ?? (spec.fast ? gateFastCommand(spec.fastBase) : GATE_COMMAND)) : `corepack pnpm exec tsx tools/ci/browser-slot.ts -- ${cmdLine}`}
RC=$?
TR=$((SECONDS - T2))
{
${fetchLines.length > 0 ? fetchLines.join('\n') : '  :'}
} || echo "WARN pc-job: result fetch exit $?"
finish "$RC"
`;

  const startSh = renderStartSh(id);
  return { jobSh, startSh };
}
