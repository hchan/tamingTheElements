import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { main, type FixDeps } from '../../tools/ci/nightly-fix';
import { recordEarlyExit } from '../../tools/ci/nightly-push';
import { cleanPushBlockers, describePush, GATE_TAIL_LINES, nightVerdict, type CleanPushInput, type PushStatus } from '../../tools/ci/nightly-push';
import { status as nightlyStatus, type Deps as E2eDeps } from '../../tools/ci/nightly-e2e';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');
const OTHER = 'e'.repeat(40);
const PCGREEN = 'd'.repeat(40);

describe('clean-night push decision (pure)', () => {
  const ok: CleanPushInput = { verdict: 'green', noEnvOverride: true, originIsAncestor: true, testedIsAncestor: true, hasCommits: true, gateCommitOk: true };
  const red = (unrecorded: number) =>
    finishStatus(pendingStatus(SHA, 'raw-1', 's'), 1, { passed: 1, failed: [{ file: 'a.spec.ts', title: 'x' }], flaky: [] }, unrecorded ? [] : [{ file: 'tests/e2e/a.spec.ts', titleIncludes: 'x' }], 'f', 'PC');

  it('verdict: pass is green, red with only known reds is known-red, an unrecorded red is new-red, the rest not-run', () => {
    expect(nightVerdict(finishStatus(pendingStatus(SHA, 'raw-1', 's'), 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC'))).toBe('green');
    expect(nightVerdict(red(0))).toBe('known-red');
    expect(nightVerdict(red(1))).toBe('new-red');
    expect(nightVerdict(pendingStatus(SHA, 'raw-1', 's'))).toBe('not-run');
    expect(nightVerdict(finishStatus(pendingStatus(SHA, 'raw-1', 's'), 95, undefined, [], 'f', ''))).toBe('not-run');
    expect(nightVerdict(undefined)).toBe('not-run');
  });
  it('green pushes', () => {
    expect(cleanPushBlockers(ok)).toEqual([]);
  });
  it('known-red only pushes', () => {
    expect(cleanPushBlockers({ ...ok, verdict: 'known-red' })).toEqual([]);
  });
  it('a new red blocks', () => {
    expect(cleanPushBlockers({ ...ok, verdict: 'new-red' }).join(' ')).toMatch(/new \(unrecorded\) reds/);
    expect(cleanPushBlockers({ ...ok, verdict: 'not-run' })).toHaveLength(1);
  });
  it('diverged (origin/main not an ancestor) blocks, never forced', () => {
    expect(cleanPushBlockers({ ...ok, originIsAncestor: false }).join(' ')).toMatch(/diverged.*never forced/);
  });
  it('a tested commit already contained in origin/main is called older, not diverged', () => {
    const b = cleanPushBlockers({ ...ok, originIsAncestor: false, testedBehindOrigin: true }).join(' ');
    expect(b).toMatch(/older than origin\/main.*fresh green full run/);
    expect(b).not.toMatch(/diverged/);
  });
  it('gate:commit fail, a tested sha that is not an ancestor, nothing to push and a Mac-lane env override each block', () => {
    for (const k of ['gateCommitOk', 'testedIsAncestor', 'hasCommits', 'noEnvOverride'] as const) expect(cleanPushBlockers({ ...ok, [k]: false })).toHaveLength(1);
  });
  it('describes the result', () => {
    const s: PushStatus = { schema: 1, verdict: 'green', sha: SHA, pushed: false, blockers: ['b'], finishedAt: 't' };
    expect(describePush(s)).toEqual([`nightly clean push (t): green run at ${SHA.slice(0, 7)}: not pushed`, '  - b']);
    expect(describePush({ ...s, pushed: true })[0]).toContain('pushed main to origin/main');
    expect(describePush(undefined)).toEqual([]);
  });
});

interface Night {
  /** Failed titles in the collected full run (empty = green). */
  reds?: string[];
  /** Titles recorded in tools/ci/known-red.json. */
  known?: string[];
  diverged?: boolean;
  dirty?: boolean;
  gate?: number;
  /** PC-gate `lastGreenSha` written to pc-gate-status.json (the stale-target fallback source; none by default, so old tests stay blocked). */
  pcGreen?: string;
  /** Output of a failing gate:commit (default: a short two-line tail). */
  gateOut?: string;
  head?: string;
  /** main is 3 commits past the tested sha (tested is an ancestor of main). */
  moved?: boolean;
  ahead?: string;
  /** The tested sha is already inside origin/main; main's tip (OTHER) is `tipAhead` commits past origin/main. */
  contained?: boolean;
  tipAhead?: string;
  /** HEAD of the nightly worktree (default: the tested sha). */
  wtHead?: string;
  /** nightly-precheck.json contents. */
  precheck?: { sha: string; pass: boolean; tail?: string[] };
  env?: Record<string, string>;
}

describe('collect-and-fix pushes main on a night with no new reds (fake runner)', () => {
  let dir: string;
  let calls: string[];
  let cwds: string[];
  let out: string;
  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'nightly-push-test-'));
    calls = [];
    cwds = [];
    out = '';
    mkdirSync(join(dir, 'gate'), { recursive: true });
    writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(pendingStatus(SHA, 'raw-1', new Date(2026, 10, 19, 23, 0, 0).toISOString())));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  const deps = (n: Night): FixDeps => {
    if (n.known?.length) {
      mkdirSync(join(dir, 'tools', 'ci'), { recursive: true });
      writeFileSync(join(dir, 'tools', 'ci', 'known-red.json'), JSON.stringify({ entries: n.known.map((t) => ({ file: 'tests/e2e/menu.spec.ts', titleIncludes: t })) }));
    }
    if (n.pcGreen) writeFileSync(join(dir, 'gate', 'pc-gate-status.json'), JSON.stringify({ sha: n.pcGreen, state: 'pass', lastGreenSha: n.pcGreen }));
    if (n.precheck) writeFileSync(join(dir, 'gate', 'nightly-precheck.json'), JSON.stringify({ schema: 1, finishedAt: 't', ...n.precheck }));
    const reds = n.reds ?? [];
    return {
      env: n.env ?? {},
      repo: dir,
      statusDir: join(dir, 'gate'),
      now: () => new Date(2026, 10, 20, 2, 0, 0),
      sleep: () => undefined,
      out: (s) => {
        out += s;
      },
      err: (s) => {
        out += s;
      },
      run: (cmd, args, cwd, env) => {
        const line = `${cmd} ${args.join(' ')}`;
        calls.push(line);
        cwds.push(`${line} @ ${cwd}`);
        const ok = (stdout = '', code = 0) => ({ code, stdout, stderr: '' });
        if (line.includes('--pc-attach raw-1')) {
          const specs = ['ok', ...reds].map((t) => ({ title: t, tests: [{ status: reds.includes(t) ? 'unexpected' : 'expected' }] }));
          writeFileSync(env['PLAYWRIGHT_JSON_OUTPUT_FILE'] ?? '', JSON.stringify({ suites: [{ file: 'menu.spec.ts', specs }] }));
          return ok('e2e ran on: PC', reds.length ? 1 : 0);
        }
        if (line === 'git rev-parse HEAD') return ok(`${n.wtHead ?? SHA}\n`);
        if (line === `git merge-base --is-ancestor origin/main ${SHA}`) return ok('', n.diverged ? 1 : 0);
        if (line === `git merge-base --is-ancestor ${SHA} origin/main`) return ok('', n.contained ? 0 : 1);
        if (line === `git merge-base --is-ancestor ${OTHER} origin/main`) return ok('', 1);
        if (line === 'git rev-parse main') return ok(`${OTHER}\n`);
        if (line === `git rev-list --count origin/main..${OTHER}`) return ok(`${n.tipAhead ?? '5'}\n`);
        if (line === `git merge-base --is-ancestor ${SHA} main`) return ok('', n.head === undefined || n.moved ? 0 : 1);
        if (line === `git rev-list --count origin/main..${SHA}`) return ok(`${n.ahead ?? '2'}\n`);
        if (line === `git rev-list --count ${SHA}..main`) return ok(n.moved ? '3\n' : '0\n');
        if (line.startsWith('git worktree')) return ok();
        if (line === 'corepack pnpm gate:commit --full --force') {
          expect(env['GIT_CONFIG_VALUE_0']).toBe('disabled:');
          return { code: n.gate ?? 0, stdout: n.gate ? (n.gateOut ?? 'x\nFAIL tests/repo/pin.test.ts\n') : '', stderr: '' };
        }
        if (line === 'corepack pnpm gate:fast') throw new Error('no laptop gate:fast expected (PC verdict only)');
        if (n.pcGreen && line === `git merge-base --is-ancestor ${n.pcGreen} origin/main`) return ok('', 1);
        if (n.pcGreen && line === `git rev-list --count origin/main..${n.pcGreen}`) return ok('4\n');
        if (cmd === 'claude') throw new Error('no fix round expected');
        return ok();
      },
    };
  };
  const pushes = (): string[] => calls.filter((c) => /^git push /.test(c));
  const gates = (): string[] => calls.filter((c) => c.includes('gate:commit'));
  const pushStatus = (): PushStatus => JSON.parse(readFileSync(join(dir, 'gate', 'nightly-push-status.json'), 'utf8')) as PushStatus;

  it('green night: gate:commit on main, then exactly one plain push of the tested sha to main', () => {
    expect(main(['collect-and-fix'], deps({}))).toBe(0);
    expect(gates()).toHaveLength(1);
    expect(pushes()).toEqual([`git push origin ${SHA}:main`]);
    expect(calls.filter((c) => c.startsWith('git push')).join('\n')).not.toMatch(/--force|-f\b|\+HEAD/);
    expect(pushStatus()).toMatchObject({ verdict: 'green', pushed: true, blockers: [], reason: 'pushed' });
    expect(out).toContain('pushed main to origin/main');
    expect(calls.filter((c) => c.startsWith('gh '))).toEqual(['gh workflow run ci.yml --ref main']);
  });
  it('a red gate:commit keeps the output tail in the status and the report', () => {
    main(['collect-and-fix'], deps({ gate: 1 }));
    expect(pushStatus().reason).toMatch(/^gate:commit failed on the tested commit/); // the clean-night status is never replaced by the early-exit one
    expect(pushStatus().gateTail).toContain('FAIL tests/repo/pin.test.ts');
    expect(pushStatus().gateFails).toContain('FAIL tests/repo/pin.test.ts');
    expect(out).toContain('| FAIL tests/repo/pin.test.ts');
  });
  it('stale target: red gate:commit on an older sha with main ahead and no PC green names the rule, runs no laptop gate and pushes nothing', () => {
    const lint = 'src/game/audio/arcade-audio-cues.test.ts\n  41:3  error  Promises must be awaited  @typescript-eslint/no-floating-promises\n';
    main(['collect-and-fix'], deps({ gate: 1, gateOut: lint }));
    const b = pushStatus().blockers.join(' ');
    expect(b).toContain('stale-target');
    expect(b).toContain('no-floating-promises');
    expect(b).toContain('arcade-audio-cues.test.ts');
    expect(b).toContain('no newer PC gate:commit green');
    expect(gates()).toHaveLength(1);
    expect(calls.filter((c) => c === 'corepack pnpm gate:fast')).toHaveLength(0);
    expect(pushes()).toEqual([]);
  });
  it('stale target: the newest PC gate:commit green on main is pushed instead of the red sha (no laptop gate)', () => {
    main(['collect-and-fix'], deps({ gate: 1, pcGreen: PCGREEN }));
    expect(pushes()).toEqual([`git push origin ${PCGREEN}:main`]);
    expect(pushStatus()).toMatchObject({ pushed: true, pushedSha: PCGREEN });
    expect(gates()).toHaveLength(1);
  });
  it('stale target with the 2026-12-11 lint red (no-floating-promises): the PC-green fixed sha is pushed, not the old tested sha', () => {
    const lint = 'src/game/audio/arcade-audio-cues.test.ts\n  41:3  error  Promises must be awaited  @typescript-eslint/no-floating-promises\n';
    main(['collect-and-fix'], deps({ gate: 1, gateOut: lint, pcGreen: PCGREEN }));
    expect(pushes()).toEqual([`git push origin ${PCGREEN}:main`]);
    expect(pushes().join(' ')).not.toContain(SHA);
    expect(pushStatus()).toMatchObject({ pushed: true, pushedSha: PCGREEN, blockers: [] });
  });
  it('a red gate:commit keeps the last 40 lines, not fewer', () => {
    expect(GATE_TAIL_LINES).toBe(40);
    main(['collect-and-fix'], deps({ gate: 1, gateOut: Array.from({ length: 60 }, (_, i) => `line ${String(i + 1)}`).join('\n') }));
    const t = pushStatus().gateTail ?? [];
    expect(t).toHaveLength(40);
    expect(t[0]).toBe('line 21');
    expect(t[39]).toBe('line 60');
  });
  it('nightly:status prints the blocker and the gate tail of the latest skipped push', () => {
    main(['collect-and-fix'], deps({ gate: 1 }));
    const lines: string[] = [];
    nightlyStatus({ statusDir: join(dir, 'gate'), now: () => new Date(2026, 10, 20, 3, 0, 0), out: (t: string) => lines.push(t) } as unknown as E2eDeps);
    const text = lines.join('');
    expect(text.split('\n')[0]).toMatch(/^verdict: /); // the verdict line comes first (nightly-status-verdict-line)
    expect(text.split('\n')[1]).toMatch(/^NOT PUSHED: /);
    expect(text).toContain('gate:commit failed on the tested commit');
    expect(text).toContain('| FAIL tests/repo/pin.test.ts');
  });
  it('a blocked night dispatches no Pages build', () => {
    expect(main(['collect-and-fix'], deps({ ahead: '0' }))).toBe(0);
    expect(calls.filter((c) => c.startsWith('gh '))).toEqual([]);
  });
  it('known-red only night also pushes', () => {
    expect(main(['collect-and-fix'], deps({ reds: ['opens'], known: ['opens'] }))).toBe(0);
    expect(pushes()).toEqual([`git push origin ${SHA}:main`]);
    expect(pushStatus()).toMatchObject({ verdict: 'known-red', pushed: true });
  });
  it('main moved after the tested sha (ancestor): gate in the nightly wt, no temp worktree, push the tested sha, report the untested count', () => {
    expect(main(['collect-and-fix'], deps({ head: OTHER, moved: true }))).toBe(0);
    expect(calls.filter((c) => c.startsWith('git worktree'))).toEqual([]);
    expect(gates()).toHaveLength(1);
    expect(pushes()).toEqual([`git push origin ${SHA}:main`]);
    expect(pushes().join(' ')).not.toMatch(/--force| -f\b|\+|HEAD:main/);
    expect(pushStatus()).toMatchObject({ pushed: true, untestedLocal: 3 });
  });
  it('dirty main checkout and main 20 commits past the tested sha: still pushes exactly T:main, plain, never reads the tree', () => {
    expect(main(['collect-and-fix'], deps({ dirty: true, head: OTHER, moved: true }))).toBe(0);
    expect(pushes()).toEqual([`git push origin ${SHA}:main`]);
    expect(calls.some((c) => c.startsWith('git status') || c.startsWith('git symbolic-ref'))).toBe(false);
  });
  it('the tested run is already inside origin/main: gate the tip of main and push exactly it (plain fast-forward)', () => {
    expect(main(['collect-and-fix'], deps({ contained: true, ahead: '0' }))).toBe(0);
    expect(gates()).toHaveLength(1);
    expect(calls).toContain(`git checkout --detach --force ${OTHER}`);
    expect(pushes()).toEqual([`git push origin ${OTHER}:main`]);
    expect(pushStatus()).toMatchObject({ pushed: true, untestedLocal: 0 });
  });
  it('the tested run is inside origin/main and main has nothing newer: nothing pushed', () => {
    main(['collect-and-fix'], deps({ contained: true, ahead: '0', tipAhead: '0' }));
    expect(pushes()).toEqual([]);
    expect(pushStatus().pushed).toBe(false);
  });
  it('the tip of main is not pushed when its gate:commit fails', () => {
    main(['collect-and-fix'], deps({ contained: true, ahead: '0', gate: 1 }));
    expect(pushes()).toEqual([]);
  });
  it('gate:commit runs in the nightly worktree, not the main checkout', () => {
    main(['collect-and-fix'], deps({}));
    expect(cwds.filter((c) => c.startsWith('corepack pnpm gate:commit --full --force'))).toEqual([`corepack pnpm gate:commit --full --force @ ${join(dir, '.scratch', 'nightly-wt')}`]);
  });
  it('the nightly worktree on another sha is moved to the tested sha and installed first', () => {
    main(['collect-and-fix'], deps({ wtHead: OTHER }));
    const i = calls.indexOf(`git checkout --detach --force ${SHA}`);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(calls[i + 1]).toContain('pnpm install --frozen-lockfile');
    expect(pushes()).toEqual([`git push origin ${SHA}:main`]);
  });
  it('a precheck failure recorded for the tested sha blocks with its tail, no second gate run', () => {
    main(['collect-and-fix'], deps({ precheck: { sha: SHA, pass: false, tail: ['FAIL tests/repo/pin.test.ts'] } }));
    expect(gates()).toEqual([]);
    expect(pushes()).toEqual([]);
    expect(pushStatus().gateTail).toEqual(['FAIL tests/repo/pin.test.ts']);
    expect(pushStatus().blockers.join(' ')).toMatch(/precheck/);
  });
  it('PC gate note: clean night + PC red on T pushes and is labelled pc-only-red, with no host or URL', () => {
    writeFileSync(join(dir, 'gate', 'pc-gate-status.json'), JSON.stringify({ sha: SHA, state: 'red', failed: ['tests/e2e/a.spec.ts'], firstRedSha: SHA, freeze: { on: false, reason: '' }, updatedAt: new Date(2026, 10, 20, 1, 0, 0).toISOString(), failure: { stage: 'e2e' } }));
    main(['collect-and-fix'], deps({}));
    expect([pushes(), pushStatus().pcGate]).toMatchObject([[`git push origin ${SHA}:main`], { label: 'pc-only-red', shaMatch: 'exact', stage: 'e2e', failing: ['tests/e2e/a.spec.ts'] }]);
    expect(JSON.stringify([out, pushStatus().pcGate])).not.toMatch(/https?:|@|\b\d+\.\d+\.\d+\.\d+\b/);
  });
  it('PC gate note: gate red + PC green does not push and is labelled mac-only-red', () => {
    writeFileSync(join(dir, 'gate', 'pc-gate-status.json'), JSON.stringify({ sha: SHA, state: 'pass', failed: [], freeze: { on: false, reason: '' } }));
    main(['collect-and-fix'], deps({ gate: 1 }));
    expect([pushes(), pushStatus().pcGate?.label]).toEqual([[], 'mac-only-red']);
  });
  it('PC gate note: an early exit status carries pcGate', () => {
    writeFileSync(join(dir, 'gate', 'pc-gate-status.json'), JSON.stringify({ sha: SHA, state: 'pass', failed: [] }));
    recordEarlyExit({ statusDir: join(dir, 'gate'), now: () => new Date(2026, 10, 20, 2), out: () => undefined }, SHA, 'no run', '2000-01-01');
    expect(pushStatus().pcGate).toMatchObject({ view: 'pc-green', shaMatch: 'exact', label: 'no-mac-verdict' });
  });
  it('a precheck failure for another sha is ignored', () => {
    main(['collect-and-fix'], deps({ precheck: { sha: OTHER, pass: false } }));
    expect(pushes()).toEqual([`git push origin ${SHA}:main`]);
  });
  it('a failed gate:commit writes its full output to nightly-push-gate.log', () => {
    main(['collect-and-fix'], deps({ gate: 1, gateOut: 'full\noutput\n' }));
    expect(readFileSync(join(dir, 'gate', 'nightly-push-gate.log'), 'utf8')).toContain('full\noutput');
  });
  it('main moved and the gate fails: no push', () => {
    expect(main(['collect-and-fix'], deps({ head: OTHER, moved: true, gate: 1 }))).toBe(0);
    expect(pushes()).toEqual([]);
  });
  it('a new red goes to the fix loop, no plain push and no gate:commit', () => {
    expect(main(['collect-and-fix'], deps({ reds: ['a', 'b', 'c', 'd'] }))).toBe(0);
    expect(pushes()).toEqual([]);
    expect(gates()).toEqual([]);
    expect(readFileSync(join(dir, 'gate', 'nightly-fix-status.json'), 'utf8')).toContain('needs-human');
  });
  it('diverged origin/main: no gate, no push', () => {
    expect(main(['collect-and-fix'], deps({ diverged: true }))).toBe(0);
    expect(gates()).toEqual([]);
    expect(pushes()).toEqual([]);
    expect(pushStatus().blockers.join(' ')).toMatch(/diverged/);
  });
  it('gate:commit red, history changed or nothing ahead: no push', () => {
    for (const n of [{ gate: 1 }, { head: OTHER }, { ahead: '0' }, { env: { CI: '1' } }] as Night[]) {
      calls = [];
      writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(pendingStatus(SHA, 'raw-1', new Date(2026, 10, 19, 23, 0, 0).toISOString())));
      expect(main(['collect-and-fix'], deps(n))).toBe(0);
      expect(pushes()).toEqual([]);
      expect(pushStatus().pushed).toBe(false);
    }
  });
  it('the 09:00 report includes the push result', () => {
    main(['collect-and-fix'], deps({}));
    expect(main(['report'], deps({}))).toBe(0);
    expect(readFileSync(join(dir, 'gate', 'nightly-morning-report.md'), 'utf8')).toMatch(/^# .*\n\nPUSHED [0-9a-f]{7} to origin\/main\n/);
    expect(readFileSync(join(dir, 'gate', 'nightly-morning-report.md'), 'utf8')).toContain('untested local commits on main: 0');
  });
  describe('load-induced timeout (night 2026-12-23: only "Test timed out" at load1 ~129)', () => {
    const TIMEOUT_OUT = ' FAIL   core  src/core/a.test.ts > x\nError: Test timed out in 240000ms.\n  FAIL test         2253 s\n';
    /** Gate answers in order; every other command goes to the shared fake runner. */
    const withGates = (gates: Array<{ code: number; stdout: string }>, load: number): FixDeps & { load1: () => number } => {
      const d = deps({});
      const base = d.run;
      let i = 0;
      return {
        ...d,
        load1: () => load,
        run: (cmd, args, cwd, env, t) => {
          if (`${cmd} ${args.join(' ')}` === 'corepack pnpm gate:commit --full --force') {
            calls.push('corepack pnpm gate:commit --full --force');
            const g = gates[Math.min(i++, gates.length - 1)] ?? { code: 0, stdout: '' };
            return { ...g, stderr: '' };
          }
          if (`${cmd} ${args.join(' ')}`.startsWith('corepack pnpm exec vitest run ')) {
            calls.push(`rerun ${args.slice(4).join(' ')}`);
            const g = gates[Math.min(i++, gates.length - 1)] ?? { code: 0, stdout: '' };
            return { ...g, stderr: '' };
          }
          return base(cmd, args, cwd, env, t);
        },
      };
    };
    const reruns = (): string[] => calls.filter((c) => c.startsWith('rerun '));
    it('a timeout-only red at high load reruns only the timed-out files; a green re-run pushes', () => {
      main(['collect-and-fix'], withGates([{ code: 1, stdout: TIMEOUT_OUT }, { code: 0, stdout: '' }], 129));
      expect(gates()).toHaveLength(1);
      expect(reruns()).toEqual(['rerun src/core/a.test.ts']);
      expect(pushStatus()).toMatchObject({ pushed: true });
      expect(out).toContain('load-induced timeout');
    });
    it('still red after the one re-run: not pushed, labelled load-induced timeout, one gate and one targeted rerun', () => {
      main(['collect-and-fix'], withGates([{ code: 1, stdout: TIMEOUT_OUT }], 129));
      expect(gates()).toHaveLength(1);
      expect(reruns()).toHaveLength(1);
      expect(pushStatus().pushed).toBe(false);
      expect(pushStatus().blockers.join('\n')).toContain('load-induced timeout');
    });
    it('the same red on an idle Mac is not retried', () => {
      main(['collect-and-fix'], withGates([{ code: 1, stdout: TIMEOUT_OUT }], 2));
      expect(gates()).toHaveLength(1);
      expect(pushStatus().blockers.join('\n')).not.toContain('load-induced');
    });
    it('a real assertion red at high load is not retried', () => {
      main(['collect-and-fix'], withGates([{ code: 1, stdout: ' FAIL   repo  tests/repo/a.test.ts > x\nAssertionError: no\n' }], 129));
      expect(gates()).toHaveLength(1);
    });
  });
});
