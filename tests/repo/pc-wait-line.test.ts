import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderJob, type JobSpec } from '../../tools/ci/pc-job';

// pc-wait-line-names-real-holder-1229: run job.sh's own queue section with a fake flock, load and RAM.
const base = { command: ['x'] as string[], env: {}, fetch: [] as string[], preflight: false, source: { sha: 'a'.repeat(40) } };
const unit: JobSpec = { ...base, id: 'me', lane: 'unit', kind: 'gate', command: [] };
const gate: JobSpec = { ...unit, reserved: true, waitSec: 2400 };
const short: JobSpec = { ...base, id: 'me', lane: 'short' };
const full: JobSpec = { ...base, id: 'me', lane: 'full' };

interface World {
  /** Lock names (under locks/) that are held at the start. */
  held?: string[];
  /** Lock name to the job id in its holder file. */
  holders?: Record<string, string>;
  /** Job ids whose status.json says done. */
  done?: string[];
  load?: number;
  memKb?: number;
  pending?: boolean;
}

/** Runs the queue section; the first sleep (or blocking flock) frees every lock and resets load, RAM and the marker. */
function queue(spec: JobSpec, concurrent: boolean, w: World): string {
  mkdirSync('.scratch', { recursive: true });
  const dir = resolve(mkdtempSync(join('.scratch', 'pcwait-')));
  try {
    const { jobSh } = renderJob(spec, { concurrent });
    const section = jobSh.slice(jobSh.indexOf('status queued 0 pending'), jobSh.indexOf('TQ=$((SECONDS - T0))'));
    const put = (p: string, text: string): void => {
      mkdirSync(dirname(join(dir, p)), { recursive: true });
      writeFileSync(join(dir, p), text);
    };
    mkdirSync(join(dir, 'locks'));
    for (const l of w.held ?? []) put(`locks/${l}.held`, '');
    for (const [l, id] of Object.entries(w.holders ?? {})) put(`locks/${l}.holder`, `${id}\n`);
    for (const id of w.done ?? []) put(`jobs/${id}/status.json`, '{"state":"done","rc":0}\n');
    if (w.pending) put('locks/unit.gate-pending', '');
    const lock = `locks/${spec.lane === 'unit' ? 'unit' : spec.lane}.lock`;
    const script = `set -uo pipefail
BASE='${dir}'; JOB=$BASE/jobs/me; LOCK=$BASE/${lock}; TMPDIR=$BASE/tmp; PENDING=$BASE/locks/unit.gate-pending
PENDING_MINE=0; HOLDING=0; T0=$SECONDS; L=${String(w.load ?? 1)}; M=${String(w.memKb ?? 64_000_000)}; N=0
status() { :; }
fail() { echo "fail $1"; exit "$1"; }
tick() { N=$((N + 1)); [ "$N" -le 3 ] || { echo stuck; exit 9; }; rm -f "$BASE"/locks/*.held "$PENDING"; L=1; M=64000000; }
sleep() { tick; }
flock() {
  case "$1" in
    -n) if [ "$2" = 9 ]; then [ ! -e "$LOCK.held" ]; else [ ! -e "$2.held" ]; fi ;;
    -w) [ -e "$LOCK.held" ] || return 0; if [ "\${W:-}" = 1 ]; then tick; else W=1; return 1; fi ;; # still held when the first wait gives up
  esac
}
cut() { case "$*" in */proc/loadavg*) echo "$L" ;; *) command cut "$@" ;; esac; }
awk() { case "$*" in *'int($2/1024)'*) echo $((M / 1024)) ;; *MemAvailable*) echo "$M" ;; *) command awk "$@" ;; esac; }
df() { printf 'h\\nfs 1 1 99999999 1%% /\\n'; }
${section}`;
    const r = spawnSync('bash', ['-c', script], { encoding: 'utf8', timeout: 60_000 });
    expect(r.stderr).toBe('');
    expect(r.status, r.stdout).toBe(0);
    return r.stdout;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('pc-job wait line names the real blocker', () => {
  const stale: World = { holders: { 'unit.lock': 'ended-unit', 'full.lock': 'weekly-full' }, held: ['full.lock'], done: ['ended-unit'] };

  it('names the full-lane holder, not the ended unit job, when the full lane is the reason', () => {
    const out = queue(unit, true, stale);
    expect(out).toContain('queued behind weekly-full (full lane held)');
    expect(out).not.toContain('ended-unit');
  });
  it('names the full-lane holder for a short job and for the reserved gate', () => {
    for (const out of [queue(short, true, stale), queue(gate, true, stale)]) expect(out).toContain('queued behind weekly-full (full lane held)');
  });
  it('never names an ended holder: a lock taken without writing the holder file is unnamed', () => {
    const out = queue(unit, true, { held: ['full.lock'], holders: { 'full.lock': 'old-full' }, done: ['old-full'] });
    expect(out).toContain('queued behind an unnamed holder (full lane held)');
    expect(out).not.toContain('old-full');
  });
  it('serial, short and full lanes name the live holder and never an ended one', () => {
    for (const [spec, lock] of [[unit, 'unit.lock'], [short, 'short.lock'], [full, 'full.lock']] as const) {
      expect(queue(spec, false, { held: [lock], holders: { [lock]: 'live-job' } })).toContain('queued behind live-job\n');
      const out = queue(spec, false, { held: [lock], holders: { [lock]: 'ended-job' }, done: ['ended-job'] });
      expect(out).toContain('queued behind an unnamed holder\n');
      expect(out).not.toContain('ended-job');
    }
  });
  it('a concurrent unit job behind two busy slots names the live slot a holder', () => {
    const out = queue(unit, true, { held: ['unit.lock', 'unit-b.lock'], holders: { 'unit.lock': 'live-unit' } });
    expect(out).toContain('queued behind live-unit (slot b: ');
  });
  it('says the gate reserved slot a when its lock is free, and names no ended job', () => {
    const out = queue(unit, true, { pending: true, holders: { 'unit.lock': 'ended-unit' }, done: ['ended-unit'] });
    expect(out).toContain('waiting: unit lane reserved for the gate job');
    expect(out).not.toContain('ended-unit');
  });
  it('gives the load figure when load is the reason', () => {
    expect(queue(short, false, { load: 30 })).toContain('waiting: load 30 > 10\n');
    expect(queue(short, true, { load: 30 })).toContain('waiting: load 30 > 16\n');
  });
  it('gives the memory figure when RAM is the reason', () => {
    for (const out of [queue(full, false, { memKb: 1000 }), queue(gate, true, { memKb: 1000 })]) expect(out).toMatch(/^waiting: MemAvailable 1000 kB < \d+ kB$/m);
  });
});

describe('pc-job lane acquired line', () => {
  it('is printed once on every lane path, waited or not', () => {
    for (const [spec, concurrent] of [[unit, true], [unit, false], [gate, true], [short, true], [short, false], [full, false]] as const) {
      for (const w of [{}, { held: ['full.lock'] }]) expect(queue(spec, concurrent, w).match(/^lane acquired after \d+ s$/gm)).toHaveLength(1);
    }
  });
});
