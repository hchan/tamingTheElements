import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { awakeSpans, logLine, realDeps, snapshot, tick, type Deps } from '../../tools/ci/detect-tick';
import { openKeys, readInbox } from '../../tools/ci/red-inbox';
import { inboxLines } from '../../tools/ci/red-inbox-cli';

const MIN = 60_000;
const NOW = Date.parse('2026-12-01T14:00:00Z'); // 15:00 local at +60
const iso = (t: number): string => new Date(t).toISOString();
const LABELS = ['dev.tte.pc-gate-tick', 'dev.tte.nightly-e2e-watch', 'dev.tte.redmain-fix-tick', 'dev.tte.disk-guard'];

/** Detector ran every 5 min for the last `hours` hours. */
const steady = (hours: number, from = NOW): string[] => Array.from({ length: hours * 12 }, (_, i) => iso(from - (hours * 12 - i) * 5 * MIN));

function fake(all: Partial<Omit<Deps, 'now'>> & { runs?: string[]; now?: number; beatAt?: Record<string, number> } = {}): Deps & { stored: string[][] } {
  const { runs, now: nowMs, beatAt: beats, ...over } = all;
  const stored: string[][] = [];
  const now = nowMs ?? NOW;
  const beatAt = beats ?? {};
  return {
    stored,
    now: () => new Date(now),
    tzOffsetMin: () => 60,
    launchctlLabels: () => LABELS,
    beat: (l) => ({ at: iso(beatAt[l] ?? now - 3 * MIN), exit: 0 }),
    readRuns: () => runs ?? steady(2, now),
    writeRuns: (r) => { stored.push(r); },
    ledger: () => [{ sha: 'c1', kind: 'gate', verdict: 'ok', finishedAt: iso(now - 4 * 60 * MIN) }],
    commits: () => [{ sha: 'c1', at: iso(now - 5 * 60 * MIN) }],
    readStatus: (n) => (n === 'nightly-status.json' ? { state: 'pass', finishedAt: iso(now - 12 * 60 * MIN) } : null),
    origin: () => ({ sha: 'c1', at: iso(now - 11 * 60 * MIN) }),
    localAhead: () => 0,
    ...over,
  };
}

const inbox = (): string => join(mkdtempSync(join(process.cwd(), '.scratch', 'inbox-')), 'red-inbox.jsonl');

describe('detect-tick', () => {
  it('a healthy snapshot writes nothing', () => {
    const f = inbox();
    expect(tick(fake(), f).red).toEqual([]);
    expect(readInbox(f)).toEqual([]);
  });

  it('a stale beat gives exactly one inbox row, and a second run adds nothing', () => {
    const f = inbox();
    const beatAt = { 'dev.tte.pc-gate-tick': NOW - 90 * MIN };
    const r1 = tick(fake({ beatAt }), f);
    expect(r1.red).toEqual(['job-stale:dev.tte.pc-gate-tick']);
    expect(readInbox(f)).toHaveLength(1);
    const r2 = tick(fake({ beatAt, now: NOW + 5 * MIN, runs: steady(2, NOW + 5 * MIN) }), f);
    expect(r2.opened).toEqual([]);
    expect(readInbox(f)).toHaveLength(1);
    expect(inboxLines(openKeys(f))).toHaveLength(1);
  });

  it('a key that clears gets a closed row', () => {
    const f = inbox();
    tick(fake({ beatAt: { 'dev.tte.pc-gate-tick': NOW - 90 * MIN } }), f);
    const r = tick(fake(), f);
    expect(r.closed).toEqual(['job-stale:dev.tte.pc-gate-tick']);
    const rows = readInbox(f);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ key: 'job-stale:dev.tte.pc-gate-tick', by: 'detect-tick' });
    expect(openKeys(f)).toEqual([]);
  });

  it('a corrupt beat file gets its own input-missing key, not job-stale', () => {
    const f = inbox();
    const l = 'dev.tte.pc-gate-tick';
    const r = tick(fake({ beat: (x) => (x === l ? 'corrupt' : { at: iso(NOW - 3 * MIN), exit: 0 }) }), f);
    expect(r.red).toEqual([`input-missing:beat:${l}`]);
    expect(openKeys(f).map((x) => x.key)).toEqual([`input-missing:beat:${l}`]);
  });

  it('a beat that never ran stays job-stale', () => {
    const f = inbox();
    const l = 'dev.tte.pc-gate-tick';
    const r = tick(fake({ beat: (x) => (x === l ? null : { at: iso(NOW - 3 * MIN), exit: 0 }) }), f);
    expect(r.red).toEqual([`job-stale:${l}`]);
  });

  it('a missing ledger gives input-missing', () => {
    const f = inbox();
    const r = tick(fake({ ledger: () => null }), f);
    expect(r.red).toEqual(['input-missing:gates']);
    expect(openKeys(f).map((x) => x.key)).toEqual(['input-missing:gates']);
  });

  it('detector runs 2 h apart count as asleep, so there is no job-stale', () => {
    const f = inbox();
    const runs = [...steady(1, NOW - 2 * 60 * MIN)]; // ran until 2 h ago, then the Mac slept
    const beatAt = { 'dev.tte.pc-gate-tick': NOW - 2 * 60 * MIN - 10 * MIN };
    expect(awakeSpans([...runs, iso(NOW)])).toHaveLength(2);
    expect(tick(fake({ runs, beatAt }), f).red).toEqual([]);
  });

  it('a corrupt run store is input-missing:awake and is not rewritten', () => {
    const d = fake({ readRuns: () => null });
    expect(snapshot(d).awake).toBeUndefined();
    expect(d.stored).toEqual([]);
  });

  it('writes its own run time to the store', () => {
    const d = fake();
    snapshot(d);
    expect(d.stored[0]?.at(-1)).toBe(iso(NOW));
    expect(readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf8')).toContain('"detect:tick"');
  });
});

describe('detect-tick gate gap', () => {
  const H = 60 * MIN;
  const gap = { commits: () => [{ sha: 'c2', at: iso(NOW - 3 * H) }, { sha: 'c3', at: iso(NOW - 2 * H) }], ledger: () => [] };
  const gated = { ...gap, ledger: () => [{ sha: 'c3', kind: 'gate', verdict: 'ok', finishedAt: iso(NOW - H) }] };
  /** The inbox the old per-commit rule left behind. */
  const seed = (file: string, n: number): void => {
    appendFileSync(file, Array.from({ length: n }, (_, i) => `${JSON.stringify({ key: `gate-no-verdict:${String(i).padStart(40, '0')}`, firstAt: iso(NOW - H), lastAt: iso(NOW - H), detail: 'detect-tick' })}\n`).join(''));
  };

  it('opens one row for the gap, adds nothing next tick, and closes it when a gate covers it', () => {
    const f = inbox();
    expect(tick(fake(gap), f).opened).toEqual(['gate-no-verdict:main']);
    expect(tick(fake(gap), f)).toMatchObject({ opened: [], closed: [] });
    expect(readInbox(f)).toHaveLength(1);
    expect(tick(fake(gated), f).closed).toEqual(['gate-no-verdict:main']);
    expect(openKeys(f)).toEqual([]);
  });

  it('closes 975 old per-commit keys once, with one short row each', () => {
    const f = inbox();
    seed(f, 975);
    const before = statSync(f).size;
    const r = tick(fake(gap), f);
    expect(r.closed).toHaveLength(975);
    expect(openKeys(f).map((x) => x.key)).toEqual(['gate-no-verdict:main']);
    expect(statSync(f).size - before).toBeLessThan(150_000);
    const after = statSync(f).size;
    expect(tick(fake(gap), f)).toMatchObject({ opened: [], closed: [] });
    expect(statSync(f).size).toBe(after);
  });

  it('the log line keeps the totals and prints at most 10 keys', () => {
    const keys = Array.from({ length: 975 }, (_, i) => `k${String(i)}`);
    expect(logLine({ red: keys, opened: keys.slice(0, 3), closed: keys.slice(0, 2) })).toBe(
      'detect-tick: 975 red, 3 opened, 2 closed: k0, k1, k2, k3, k4, k5, k6, k7, k8, k9 and 965 more',
    );
    expect(logLine({ red: keys.slice(0, 10), opened: [], closed: [] })).toBe('detect-tick: 10 red, 0 opened, 0 closed: k0, k1, k2, k3, k4, k5, k6, k7, k8, k9');
    expect(logLine({ red: [], opened: [], closed: [] })).toBe('detect-tick: 0 red, 0 opened, 0 closed');
  });

  it('reads only main first-parent commits, oldest first, never the commits inside a merged branch', () => {
    const scratch = join(process.cwd(), '.scratch', 'detect-first-parent');
    mkdirSync(scratch, { recursive: true });
    const repo = mkdtempSync(join(scratch, 'repo-'));
    let minute = 0;
    const git = (...args: string[]): string => {
      const date = new Date(Date.now() - 60 * MIN + ++minute * 1000).toISOString();
      return execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], {
        timeout: 60_000, cwd: repo, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
      }).trim();
    };
    try {
      git('init', '-q', '-b', 'main');
      git('commit', '-q', '--allow-empty', '-m', 'base');
      git('checkout', '-q', '-b', 'topic');
      git('commit', '-q', '--allow-empty', '-m', 'branch one');
      git('commit', '-q', '--allow-empty', '-m', 'branch two');
      git('checkout', '-q', 'main');
      git('merge', '-q', '--no-ff', '-m', 'merge topic', 'topic');
      const seen = realDeps(repo).commits()?.map((c) => c.sha);
      expect(seen).toEqual([git('rev-parse', 'main^1'), git('rev-parse', 'main')]);
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });
});
