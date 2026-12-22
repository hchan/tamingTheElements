import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import {
  claudeEnvMtime, diagnose, EXIT_MARKED, main, exitWithUnreadable, EXIT_NEEDS_FIX, EXIT_UNAVAILABLE, exitFor, LOCK_MAX_AGE_MS, lockHeld, MISSED_PUSH_CHECK_HOUR, nightKey, offsetFromEnv, reflogMovedAt, REVLIST_FAIL_NOTE, SKIP_NOTE, slotOf, statusNight, type DiagInput, type StatusLite,
} from '../../tools/ci/nightly-diagnose';
import { diagnoseLine } from '../../tools/ci/nightly-diagnose-slot';
import type { PcGateNote } from '../../tools/ci/nightly-pc-gate';
import { LOCK_STALE_MS } from '../../tools/ci/nightly-fix-logic-schedule';
import type { FailureResult } from '../../tools/ci/nightly-fix-logic-types';
import { gitInit } from './helpers/git-fixture';

const at = (h: number, m = 0, day = 30): Date => new Date(2026, 10, day, h, m, 0);
const base: DiagInput = { now: at(8), mainAhead: true, logPath: 'LOG' };
const red = (h = 2, m = 30): StatusLite => ({ pushed: false, finishedAt: at(h, m).toISOString(), blockers: ['gate:commit red'] });
const ok = (h = 2, m = 30): StatusLite => ({ pushed: true, finishedAt: at(h, m).toISOString() });

describe('nightly:diagnose', () => {
  it('origin/main moving after the 02:00 slot means the night pushed, even when the 05:00 status overwrote it with pushed:false', () => {
    const push = red(5, 0);
    expect(diagnose({ ...base, now: at(13, 30), push }).needsFix).toBe(true);
    // Fine only when the push left nothing ahead; main still ahead means the tip was not pushed (nightly-diagnose-new-red-not-pushed.test.ts).
    expect(diagnose({ ...base, mainAhead: false, nothingToPush: true, now: at(13, 30), push, originMovedAt: at(2, 53) }).needsFix).toBe(false);
  });

  it('exit codes: 0 fine, 20 needs fix, 21 marked, --mark 21', () => {
    expect(EXIT_NEEDS_FIX).toBe(20);
    expect(EXIT_MARKED).toBe(21);
    expect(exitFor({ needsFix: false, alreadyMarked: false }, [])).toBe(0);
    expect(exitFor({ needsFix: false, alreadyMarked: false }, ['--mark'])).toBe(0);
    expect(exitFor({ needsFix: true, alreadyMarked: false }, [])).toBe(20);
    expect(exitFor({ needsFix: true, alreadyMarked: true }, [])).toBe(21);
    expect(exitFor({ needsFix: true, alreadyMarked: false }, ['--mark'])).toBe(21);
  });

  it('a precheck blocker carries its recorded time and a recheck hint; other blockers and the verdict are unchanged', () => {
    const fix = { ...red(), blockers: ['precheck: claude-check failed: x', 'gate:commit red'] };
    const d = diagnose({ ...base, fix });
    expect(d.brief).toContain(`blocker: precheck: claude-check failed: x (recorded ${fix.finishedAt}; recheck now with: pnpm nightly:claude-check)`);
    expect(d.brief).toContain('blocker: gate:commit red\n');
    expect(d.brief).not.toContain('gate:commit red (recorded');
    expect(d.needsFix).toBe(true);
  });

  it('a precheck blocker is marked stale only when claude-env is newer than the status', () => {
    const fix = { ...red(), blockers: ['precheck: claude-check failed: x'] };
    const t = new Date(fix.finishedAt).getTime();
    const note = ' (claude-env changed after this run; stale, re-run pnpm nightly:claude-check)';
    expect(diagnose({ ...base, fix, claudeEnvMtimeMs: t + 1000 }).brief).toContain(`pnpm nightly:claude-check)${note}`);
    expect(diagnose({ ...base, fix, claudeEnvMtimeMs: t - 1000 }).brief).not.toContain('stale');
    expect(diagnose({ ...base, fix }).brief).not.toContain('stale');
    const other = { ...red(), blockers: ['gate:commit red'] };
    expect(diagnose({ ...base, fix: other, claudeEnvMtimeMs: t + 1000 }).brief).not.toContain('stale');
  });

  it('blockers all superseded by a later green gate name the nightly:submit action, not a builder brief', () => {
    const row = (verdict: string, sha: string): { kind: string; verdict: string; sha: string; runId: string } => ({ kind: 'gate', verdict, sha, runId: `r-${sha}` });
    const gateRows = [row('red', '81ff417aaaa'), row('red', 'dff52bfbbbb'), row('ok', '3580488cccc')];
    const isAncestor = (a: string, b: string): boolean => b === '3580488cccc' && a !== b;
    const fix = { ...red(), blockers: ['open PC gate red 81ff417 (run a) is in the push range', 'open PC gate red dff52bf (run b) is in the push range'] };
    const d = diagnose({ ...base, fix, gateRows, isAncestor });
    expect(d.needsFix).toBe(true);
    expect(d.brief).toContain('Run nightly:submit on main at/after 3580488');
    expect(d.brief).toContain('SUPERSEDED by green 3580488');
    expect(d.brief).not.toContain('Brief (S, builder)');
    const mixed = diagnose({ ...base, fix: { ...fix, blockers: [...fix.blockers, 'gate:commit red'] }, gateRows, isAncestor });
    expect(mixed.brief).toContain('Brief (S, builder)');
    expect(diagnose({ ...base, fix }).brief).toContain('Brief (S, builder)');
  });

  it('claudeEnvMtime is undefined for a missing file', () => {
    expect(claudeEnvMtime(join(process.cwd(), '.scratch', 'no-such-claude-env'))).toBeUndefined();
  });

  it('pushed:false with blockers yields a brief with reason, error tail, log path and slug', () => {
    const real: FailureResult[] = [
      { file: 'a.spec.ts', title: 't', outcome: 'unfixed', rounds: 1, reason: 'still red', errorTail: ['l1', 'l2', 'l3', 'l4'] },
      { file: 'b.spec.ts', title: 'ok', outcome: 'fixed', rounds: 1, reason: 'gone' },
    ];
    const d = diagnose({ ...base, fix: { ...red(), blockers: ['precheck red'], results: real } });
    expect(d.needsFix).toBe(true);
    expect(d.brief).toContain('precheck red');
    expect(d.brief).toContain('a.spec.ts t (unfixed): still red');
    expect(d.brief).toContain('l4');
    expect(d.brief).not.toContain('l1');
    expect(d.brief).not.toContain('b.spec.ts');
    expect(d.brief).toContain('LOG');
    expect(d.brief).toContain('never git push');
    expect(d.slug).toBe('nightly-not-pushed-2026-11-30');
    expect(d.brief).toContain('pool:check nightly-not-pushed-2026-11-30 --claim');
  });

  it('a blocked push status carrying pushedSha is NOT pushed (pushedSha is written on every push status)', () => {
    const push: StatusLite = { pushed: false, finishedAt: at(3).toISOString(), pushedSha: 'a'.repeat(40), blockers: ['gate:commit red'], untestedLocal: 3 };
    expect(diagnose({ ...base, push }).needsFix).toBe(true);
  });

  it('in the fix status pushedSha means pushed', () => {
    expect(diagnose({ ...base, fix: { pushed: false, finishedAt: at(3).toISOString(), pushedSha: 'a'.repeat(40), blockers: ['x'] } }).needsFix).toBe(false);
  });

  it('a pushed night is fine, even when the other status is a newer pushed:false', () => {
    expect(diagnose({ ...base, push: ok(2, 30), fix: red(3, 0) }).needsFix).toBe(false);
    expect(diagnose({ ...base, fix: ok(2, 30), push: red(3, 0) }).needsFix).toBe(false);
  });

  it('pushed:true, main ahead, origin moved at 01:50, now 06:00 is fine', () => {
    expect(diagnose({ ...base, now: at(6), push: ok(2, 30), originMovedAt: at(1, 50) }).needsFix).toBe(false);
  });

  it('pushed:false is judged by its own fields: no blockers and nothing untested is fine', () => {
    expect(diagnose({ ...base, push: { pushed: false, finishedAt: at(3).toISOString() } }).needsFix).toBe(false);
    expect(diagnose({ ...base, push: { pushed: false, finishedAt: at(3).toISOString(), untestedLocal: 2 } }).needsFix).toBe(true);
  });

  it('an interim pushed:false while the fix lock is held is ignored', () => {
    expect(diagnose({ ...base, lockHeld: true, fix: red() }).needsFix).toBe(false);
  });

  it('the fix lock counts as held until LOCK_STALE_MS, the same limit acquireLock uses (7 h held, 12 h stale)', () => {
    const now = at(6).getTime();
    expect(LOCK_MAX_AGE_MS).toBe(LOCK_STALE_MS);
    expect(lockHeld(now - 5 * 3600_000, now)).toBe(true);
    expect(lockHeld(now - 7 * 3600_000, now)).toBe(true);
    expect(lockHeld(now - 12 * 3600_000, now)).toBe(false);
    expect(lockHeld(now - 30 * 3600_000, now)).toBe(false);
    expect(lockHeld(undefined, now)).toBe(false);
  });

  it('a lock whose pid is gone is dead at once; a live pid keeps it held; no pid falls back to age', () => {
    const now = at(3).getTime();
    const young = now - 600_000;
    expect(lockHeld(young, now, 4242, () => false)).toBe(false);
    expect(lockHeld(young, now, 4242, () => true)).toBe(true);
    expect(lockHeld(young, now)).toBe(true);
  });

  it('a lock past 07:00 plus 30 min is dead even with a live pid (hard stop passed)', () => {
    const start = at(2).getTime();
    const alive = (): boolean => true;
    expect(lockHeld(start, at(7, 20).getTime(), 1, alive)).toBe(true);
    expect(lockHeld(start, at(7, 31).getTime(), 1, alive)).toBe(false);
    expect(lockHeld(start, at(7, 31).getTime())).toBe(false);
  });

  it('a hard-dead 02:00 job (no pid alive) is reported by diagnose: CLI exit 20 with a dead-pid lock and a red status', () => {
    const root = join(process.cwd(), '.scratch', 'nightly-diagnose-deadlock');
    rmSync(root, { recursive: true, force: true });
    mkdirSync(root, { recursive: true });
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
    // The slot below is computed on Node's local clock; pin the CLI to the same clock. Without this it adds the OS-minus-Node offset
    // (non-zero when the OS zone and Node's zone disagree, as at 02:00-03:00 here), keys a different night and exits 0.
    env.TTE_LOCAL_OFFSET_MIN = '0';
    gitInit(root, ['-b', 'main'], env);
    const gate = join(root, '.git', 'tte-gate');
    mkdirSync(gate, { recursive: true });
    const finishedAt = new Date(slotOf(new Date()).getTime() + 30 * 60_000).toISOString();
    writeFileSync(join(gate, 'nightly-fix-status.json'), JSON.stringify({ pushed: false, finishedAt, blockers: ['gate:commit red'] }));
    writeFileSync(join(gate, 'nightly-fix.lock'), `${new Date().toISOString()}\npid ${String(2 ** 22 + 54321)}\n`);
    const r = spawnSync(process.execPath, ['--import', 'tsx', join(process.cwd(), 'tools/ci/nightly-diagnose.ts')], { timeout: 120_000, cwd: root, env, encoding: 'utf8' });
    rmSync(root, { recursive: true, force: true });
    expect(r.status).toBe(20);
  });

  it('missed push is only flagged from 05:00, with no status tonight', () => {
    expect(MISSED_PUSH_CHECK_HOUR).toBe(5);
    const stale = { originMovedAt: new Date(2026, 10, 29, 12, 0, 0) };
    expect(diagnose({ ...base, ...stale, now: at(4, 59) }).needsFix).toBe(false);
    expect(diagnose({ ...base, ...stale, now: at(MISSED_PUSH_CHECK_HOUR) }).needsFix).toBe(true);
    expect(diagnose({ ...base, originMovedAt: at(2, 40), now: at(6) }).needsFix).toBe(false);
    expect(diagnose({ ...base, ...stale, mainAhead: false, now: at(6) }).needsFix).toBe(false);
    expect(diagnose({ ...base, now: at(6) }).needsFix).toBe(false);
  });

  it('reflogMovedAt parses the unix time from %gd output', () => {
    expect(reflogMovedAt('refs/remotes/origin/main@{1764500000}')?.getTime()).toBe(1764500000_000);
    expect(reflogMovedAt('')).toBeUndefined();
    expect(reflogMovedAt(undefined)).toBeUndefined();
  });

  it('night keys: 00:00-01:59 and 22:00-23:59 statuses belong to the slot they precede', () => {
    expect(nightKey(at(1, 0))).toBe('2026-11-29');
    expect(nightKey(at(2, 0))).toBe('2026-11-30');
    expect(statusNight(at(23, 0, 29))).toBe('2026-11-30');
    expect(statusNight(at(1, 0))).toBe('2026-11-30');
    expect(statusNight(at(2, 0))).toBe('2026-11-30');
    expect(statusNight(at(21, 59))).toBe('2026-11-30');
    const d = diagnose({ ...base, push: { pushed: true, finishedAt: at(23, 30, 29).toISOString() }, fix: red(3) });
    expect(d.needsFix).toBe(false);
  });

  it('the marker suppresses a relaunch for the same night only', () => {
    const s = { ...base, fix: red() };
    expect(diagnose({ ...s, marker: '2026-11-30' }).alreadyMarked).toBe(true);
    expect(diagnose({ ...s, marker: '2026-11-29' }).alreadyMarked).toBe(false);
  });

  it('coordinator-loop rule 1 runs it and names exit 21; rule 8 names 05:00', () => {
    const rules = readFileSync('.claude/rules/coordinator-loop.md', 'utf8');
    expect(rules).toContain('pnpm nightly:diagnose');
    expect(rules).toContain('exit 21');
    expect(rules).toContain('by 05:00 local');
    expect(rules).not.toContain('6 h after');
  });

  it('every text that lists the exit codes 20/21 also names exit 22 (unavailable, never fine)', () => {
    expect(EXIT_UNAVAILABLE).toBe(22);
    for (const f of ['.claude/rules/coordinator-loop.md', 'docs/PROCESS-FLOW.md', 'tools/ci/nightly-diagnose.ts', 'tools/ci/nightly-diagnose-slot.ts']) {
      const text = readFileSync(f, 'utf8');
      expect(text, f).toMatch(/\b21\b/);
      expect(text, f).toMatch(/\b22\b/);
      expect(text, f).toMatch(/unavailable/i);
    }
    expect(diagnoseLine(22, 'T')).toContain('UNAVAILABLE');
  });
});

describe('nightly:diagnose DST', () => {
  it('slotOf and statusNight key the same night across the spring-forward change (America/New_York, 2026-03-08)', () => {
    const prev = process.env.TZ;
    process.env.TZ = 'America/New_York';
    try {
      expect(new Date(2026, 2, 8, 12).getTimezoneOffset()).toBe(240); // EDT: the zone took effect
      const key = '2026-03-08';
      for (const t of [new Date(2026, 2, 8, 4), new Date(2026, 2, 8, 12), new Date(2026, 2, 8, 21, 59)]) {
        expect(nightKey(t)).toBe(key);
        expect(slotOf(t).getDate()).toBe(8);
        expect(statusNight(t)).toBe(key);
      }
      expect(statusNight(new Date(2026, 2, 7, 23))).toBe(key); // evening before
      expect(statusNight(new Date(2026, 2, 8, 1, 30))).toBe(key); // before the skipped 02:00
      expect(nightKey(new Date(2026, 2, 8, 1, 30))).toBe('2026-03-07');
      const d = diagnose({ now: new Date(2026, 2, 8, 8), mainAhead: false, logPath: 'L', fix: { pushed: false, finishedAt: new Date(2026, 2, 8, 3, 30).toISOString(), blockers: ['x'] } });
      expect(d.night).toBe(key);
      expect(d.needsFix).toBe(true);
    } finally {
      if (prev === undefined) delete process.env.TZ;
      else process.env.TZ = prev;
    }
  });
});

describe('nightly:diagnose unreadable status', () => {
  const stale = { originMovedAt: new Date(2026, 10, 29, 12, 0, 0) };
  it('a corrupt status file is named with its parse error in the cause, exit stays 20', () => {
    const unreadable = [{ file: 'nightly-fix-status.json', error: 'Unexpected end of JSON input' }];
    const d = diagnose({ ...base, ...stale, unreadable });
    expect(d.needsFix).toBe(true);
    expect(d.cause).toContain('unreadable');
    expect(d.cause).toContain('nightly-fix-status.json');
    expect(d.cause).toContain('Unexpected end of JSON input');
    expect(d.cause).not.toContain('no nightly status');
    expect(exitFor(d, [])).toBe(EXIT_NEEDS_FIX);
  });
  it('a missing file keeps the "no nightly status" cause', () => {
    const d = diagnose({ ...base, ...stale });
    expect(d.cause).toContain('no nightly status');
    expect(d.cause).not.toContain('unreadable');
    expect(exitFor(d, [])).toBe(EXIT_NEEDS_FIX);
  });
});

describe('nightly:diagnose CLI main()', () => {
  const root = join(process.cwd(), '.scratch', 'nightly-diagnose-cli');
  const run = (cwd: string, args: string[], env: NodeJS.ProcessEnv = { ...process.env, TTE_LOCAL_OFFSET_MIN: '0' }): { code: number | null; out: string; err: string } => {
    const r = spawnSync(process.execPath, ['--import', 'tsx', join(process.cwd(), 'tools/ci/nightly-diagnose.ts'), ...args], { timeout: 120_000, cwd, env, encoding: 'utf8' });
    return { code: r.status, out: r.stdout, err: r.stderr };
  };
  const mkRepo = (name: string): string => {
    const dir = join(root, name);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
    gitInit(dir, ['-b', 'main'], env);
    return dir;
  };
  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('git failure: prints the rev-parse note on stderr and exits 22 (unavailable, not fine)', () => {
    mkdirSync(root, { recursive: true });
    const r = run(root, [], { ...process.env, TTE_LOCAL_OFFSET_MIN: '0', PATH: '/nonexistent' });
    expect(r.code).toBe(22);
    expect(r.err).toContain('git failed (rev-parse --git-common-dir)');
  });

  it('corrupt status alone (nothing else wrong, any hour): RED line on stderr and exit 22, not 0', () => {
    const dir = mkRepo('corrupt');
    const gate = join(dir, '.git', 'tte-gate');
    mkdirSync(gate, { recursive: true });
    writeFileSync(join(gate, 'nightly-push-status.json'), '{ not json');
    const r = run(dir, []);
    expect(r.code).toBe(22);
    expect(r.err).toMatch(/RED nightly:diagnose: status unreadable nightly-push-status\.json: .+/);
    expect(r.out).not.toContain('night is fine');
  });

  it.each([['null', 'null'], ['empty object', '{}'], ['array', '[]'], ['no finishedAt', '{"pushed":true}'], ['bad finishedAt', '{"pushed":true,"finishedAt":"soon"}'], ['empty file', '']])(
    'well-formed but unusable status (%s): RED line and exit 22, not 0',
    (name, body) => {
      const dir = mkRepo(`shape-${name.replace(/\W/g, '')}`);
      const gate = join(dir, '.git', 'tte-gate');
      mkdirSync(gate, { recursive: true });
      writeFileSync(join(gate, 'nightly-fix-status.json'), body);
      const r = run(dir, []);
      expect(r.code).toBe(22);
      expect(r.err).toMatch(/RED nightly:diagnose: status unreadable nightly-fix-status\.json: .+/);
      expect(r.out).not.toContain('night is fine');
    },
  );

  it('exitWithUnreadable: only a would-be 0 turns into 22', () => {
    const u = [{ file: 'x', error: 'e' }];
    expect([exitWithUnreadable(0, u), exitWithUnreadable(20, u), exitWithUnreadable(21, u), exitWithUnreadable(0, [])]).toEqual([22, 20, 21, 0]);
  });

  it('fresh clone: SKIP_NOTE on stderr, fine on stdout, exit 0', () => {
    const r = run(mkRepo('fresh'), []);
    expect(r.code).toBe(0);
    expect(r.err).toContain(SKIP_NOTE);
    expect(r.out).toContain('night is fine');
  });

  it('rev-list fails while origin/main resolves: reason line on stderr and exit 22, not a silent skip', () => {
    const err: string[] = [];
    const spy = vi.spyOn(process.stderr, 'write').mockImplementation((c) => (err.push(String(c)), true));
    try {
      const fake = (a: string[]): string | undefined => {
        if (a[0] === 'rev-list') return undefined;
        if (a[0] === 'rev-parse' && a.includes('--git-common-dir')) return join(root, 'fake-common');
        return a[0] === 'reflog' ? '' : 'abc123';
      };
      expect(main([], fake)).toBe(22);
    } finally {
      spy.mockRestore();
    }
    expect(err.join('')).toContain(REVLIST_FAIL_NOTE);
  });

  it('nothing ahead of origin/main: a pushed:false status is exit 0 with the blockers as a NOTE; ahead keeps exit 20', () => {
    const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))), GIT_CEILING_DIRECTORIES: root };
    const finishedAt = new Date(slotOf(new Date()).getTime() + 30 * 60_000).toISOString();
    const mk = (name: string, ahead: boolean): string => {
      const dir = mkRepo(name);
      const sh = (...a: string[]): void => void spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { timeout: 60_000, cwd: dir, env, encoding: 'utf8' });
      sh('commit', '--allow-empty', '-m', 'a');
      // Backdated: a fresh reflog entry would read as origin/main moving tonight, which counts as a push.
      void spawnSync('git', ['update-ref', 'refs/remotes/origin/main', 'main'], { timeout: 60_000, cwd: dir, env: { ...env, GIT_COMMITTER_DATE: '2020-01-01T00:00:00Z' }, encoding: 'utf8' });
      if (ahead) sh('commit', '--allow-empty', '-m', 'b');
      const gate = join(dir, '.git', 'tte-gate');
      mkdirSync(gate, { recursive: true });
      writeFileSync(join(gate, 'nightly-fix-status.json'), JSON.stringify({ pushed: false, finishedAt, blockers: ['precheck: claude-check failed'] }));
      return dir;
    };
    const none = run(mk('nothing-ahead', false), []);
    expect(none.code).toBe(0);
    expect(none.out).toContain('NOTE:');
    expect(none.out).toContain('claude-check failed');
    expect(run(mk('ahead', true), []).code).toBe(20);
    expect(diagnose({ ...base, nothingToPush: true, fix: red() }).needsFix).toBe(false);
  });

  it('red night: brief + exit 20, --mark writes the marker (21), a rerun reports already launched (21)', () => {
    const dir = mkRepo('red');
    const gate = join(dir, '.git', 'tte-gate');
    mkdirSync(gate, { recursive: true });
    const finishedAt = new Date(slotOf(new Date()).getTime() + 30 * 60_000).toISOString();
    writeFileSync(join(gate, 'nightly-fix-status.json'), JSON.stringify({ pushed: false, finishedAt, blockers: ['gate:commit red'] }));
    const first = run(dir, []);
    expect(first.code).toBe(20);
    expect(first.out).toContain('is NOT PUSHED');
    expect(first.out).toContain('pnpm nightly:diagnose --mark');
    const marked = run(dir, ['--mark']);
    expect(marked.code).toBe(21);
    expect(marked.out).toContain(`marked ${nightKey(new Date())}`);
    expect((JSON.parse(readFileSync(join(gate, 'nightly-diagnose.json'), 'utf8')) as { night: string }).night).toBe(nightKey(new Date()));
    const again = run(dir, []);
    expect(again.code).toBe(21);
    expect(again.out).toContain('brief already launched');
  });

  it('prints the PC-gate line (red ancestor and no-verdict) without changing needsFix or the exit code', () => {
    const redAnc: PcGateNote = { label: 'pc-red-ancestor', view: 'pc-red-ancestor', shaMatch: 'ancestor', state: 'red', pcSha: 'abc1234', firstRedSha: 'def5678', stage: 'e2e', failing: ['a.spec.ts', 'b.spec.ts'], freeze: { on: false, reason: '', stale: false }, ageMin: 42 };
    const noV: PcGateNote = { label: 'no-pc-verdict', view: 'no-verdict', reason: 'no pc-gate status', shaMatch: 'none', state: null, pcSha: null, failing: [], freeze: { on: false, reason: '', stale: false }, ageMin: null };
    const plain = diagnose({ ...base, push: red() });
    const withPush = diagnose({ ...base, push: { ...red(), pcGate: redAnc } });
    expect(withPush.pcLine).toContain('pc-red-ancestor');
    expect(withPush.pcLine).toContain('red since def5678');
    expect(withPush.pcLine).toContain('stage e2e');
    expect(withPush.pcLine).toContain('a.spec.ts, b.spec.ts');
    expect(withPush.pcLine).toContain('42 min old');
    expect(withPush.brief).toContain(withPush.pcLine);
    const fromFile = diagnose({ ...base, push: red(), pcGate: noV });
    expect(fromFile.pcLine).toContain('no-pc-verdict');
    expect(fromFile.brief).toContain('no-pc-verdict');
    expect(plain.pcLine).toBe('');
    for (const d of [withPush, fromFile]) {
      expect(d.needsFix).toBe(plain.needsFix);
      expect(exitFor(d, [])).toBe(EXIT_NEEDS_FIX);
    }
    expect(diagnose({ ...base, push: ok(), pcGate: redAnc }).needsFix).toBe(false);
  });

  it('the brief does not tell builders to run gate:commit', () => {
    const d = diagnose({ ...base, push: red() });
    expect(d.brief).toContain('nightly logs');
    expect(d.brief).not.toMatch(/run `?corepack pnpm gate:commit/);
    expect(d.brief).toContain('do not re-run gate:commit');
  });

  it('offsetFromEnv: TTE_LOCAL_OFFSET_MIN integer wins over the OS offset; near 02:00 offset 0 and 60 give different nights', () => {
    const os = (): number => 60;
    expect(offsetFromEnv({ TTE_LOCAL_OFFSET_MIN: '0' }, os)).toBe(0);
    expect(offsetFromEnv({ TTE_LOCAL_OFFSET_MIN: '-30' }, os)).toBe(-30);
    expect(offsetFromEnv({}, os)).toBe(60);
    expect(offsetFromEnv({ TTE_LOCAL_OFFSET_MIN: 'abc' }, os)).toBe(60);
    expect(offsetFromEnv({ TTE_LOCAL_OFFSET_MIN: '1.5' }, os)).toBe(60);
    const now = at(1, 30);
    expect(nightKey(now, offsetFromEnv({ TTE_LOCAL_OFFSET_MIN: '0' }, os))).toBe('2026-11-29');
    expect(nightKey(now, offsetFromEnv({}, os))).toBe('2026-11-30');
  });

  it('localOffsetMin: Node 01:30 with offset +60 (OS 02:30) is past the push slot; fails without the offset', () => {
    const now = at(1, 30);
    expect(nightKey(now)).toBe('2026-11-29');
    expect(nightKey(now, 60)).toBe('2026-11-30');
    expect(slotOf(now, 60).getTime()).toBe(at(1, 0).getTime());
    expect(statusNight(at(1, 45), 60)).toBe('2026-11-30');
    expect(statusNight(at(23, 30), 60)).toBe('2026-12-01'); // OS 00:30 next day
    // a red status written at OS 02:45 belongs to the OS night; judged against the same night only with the offset
    const input = { ...base, now: at(1, 50), push: red(1, 45) };
    expect(diagnose({ ...input, localOffsetMin: 60 }).needsFix).toBe(true);
    expect(diagnose(input).needsFix).toBe(false);
    // missed-push check: Node 04:10 is OS 05:10, so it is due
    const stale = { originMovedAt: new Date(2026, 10, 29, 12, 0, 0) };
    expect(diagnose({ ...base, ...stale, now: at(4, 10), localOffsetMin: 60 }).needsFix).toBe(true);
    expect(diagnose({ ...base, ...stale, now: at(4, 10) }).needsFix).toBe(false);
  });
});

describe('tools/ci/nightly-diagnose.ts argv', () => {
  it('exits 2 with a usage line on an unknown flag', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/nightly-diagnose.ts', '--mrak'], { timeout: 120_000, encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/usage/);
  });
});
