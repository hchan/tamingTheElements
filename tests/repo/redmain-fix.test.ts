import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseRedmainArgs, runTick, readRedmainStatus, writeRedmainStatus, type RedmainDeps } from '../../tools/ci/redmain-fix';
import { EMPTY_REDMAIN, type RedmainStatus } from '../../tools/ci/redmain-fix-logic';

const at = (h: number, m = 0): Date => new Date(2026, 10, 27, h, m);
const T = 'a'.repeat(40);
const RED = 'd'.repeat(40);

describe('redmain:fix tick (fake deps)', () => {
  let root: string;
  let calls: string[][];
  let probes: number[];
  let diff: { names: string; text: string };
  let gateCode: number;
  let triage: string;
  let integrated: string[];
  const spendFile = (): string => join(root, 'tte-gate', 'nightly-fix-spend.json');
  const writeSpend = (rounds: number): void => { writeFileSync(spendFile(), `${JSON.stringify({ date: '2026-11-27', rounds })}\n`); };
  const setStatus = (s: Partial<RedmainStatus>): void => { writeRedmainStatus(join(root, 'tte-gate'), { ...EMPTY_REDMAIN, redKey: RED, tested: T, culprit: culprit(), ...s }); };
  const culprit = (): NonNullable<RedmainStatus['culprit']> => ({
    sha: 'c'.repeat(40), subject: 'Merge hud (WP-41)', paths: ['src/ui/x.ts'], isRevert: false, fromAutomation: false, singleMerge: false, interacting: false, revertApplies: true,
  });
  const deps = (hour = 12): RedmainDeps => {
    let head = T;
    return {
      env: { PATH: '/bin' }, repo: join(root, 'repo'), statusDir: join(root, 'tte-gate'), lockRoot: join(root, 'locks'), now: () => at(hour), out: () => undefined,
      integrate: (_d, M) => {
        integrated.push(M);
        return { how: 'ff', refusals: [], main: M, postFailures: [], changed: [] };
      },
      run: (cmd, args) => {
        calls.push([cmd, ...args]);
        const ok = { code: 0, stdout: '', stderr: '' };
        const a = args.filter((x) => x !== '--no-optional-locks');
        if (cmd === 'claude') return { ...ok, stdout: triage };
        if (cmd === 'corepack' && args.includes('vitest')) return { ...ok, code: probes.shift() ?? 0 };
        if (cmd === 'corepack' && args.includes('gate:fast')) return { ...ok, code: gateCode };
        if (cmd !== 'git') return ok;
        if (a[0] === 'rev-parse') return { ...ok, stdout: a[1] === 'HEAD' ? head : a[1] === 'refs/heads/main' ? 'b'.repeat(40) : T };
        if (a[0] === 'commit') head = 'f'.repeat(40);
        if (a[0] === 'merge') head = 'e'.repeat(40);
        if (a[0] === 'diff' && a.includes('--diff-filter=D')) return ok;
        if (a[0] === 'diff' && a.includes('--name-only')) return { ...ok, stdout: diff.names };
        if (a[0] === 'diff' && a.includes('-U0')) return { ...ok, stdout: diff.text };
        return ok;
      },
    };
  };
  const ran = (needle: string): boolean => calls.some((c) => c.join(' ').includes(needle));
  beforeEach(() => {
    root = mkdtempSync(join(resolve('.scratch'), 'redmain-fix-'));
    mkdirSync(join(root, 'repo', '.claude'), { recursive: true });
    mkdirSync(join(root, 'tte-gate'), { recursive: true });
    mkdirSync(join(root, 'locks'), { recursive: true });
    writeFileSync(join(root, 'repo', '.claude', 'red-main.on'), '');
    writeFileSync(join(root, 'tte-gate', 'pc-gate-status.json'), JSON.stringify({ sha: T, state: 'red', firstRedSha: RED, lastGreenSha: 'g'.repeat(40), failed: ['src/ui/x.test.ts'] }));
    calls = [];
    probes = [1, 0];
    diff = { names: 'src/ui/x.ts\0', text: '+++ b/src/ui/x.ts\n+const a = 1' };
    gateCode = 0;
    triage = 'TRIAGE: {"verdict":"fixed","reason":"ok"}';
    integrated = [];
    setStatus({});
  });
  afterEach(() => { rmSync(root, { recursive: true, force: true }); });

  it('does nothing without the switch, outside the window or with the nightly lock', () => {
    rmSync(join(root, 'repo', '.claude', 'red-main.on'));
    expect(runTick(deps(), { dryRun: false }).reason).toMatch(/off/);
    writeFileSync(join(root, 'repo', '.claude', 'red-main.on'), '');
    expect(runTick(deps(23), { dryRun: false }).reason).toMatch(/outside/);
    writeFileSync(join(root, 'tte-gate', 'nightly-fix.lock'), '');
    expect(runTick(deps(), { dryRun: false }).reason).toMatch(/nightly-fix lock/);
    expect(calls.filter((c) => c[0] === 'claude')).toEqual([]);
    expect(existsSync(spendFile())).toBe(false);
  });
  it('ignores a fresh nightly lock whose holder pid is dead', () => {
    writeFileSync(join(root, 'tte-gate', 'nightly-fix.lock'), `${new Date().toISOString()}\npid ${String(2 ** 22 + 54321)}\n`);
    expect(runTick(deps(), { dryRun: false }).reason).not.toMatch(/nightly-fix lock/);
  });
  it('logs the lease reclaim of a dead redmain lock holder to out', () => {
    const dead = 2 ** 22 + 54321;
    writeFileSync(join(root, 'locks', 'redmain.lease'), JSON.stringify({ name: 'redmain', pid: dead, token: 'tok', heartbeatAt: Date.now(), deadlineAt: Date.now() + 60_000, heartbeatMs: 60_000 }));
    let text = '';
    runTick({ ...deps(), out: (s: string) => (text += s) }, { dryRun: false });
    expect(text).toContain(`holder pid ${String(dead)} is dead`);
  });
  it('--dry-run prints argv and prompt and writes nothing', () => {
    let text = '';
    const d = { ...deps(), out: (s: string) => (text += s) };
    const before = readFileSync(join(root, 'tte-gate', 'redmain-status.json'), 'utf8');
    expect(runTick(d, { dryRun: true }).code).toBe(0);
    expect(text).toMatch(/--max-budget-usd 5/);
    expect(text).toContain('integrateMain');
    expect(text).toContain('--- prompt (round 1) ---');
    expect(calls.some((c) => c[0] === 'claude' || c.includes('worktree'))).toBe(false);
    expect(existsSync(spendFile())).toBe(false);
    expect(existsSync(join(root, 'locks', 'redmain.lock'))).toBe(false);
    expect(readFileSync(join(root, 'tte-gate', 'redmain-status.json'), 'utf8')).toBe(before);
  });
  it('stops at the day cap, and fails closed on a bad spend file', () => {
    writeSpend(30);
    expect(runTick(deps(), { dryRun: false }).state).toBe('stopped');
    writeFileSync(spendFile(), 'nope');
    expect(runTick(deps(), { dryRun: false }).state).toBe('stopped');
    expect(calls.some((c) => c[0] === 'claude')).toBe(false);
  });
  it('stops with the auth blocker before any worktree, spend or round when the claude preflight fails', () => {
    triage = 'Not logged in - run /login';
    const r = runTick(deps(), { dryRun: false });
    expect(r.state).toBe('stopped');
    expect(r.reason).toMatch(/^claude not authenticated/);
    expect(calls.filter((c) => c[0] === 'claude').length).toBe(1);
    expect(ran('worktree add')).toBe(false);
    expect(existsSync(spendFile())).toBe(false);
  });
  it('happy path: fix, re-probe green, gate:fast green, integrateMain, spend +1, never pushes', () => {
    writeSpend(3);
    const r = runTick(deps(), { dryRun: false });
    expect(r.state).toBe('landed');
    expect(integrated).toEqual(['e'.repeat(40)]);
    expect(JSON.parse(readFileSync(spendFile(), 'utf8'))).toEqual({ date: '2026-11-27', rounds: 4 });
    const st = readRedmainStatus(join(root, 'tte-gate'));
    expect(st.specs).toEqual(['src/ui/x.test.ts']);
    expect(st.rounds).toBe(1);
    expect(calls.some((c) => c.includes('push'))).toBe(false);
    expect(ran('worktree add -B redmain-fix/')).toBe(true);
  });
  it('a corrupt status file reads as needs-human at the round cap, never idle round 0; a missing one stays idle', () => {
    const dir = join(root, 'tte-gate');
    expect(readRedmainStatus(dir).state).toBe('idle');
    // The production RED line is asserted here and kept off the runner's stderr (it reads as a real alarm in gate output).
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    writeFileSync(join(dir, 'redmain-status.json'), '{not json');
    const st = readRedmainStatus(dir);
    expect(st.state).toBe('needs-human');
    expect(st.reason).toContain('unreadable');
    expect(st.rounds).toBeGreaterThan(0);
    writeFileSync(join(dir, 'redmain-status.json'), '{"schema":2}');
    expect(readRedmainStatus(dir).state).toBe('needs-human');
    const lines = err.mock.calls.map((c) => String(c[0]));
    err.mockRestore();
    expect(lines).toHaveLength(2);
    for (const l of lines) expect(l).toMatch(/^RED redmain:fix redmain-status\.json unreadable: /);
  });
  it('uses the injected OS local clock (+60 min vs Node) for the 22:00 stop', () => {
    // Node says 20:50 (70 min left) but the OS says 21:50 (10 min left): too close to start a round.
    const d = deps(20);
    d.now = () => at(20, 50);
    d.localMinutes = () => 21 * 60 + 50;
    expect(runTick(d, { dryRun: false }).state).toBe('stopped');
    expect(calls.some((c) => c[0] === 'claude')).toBe(false);
  });
  it('a forbidden edit, an added skip or a moved HEAD never lands', () => {
    diff = { names: 'tools/ci/known-red.json\0', text: '' };
    expect(runTick(deps(), { dryRun: false }).state).toBe('needs-human');
    expect(ran('reset --hard')).toBe(true);
    diff = { names: 'src/ui/x.test.ts\0', text: '+++ b/src/ui/x.test.ts\n+it.skip("x", () => 1)' };
    setStatus({});
    expect(runTick(deps(), { dryRun: false }).state).toBe('needs-human');
    expect(integrated).toEqual([]);
  });
  it('a red re-probe retries, the same diff twice is no progress', () => {
    probes = [1, 1, 1, 1];
    expect(runTick(deps(), { dryRun: false }).state).toBe('fixing');
    expect(runTick(deps(), { dryRun: false }).state).toBe('needs-human');
    expect(integrated).toEqual([]);
  });
  it('gate:fast red does not land', () => {
    gateCode = 1;
    expect(runTick(deps(), { dryRun: false }).state).toBe('fixing');
    expect(integrated).toEqual([]);
  });
  it('landed then green on a containing sha -> fixed; three rounds -> needs-human with no claude', () => {
    setStatus({ state: 'landed', landedSha: 'f'.repeat(40) });
    writeFileSync(join(root, 'tte-gate', 'pc-gate-status.json'), JSON.stringify({ sha: T, state: 'pass', firstRedSha: null, failed: [] }));
    expect(runTick(deps(), { dryRun: false }).state).toBe('fixed');
    writeFileSync(join(root, 'tte-gate', 'pc-gate-status.json'), JSON.stringify({ sha: T, state: 'red', firstRedSha: RED, lastGreenSha: 'g'.repeat(40), failed: ['src/ui/x.test.ts'] }));
    setStatus({ rounds: 3 });
    expect(runTick(deps(), { dryRun: false }).state).toBe('needs-human');
    expect(calls.some((c) => c[0] === 'claude')).toBe(false);
  });
  it('router exit 95 is not-run, no landing', () => {
    probes = [1, 95];
    expect(runTick(deps(), { dryRun: false }).state).toBe('not-run');
    expect(integrated).toEqual([]);
  });
  it('red on the PC but green on the Mac is env-only: an idea file is written, nothing is fixed, merged or reverted', () => {
    setStatus({ culprit: null });
    probes = [0, 0];
    const ideasDir = join(root, 'ideas');
    const d = { ...deps(), ideasDir };
    const inner = d.run;
    d.run = (cmd, args, cwd, env, t) => {
      const a = args.filter((x) => x !== '--no-optional-locks');
      if (cmd === 'git' && a[0] === 'rev-list') return { code: 0, stdout: 'c1\n', stderr: '' };
      if (cmd === 'git' && a[0] === 'log') return { code: 0, stdout: `@@${'c'.repeat(40)}\tMerge hud (WP-41)\nsrc/ui/x.ts\n`, stderr: '' };
      return inner(cmd, args, cwd, env, t);
    };
    const r = runTick(d, { dryRun: false });
    expect(r.state).toBe('needs-human');
    expect(r.reason).toMatch(/^env-only:/);
    const idea = readFileSync(join(ideasDir, `red-env-only-${T.slice(0, 7)}.md`), 'utf8');
    expect(idea).toMatch(/^---\nstatus: idea/);
    expect(idea).toContain('src/ui/x.test.ts');
    expect(idea).toContain('Merge hud (WP-41)');
    expect(idea).toContain('merge:queue --fix');
    expect(calls.some((c) => c[0] === 'claude' || c.includes('push') || c.includes('revert'))).toBe(false);
    expect(integrated).toEqual([]);
    expect(readFileSync(join(root, 'tte-gate', 'red-notices.jsonl'), 'utf8')).toContain('triage env-only');
  });
  it('a fenced failure goes to a human without claude', () => {
    writeFileSync(join(root, 'tte-gate', 'pc-gate-status.json'), JSON.stringify({ sha: T, state: 'red', firstRedSha: RED, lastGreenSha: 'g'.repeat(40), failed: ['src/core/x.test.ts'] }));
    expect(runTick(deps(), { dryRun: false }).state).toBe('needs-human');
    expect(calls.some((c) => c[0] === 'claude')).toBe(false);
  });
  it('a refused landing is verified; the next tick lands with no claude and no spend; three refusals stop', () => {
    const d = deps();
    d.integrate = () => ({ how: 'refused', refusals: ['main has uncommitted changes'], main: '', postFailures: [], changed: [] });
    expect(runTick(d, { dryRun: false }).state).toBe('verified');
    const claudeCalls = calls.filter((c) => c[0] === 'claude').length;
    const spent = readFileSync(spendFile(), 'utf8');
    const d2 = deps();
    expect(runTick(d2, { dryRun: false }).state).toBe('landed');
    expect(calls.filter((c) => c[0] === 'claude').length).toBe(claudeCalls);
    expect(readFileSync(spendFile(), 'utf8')).toBe(spent);
    setStatus({ state: 'verified', branch: 'redmain-fix/x', landAttempts: 3 });
    expect(runTick(deps(), { dryRun: false }).state).toBe('needs-human');
  });
});

describe('parseRedmainArgs', () => {
  it('no args is a tick without dry run', () => { expect(parseRedmainArgs([])).toEqual({ sub: 'tick', dryRun: false }); });
  it('accepts --dry-run and a bare --', () => {
    expect(parseRedmainArgs(['tick', '--dry-run'])).toEqual({ sub: 'tick', dryRun: true });
    expect(parseRedmainArgs(['--', '--dry-run'])).toEqual({ sub: 'tick', dryRun: true });
  });
  it('status', () => { expect(parseRedmainArgs(['status'])).toEqual({ sub: 'status', dryRun: false }); });
  it.each([[['--help']], [['--dryrun']], [['tick', 'x']], [['tick', 'status']]])('rejects %j', (a) => {
    expect(parseRedmainArgs(a)).toHaveProperty('error');
  });
});
