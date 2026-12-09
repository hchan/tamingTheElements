import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };
import { afterEach, describe, expect, it } from 'vitest';
import { pendingStatus } from '../../tools/ci/nightly-status';
import { claimAgeText, lockVerdict, SIM_CLAIM_MAX_MS, EXIT_SIM_BUSY } from '../../tools/ci/pool-check';
import { nightlyLine, sloText, pcOverdueText, abandonedClaims, cpuSlotText, mergeRunnerText, overtimeSimClaims, flakeBlock, coordDir, formatLive, formatQueue, formatReady, orphanRows, parseLive, parseQueue, parseReady, readCoord, showCoord, writeCoord, type LiveRow, type QueueRow, type ReadyRow } from '../../tools/ci/coord-state';

const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });
const tmp = (): string => { const d = mkdtempSync(join(scratchRoot(), 'tte-coord-')); dirs.push(d); return d; };
/** showCoord without real-machine reads: the default unfinished-builders block runs a status check in every real linked worktree (minutes under load) and the flake ledger defaults to the real one. */
const show = (common: string, nowMs = Date.now(), ledger = join(common, 'none-ledger.json')): string => showCoord(common, nowMs, ledger, () => '(none)');

const q: QueueRow[] = [
  { done: false, branch: 'wt-a', id: 'S16', risk: 'normal', wt: '/w/a', head: 'abc123', gate: 'fast', added: '2026-11-27T10:00:00Z' },
  { done: true, branch: 'wt-b', id: 'S17', risk: 'core', wt: '/w/b', head: 'def456', gate: 'none', added: '2026-11-27T11:00:00Z', merged: '999aaa' },
];
const l: LiveRow[] = [{ agent: 'a1', worktree: '/w/a', port: '4101', idea: 'x.md', model: 'sonnet', started: '2026-11-27T10:00:00Z', lastOutput: '2026-11-27T10:05:00Z', state: 'running' }];
const r: ReadyRow[] = [{ slug: 'camera-zoom', size: 'M', files: ['a.ts', 'b.ts'], shared: ['package.json'], sim: true, probe: ['cameraZoom'] }, { slug: 'x', size: 'S', files: [], shared: [], sim: false, probe: [] }];

describe('coord-state', () => {
  it('round-trips queue, live and ready', () => {
    expect(parseQueue(formatQueue(q))).toEqual(q);
    expect(parseLive(formatLive(l))).toEqual(l);
    expect(parseReady(formatReady(r))).toEqual(r);
  });
  it('tolerates junk and empty text', () => {
    expect(parseQueue('hello\n\n- not a row\n')).toEqual([]);
    expect(parseLive('')).toEqual([]);
    expect(parseReady('# title\n- k:v | size:S\n')).toEqual([]);
  });
  it('flags live rows with last output older than 15 minutes as orphans', () => {
    const now = Date.parse('2026-11-27T10:10:00Z');
    expect(orphanRows(l, now)).toEqual([]);
    expect(orphanRows(l, now + 20 * 60_000)).toEqual(l);
  });
  it('flags old claims with no live agent or a quiet one', () => {
    const now = Date.parse('2026-11-27T10:30:00Z');
    const c = (slug: string, since: number) => ({ slug, worktree: '/w', since });
    const old = now - 20 * 60_000;
    const live: LiveRow[] = [{ ...l[0] as LiveRow, idea: 'quiet.md', lastOutput: '2026-11-27T10:00:00Z' }, { ...l[0] as LiveRow, idea: 'busy.md', lastOutput: '2026-11-27T10:29:00Z' }];
    const got = abandonedClaims([c('quiet', old), c('busy', old), c('ghost', old), c('fresh', now - 60_000)], live, now);
    expect(got.map((g) => g.slug)).toEqual(['quiet', 'ghost']);
  });
  it('flags a sim claim past SIM_CLAIM_MAX_MS and exit 12 shows holder and age', () => {
    const now = 10 * 3600_000;
    const sim = (age: number) => ({ key: 'sim', slug: 'slowpoke', worktree: '/w', since: now - age });
    expect(overtimeSimClaims([sim(SIM_CLAIM_MAX_MS - 1)], now)).toEqual([]);
    const over = overtimeSimClaims([sim(SIM_CLAIM_MAX_MS + 60_000), { key: 'x.ts', slug: 'o', worktree: '/w', since: 0 }], now);
    expect(over.map((o) => o.slug)).toEqual(['slowpoke']);
    expect(over[0]?.reason).toContain('limit');
    const v = lockVerdict({ slug: 'other', files: [], shared: [], sim: true }, new Map([['sim', sim(SIM_CLAIM_MAX_MS + 60_000)]]), now);
    expect(v.code).toBe(EXIT_SIM_BUSY);
    expect(v.busy).toContain('slowpoke');
    expect(v.busy).toContain(claimAgeText(SIM_CLAIM_MAX_MS + 60_000));
    expect(v.busy).toContain('over the');
  });
  it('writes atomically (no tmp left) and shows all files plus the gate status', () => {
    const common = tmp();
    const dir = coordDir(common);
    writeCoord(dir, 'queue.md', formatQueue(q));
    writeCoord(dir, 'queue.md', formatQueue(q.slice(0, 1)));
    expect(readdirSync(dir)).toEqual(['queue.md']);
    expect(parseQueue(readCoord(dir, 'queue.md'))).toEqual(q.slice(0, 1));
    expect(readCoord(dir, 'live.md')).toBe('');
    const out = show(common);
    expect(out).toContain('== queue.md ==');
    expect(out).toContain('wt-a');
    expect(out).toContain('== ready.md ==\n(empty)');
    expect(out).toContain('== pc-gate-status ==\n(none)');
    expect(out).toContain('== abandoned claims ==\n(none)');
  });
});

describe('coord:show nightly line', () => {
  const sha = 'a'.repeat(40);
  const write = (common: string, f: string, v: unknown): void => { mkdirSync(join(common, 'tte-gate'), { recursive: true }); writeFileSync(join(common, 'tte-gate', f), JSON.stringify(v)); };
  const st = (state: 'pass' | 'red'): unknown => ({ ...pendingStatus(sha, 'raw-1', 't'), state, finishedAt: 't', reason: '' });
  it('says NOT PUSHED with the reason when the night ended without a push', () => {
    const common = tmp();
    write(common, 'nightly-status.json', st('red'));
    write(common, 'nightly-fix-status.json', { schema: 1, sha, state: 'unfixed', pushed: false, blockers: ['claude failed (exit 1)'] });
    expect(show(common)).toContain(`== nightly ==\nNOT PUSHED: claude failed (exit 1) (${sha.slice(0, 7)})`);
  });
  it('says pushed, not NOT PUSHED, after a push; and has no status line content without a status', () => {
    const common = tmp();
    write(common, 'nightly-status.json', st('pass'));
    write(common, 'nightly-push-status.json', { schema: 1, sha, pushed: true, blockers: [] });
    expect(show(common)).toContain(`pushed ${sha.slice(0, 7)} to origin/main`);
    expect(show(tmp())).toContain('== nightly ==\n(no nightly status)');
  });
});

describe('coord:show nightly line after a push', () => {
  const wt = (): string => mkdtempSync(join(process.cwd(), '.scratch/stale-push-alarm-'));
  it('says pushed since (status stale) when origin/main descends from the status sha', () => {
    const repo = wt();
    try {
      const g = (...a: string[]): string => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8' }).trim();
      g('init', '-q', '-b', 'main');
      g('commit', '-q', '--allow-empty', '-m', 'one');
      const first = g('rev-parse', 'HEAD');
      g('commit', '-q', '--allow-empty', '-m', 'two');
      g('update-ref', 'refs/remotes/origin/main', 'HEAD');
      const common = join(repo, '.git');
      mkdirSync(join(common, 'tte-gate'), { recursive: true });
      writeFileSync(join(common, 'tte-gate/nightly-status.json'), JSON.stringify({ ...pendingStatus(first, 'raw-1', '2020-01-01T00:00:00Z'), state: 'red', finishedAt: '2099-01-01T00:00:00Z', reason: '' }));
      writeFileSync(join(common, 'tte-gate/nightly-fix-status.json'), JSON.stringify({ schema: 1, sha: first, state: 'unfixed', pushed: false, blockers: ['claude failed (exit 1)'] }));
      const out = show(common);
      expect(out).toContain('pushed since');
      expect(out).toContain('status stale');
      expect(out).toContain('was red');
      expect(out).not.toMatch(/== nightly ==\nNOT PUSHED/);
    } finally { rmSync(repo, { recursive: true, force: true }); }
  });
});

describe('flake block', () => {
  const e = (runs: number, passes: number, lastRun: string) => ({ runs, passes, lastRun, p90Ms: 1 });
  it('prints the three lowest pass rates in order', () => {
    const out = flakeBlock({ 'a.spec.ts: x': e(10, 9, '2026-11-01T00:00:00Z'), 'b.spec.ts: x': e(10, 5, '2026-11-02T00:00:00Z'), 'c.spec.ts: x': e(4, 1, '2026-11-03T00:00:00Z'), 'd.spec.ts: x': e(10, 1, '2026-11-04T00:00:00Z') });
    expect(out.split('\n')).toEqual(['d.spec.ts  1/10  2026-11-04', 'c.spec.ts  1/4  2026-11-03', 'b.spec.ts  5/10  2026-11-02']);
  });
  it('says no flake data for an empty or missing ledger', () => {
    expect(flakeBlock({})).toBe('no flake data');
    const d = tmp();
    expect(show(d, Date.now(), join(d, 'none.json'))).toContain('== flake ==\nno flake data');
  });
});

describe('coord:show cpu-slot block', () => {
  const lock = (root: string, name: string, pid: number, cwd: string, startedAt: number): void => {
    mkdirSync(join(root, `${name}.lock`), { recursive: true });
    writeFileSync(join(root, `${name}.lock`, 'owner.json'), JSON.stringify({ pid, startedAt, cwd, cmd: 'gate' }));
  };
  it('lists live holders and waiters with slug and age, skips dead pids', () => {
    const common = tmp();
    const root = join(common, 'tte-cpu-slots');
    const now = 10_000_000;
    lock(root, 'cpu-slot-1', process.pid, '/w/agent-aaa', now - 5 * 60_000);
    lock(root, 'cpu-slot-2', 999_999_999, '/w/dead', now - 60_000);
    lock(root, `cpu-wait-${String(process.pid)}`, process.pid, '/w/agent-bbb', now - 2 * 60_000);
    expect(cpuSlotText(common, now)).toBe(`holders 1, waiting 1\n  held: cpu-slot-1 agent-aaa 5m\n  wait: cpu-wait-${String(process.pid)} agent-bbb 2m`);
    expect(show(common, now)).toMatch(/== cpu-slot ==\nload1 [\d.]+, cpu-slot queue depth 1 \(cap 4\)\nholders 1, waiting 1/);
  });
  it('reports zero when there is no lock root', () => {
    expect(cpuSlotText(tmp(), 1)).toBe('holders 0, waiting 0');
  });
});

describe('coord:show merge runner block', () => {
  const mlock = (common: string, pid: number, cmd: string, startedAt: number): void => {
    const d = join(common, 'tte-locks', 'merge.lock');
    mkdirSync(d, { recursive: true });
    writeFileSync(join(d, 'owner.json'), JSON.stringify({ pid, startedAt, cwd: '/w', cmd }));
  };
  const queued = (common: string): void => {
    const row = (branch: string, done: boolean): QueueRow => ({ done, branch, id: branch, risk: 'normal', wt: '/w', head: 'h', gate: 'none', added: 'x', ...(done ? { merged: 's' } : {}) });
    writeCoord(coordDir(common), 'queue.md', formatQueue([row('br-a', false), row('br-done', true), row('br-b', false)]));
  };
  it('names the branch holding the merge lock, its age and the queued branches', () => {
    const common = tmp();
    const now = 10_000_000;
    mlock(common, process.pid, 'merge:queue br-now', now - 185_000);
    queued(common);
    expect(mergeRunnerText(common, now)).toBe(`merging: br-now (pid ${String(process.pid)}, held 3m05s)\nqueued: br-a, br-b`);
    expect(show(common, now)).toContain('== merge runner ==\nmerging: br-now');
  });
  it('reports idle when the lock is absent or its pid is dead', () => {
    const common = tmp();
    expect(mergeRunnerText(common, 1)).toBe('merging: (none)\nqueued: (none)');
    mlock(common, 999_999_999, 'merge:queue br-dead', 0);
    expect(mergeRunnerText(common, 1)).toBe('merging: (none)\nqueued: (none)');
  });
  it('reports an unreadable lock instead of idle', () => {
    const common = tmp();
    const d = join(common, 'tte-locks', 'merge.lock');
    mkdirSync(d, { recursive: true });
    writeFileSync(join(d, 'owner.json'), '{not json');
    expect(mergeRunnerText(common, 1)).toBe('merging: (lock unreadable)\nqueued: (none)');
  });
  it('shows a non-queue lock holder by its command', () => {
    const common = tmp();
    mlock(common, process.pid, 'nightly-fix integrateMain', 1000);
    expect(mergeRunnerText(common, 2000)).toContain(`merging: nightly-fix integrateMain (pid ${String(process.pid)}, held 1s)`);
  });
});

describe('coord:show slo section', () => {
  it('prints non-ok findings from slo-status.json', () => {
    const common = tmp();
    mkdirSync(join(common, 'tte-gate'), { recursive: true });
    writeFileSync(join(common, 'tte-gate', 'slo-status.json'), JSON.stringify({ at: 'x', findings: [{ stage: 'gate', missed: 2, level: 'breach', cause: 'no verdict', next: 'pnpm pc:gate tick' }] }));
    expect(show(common)).toContain('== slo ==\nSLO BREACH gate x2: no verdict; next: pnpm pc:gate tick');
    expect(sloText(tmp())).toContain('no slo status');
  });
});

describe('coord show: redmain and unreadable state files', () => {
  it('prints redmain state and flags corrupt flake and nightly files as UNREADABLE', () => {
    const common = tmp();
    mkdirSync(join(common, 'tte-gate'), { recursive: true });
    const ledger = join(common, 'flake.json');
    writeFileSync(ledger, '{not json');
    writeFileSync(join(common, 'tte-gate', 'nightly-status.json'), '{not json');
    writeFileSync(join(common, 'tte-gate', 'redmain-status.json'), JSON.stringify({ schema: 1, state: 'needs-human', tested: 'abcdef1234567', rounds: 3, reason: 'fixer failed', updatedAt: '2026-12-01T10:00:00Z' }));
    const out = show(common, Date.parse('2026-12-01T10:30:00Z'), ledger);
    expect(out.match(/UNREADABLE/g)).toHaveLength(2);
    expect(out).toContain('== redmain ==\nneeds-human tested abcdef1 rounds 3: fixer failed (updated 30m ago)');
  });
  it('keeps the missing-file texts and flags a corrupt redmain file', () => {
    const d = tmp();
    const out = show(d, Date.now(), join(d, 'none.json'));
    expect(out).toContain('== redmain ==\n(none)');
    expect(out).not.toContain('UNREADABLE');
    mkdirSync(join(d, 'tte-gate'), { recursive: true });
    writeFileSync(join(d, 'tte-gate', 'redmain-status.json'), 'oops');
    expect(show(d, Date.now(), join(d, 'none.json'))).toContain('== redmain ==\nUNREADABLE');
  });
});

describe('nightlyLine with a corrupt or missing nightly-status.json', () => {
  it('names the corrupt file as UNREADABLE and keeps the missing-file text', () => {
    mkdirSync(join(scratchRoot(), 'coord-state-readjson-corrupt-visible'), { recursive: true });
    const common = mkdtempSync(join(scratchRoot(), 'coord-state-readjson-corrupt-visible', 'nl-'));
    dirs.push(common);
    expect(nightlyLine(common, Date.now())).toBe('(no nightly status)');
    mkdirSync(join(common, 'tte-gate'), { recursive: true });
    writeFileSync(join(common, 'tte-gate', 'nightly-status.json'), '{not json');
    const out = nightlyLine(common, Date.now());
    expect(out).toContain('UNREADABLE');
    expect(out).toContain('nightly-status.json');
  });
});

describe('coord:show pc channel with unknown main time', () => {
  it('never prints (on time) when git log fails', () => {
    const common = tmp();
    expect(pcOverdueText(common, 1_000_000)).toContain('(main time unknown: gate overdue rule skipped)');
    expect(pcOverdueText(common, 1_000_000)).not.toBe('(on time)');
  });
});
