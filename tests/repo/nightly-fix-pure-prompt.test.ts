import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildPrompt, claudeArgs, claudeEnv, DENIED_TOOLS, noPushEnv, extractFailures, parseTriage, scrub, specPath, TOOLS, morningReport, type FixStatus, type LandInput, LAND_MARGIN_MS, GATE_ESTIMATE_MS, canStartVerify, verifyVerdict, needsFullRun, integrationRefusals, landBlockers, mergedBranchName } from '../../tools/ci/nightly-fix-logic';
import type { PushStatus } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';

describe('prompt, triage line, sandbox and env', () => {
  const f = { file: 'menu.spec.ts', title: 'opens', message: 'Timeout 5000ms', tracePath: 'trace.zip' };
  it('prompt has spec, title, error, trace and the hard stops', () => {
    const p = buildPrompt(f, 2, 'still red');
    for (const s of ['tests/e2e/menu.spec.ts', 'opens', 'Timeout 5000ms', 'trace.zip', 'src/core', 'tests/fixtures', 'SIM_VERSION', 'tools/**', 'Round 2', 'still red']) expect(p).toContain(s);
  });
  it('parses the TRIAGE line, else none', () => {
    expect(parseTriage('x\nTRIAGE: {"verdict":"flaky","reason":"r"}\n')).toEqual({ verdict: 'flaky', reason: 'r' });
    expect(parseTriage('TRIAGE: {"verdict":"bogus"}').verdict).toBe('none');
    expect(parseTriage('nothing').verdict).toBe('none');
  });
  it('claude is sandboxed: no user or project settings, file tools only, budget cap, no shell', () => {
    const a = claudeArgs('p');
    expect(a.slice(0, 2)).toEqual(['-p', 'p']);
    expect(a).toContain('--restricted');
    expect(a).not.toContain('--setting-sources');
    expect(a[a.indexOf('--permission-prompts') + 1]).toBe('none');
    expect(a[a.indexOf('--model') + 1]).toBe('sonnet');
    const deny = (JSON.parse(a[a.indexOf('--settings') + 1] ?? '{}') as { permissions: { deny: string[] } }).permissions.deny;
    expect(deny).toEqual(expect.arrayContaining(['Edit(node_modules/**)', 'Write(node_modules/**)', 'Edit(.claude/**)', 'Write(.claude/**)']));
    expect(a).toContain('--strict-mcp-config');
    expect(a).toContain('--max-budget-usd');
    expect(a).not.toContain('--allowedTools');
    expect(a[a.indexOf('--tools') + 1]).toBe(TOOLS.join(','));
    expect(TOOLS.join(' ')).not.toMatch(/Bash|WebFetch|vitest/);
    expect(DENIED_TOOLS).toContain('Bash');
  });
  it('child env is an allowlist with pushes disabled', () => {
    const e = claudeEnv({ PATH: '/bin', HOME: '/h', SSH_AUTH_SOCK: '/s', GITHUB_TOKEN: 't', GIT_DIR: 'x', ANTHROPIC_API_KEY: 'k' });
    expect(e).toMatchObject({ PATH: '/bin', HOME: '/h', ANTHROPIC_API_KEY: 'k', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'remote.origin.pushurl', GIT_CONFIG_VALUE_0: 'disabled:' });
    for (const k of ['SSH_AUTH_SOCK', 'GITHUB_TOKEN', 'GIT_DIR']) expect(e).not.toHaveProperty(k);
  });
  it('re-run and gate env: no credentials, pushes disabled', () => {
    const e = noPushEnv({ PATH: '/bin', SSH_AUTH_SOCK: '/s', GITHUB_TOKEN: 't', GH_TOKEN: 'g', GIT_ASKPASS: 'a' });
    expect(e).toMatchObject({ PATH: '/bin', GIT_CONFIG_KEY_0: 'remote.origin.pushurl', GIT_CONFIG_VALUE_0: 'disabled:', TTE_CPU_SLOT_SKIP: '1' });
    for (const k of ['SSH_AUTH_SOCK', 'GITHUB_TOKEN', 'GH_TOKEN', 'GIT_ASKPASS']) expect(e).not.toHaveProperty(k);
  });
  it('specPath adds tests/e2e once', () => {
    expect(specPath('a.spec.ts')).toBe('tests/e2e/a.spec.ts');
    expect(specPath('tests/e2e/a.spec.ts')).toBe('tests/e2e/a.spec.ts');
  });
  it('extracts error (scrubbed of ANSI, hosts and absolute paths) and the trace name', () => {
    const msg = '\u001b[31mboom\u001b[0m at /Users/bob/repo/src/a.ts:1 and /srv/x/y.ts on 10.1.2.3 (tests/e2e/a.spec.ts:5) http://localhost:4173/a/b';
    const json = { suites: [{ file: 'a.spec.ts', specs: [{ title: 't', tests: [{ results: [{ status: 'failed', errors: [{ message: msg }], attachments: [{ name: 'trace', path: '/p/t.zip' }] }] }] }] }] };
    const [r] = extractFailures(json, [{ file: 'a.spec.ts', title: 't' }]);
    expect(r?.tracePath).toBe('t.zip');
    expect(r?.message).toContain('boom');
    expect(r?.message).toContain('tests/e2e/a.spec.ts:5');
    expect(r?.message).toContain('http://localhost:4173/a/b');
    for (const bad of ['/Users/bob', '/srv/x', '10.1.2.3', '\u001b']) expect(r?.message).not.toContain(bad);
    expect(scrub('C:\\Users\\bob\\x.ts')).toBe('<path>');
    expect(extractFailures(json, [{ file: 'a.spec.ts', title: 'gone' }])[0]?.message).toMatch(/no error text/);
  });
});

describe('group-run helper', () => {
  it('kills the process group on timeout and reports it', () => {
    const t0 = Date.now();
    const r = spawnSync(process.execPath, ['--import', 'tsx', resolve('tools/ci/group-run.ts'), resolve('.'), '400', 'sh', '-c', 'sleep 30 & wait'], { encoding: 'utf8', timeout: 20_000 });
    const o = JSON.parse(r.stdout.trim()) as { timedOut: boolean; signal: string | null };
    expect(o.timedOut).toBe(true);
    expect(o.signal).toBe('SIGKILL');
    expect(Date.now() - t0).toBeLessThan(15_000);
  });
});

describe('one-screen morning report (pure render)', () => {
  it('ignores push and fix statuses from another sha (stale files)', () => {
    const S = 'a'.repeat(40);
    const OLD = 'b'.repeat(40);
    const night = finishStatus(pendingStatus(S, 'r', 's'), 1, { passed: 5, failed: [{ file: 'menu.spec.ts', title: 'opens' }], flaky: [] }, [], 'f', 'PC');
    const stalePush: PushStatus = { schema: 1, verdict: 'green', sha: OLD, pushed: true, blockers: [], untestedLocal: 0, finishedAt: 't' };
    const staleFix: FixStatus = { schema: 1, state: 'fixed-pushed', sha: OLD, finishedAt: 't', pushed: true, results: [], blockers: [], pushedSha: OLD };
    const t = morningReport({ status: night, fix: staleFix, push: stalePush, nowMs: Date.now() });
    expect(t[0]).toMatch(/^NOT PUSHED/);
    expect(t.join('\n')).not.toContain('bbbbbbb');
    const same = morningReport({ status: night, fix: { ...staleFix, sha: S, pushedSha: S }, push: undefined, nowMs: Date.now() });
    expect(same[0]).toBe('PUSHED aaaaaaa to origin/main');
  });
  const SHA = 'a'.repeat(40);
  const night = (failed: { file: string; title: string }[]) => finishStatus(pendingStatus(SHA, 'r', 's'), 1, { passed: 5, failed, flaky: [] }, [], 'f', 'PC');
  const fix = (state: FixStatus['state'], pushed: boolean, results: FixStatus['results'], extra: Partial<FixStatus> = {}): FixStatus => ({ schema: 1, state, sha: SHA, finishedAt: '2026-11-25T03:00:00.000Z', pushed, results, blockers: [], ...extra });
  const pushed: PushStatus = { schema: 1, verdict: 'known-red', sha: SHA, pushed: true, blockers: [], untestedLocal: 2, finishedAt: 't' };
  const now = new Date('2026-11-25T08:00:00Z').getTime();

  it('surfaces the claude preflight blocker at the top even behind another push blocker', () => {
    const auth = 'claude not authenticated in the nightly env (see ~/.config/tte/claude-env): Not logged in';
    const p: PushStatus = { schema: 1, verdict: 'new-red', sha: SHA, pushed: false, blockers: ['gate:commit red'], untestedLocal: 0, finishedAt: 't' };
    const t = morningReport({ status: night([]), fix: fix('needs-human', false, [], { blockers: [auth] }), push: p, nowMs: now });
    expect(t[0]).toBe('NOT PUSHED: gate:commit red');
    expect(t[1]).toBe(`PREFLIGHT BLOCKER: ${auth}`);
  });
  it('pushed: first line PUSHED, count of untested local commits', () => {
    const t = morningReport({ status: night([]), fix: undefined, push: pushed, nowMs: now });
    expect(t[0]).toBe('PUSHED aaaaaaa to origin/main');
    expect(t.at(-1)).toBe('untested local commits on main: 2');
  });
  it('needs-human: table row with tier, class, rounds, last 3 error lines, the e2e command and the kept branch', () => {
    const f = fix('needs-human', false, [{ file: 'match-end.spec.ts', title: 'ends | cleanly', outcome: 'needs-human', rounds: 3, reason: 'r', tier: 'P0', errorTail: ['e1', 'e2', 'e3'] }], { blockers: ['3 rounds failed'], keptBranch: 'nightly-fix-kept/2026-11-25' });
    const t = morningReport({ status: night([{ file: 'match-end.spec.ts', title: 'x' }]), fix: f, push: undefined, nowMs: now });
    expect(t[0]).toBe('NOT PUSHED: 3 rounds failed');
    expect(t).toContain('| tests/e2e/match-end.spec.ts | ends / cleanly | P0 | real | 3 | needs-human | e1 / e2 / e3 |');
    expect(t).toContain('  - ends / cleanly'.replace('/', '|') + ': corepack pnpm e2e -- tests/e2e/match-end.spec.ts');
    expect(t.join('\n')).toContain('branch nightly-fix-kept/2026-11-25');
  });
  it('gate red: reason is first line and the gate tail is shown', () => {
    const p: PushStatus = { ...pushed, pushed: false, blockers: ['gate:commit failed on the tested commit'], gateTail: ['FAIL a.test.ts', 'boom'] };
    const t = morningReport({ status: night([]), fix: undefined, push: p, nowMs: now });
    expect(t[0]).toBe('NOT PUSHED: gate:commit failed on the tested commit');
    expect(t).toContain('  | FAIL a.test.ts');
  });
  it('all flaky/P2: proposes known-red JSON, nothing to rerun, no host leaks', () => {
    const f = fix('fixed-pushed', true, [
      { file: 'a.spec.ts', title: 'flaky one', outcome: 'flaky', rounds: 0, reason: 'passed on retry', tier: 'P1' },
      { file: 'b.spec.ts', title: 'p2 one', outcome: 'p2-record', rounds: 0, reason: 'ssh://user@10.0.0.5/x', tier: 'P2', errorTail: ['at ssh://user@10.0.0.5/x'] },
    ]);
    const t = morningReport({ status: night([]), fix: f, push: undefined, nowMs: now });
    const text = t.join('\n');
    expect(t[0]).toBe('PUSHED aaaaaaa to origin/main');
    expect(text).toContain('flaky-on-retry');
    expect(text).toContain('"file":"tests/e2e/a.spec.ts","titleIncludes":"flaky one","tier":"P1","firstSeen":"2026-11-25"');
    expect(text).not.toContain('corepack pnpm e2e --');
    expect(text).not.toContain('10.0.0.5');
  });
});

describe('WP3a verify and landing logic (pure)', () => {
  const at = (h: number, m = 0): Date => new Date(2026, 10, 25, h, m, 0, 0);
  const pass = (t: { file: string; title: string }): { suites: unknown[] } => ({ suites: [{ file: t.file, specs: [{ title: t.title, tests: [{ status: 'expected', results: [{ status: 'passed' }] }] }] }] });
  const fail = (t: { file: string; title: string }): { suites: unknown[] } => ({ suites: [{ file: t.file, specs: [{ title: t.title, tests: [{ status: 'unexpected', results: [{ status: 'failed' }] }] }] }] });
  const join2 = (...p: { suites: unknown[] }[]): unknown => ({ suites: p.flatMap((x) => x.suites) });
  const a = { file: 'a.spec.ts', title: 'a' };
  const b = { file: 'b.spec.ts', title: 'b' };

  it('constants: 5 min land margin, gate estimate 15 min', () => {
    expect(LAND_MARGIN_MS).toBe(5 * 60_000);
    expect(GATE_ESTIMATE_MS).toBe(15 * 60_000);
  });
  it('canStartVerify needs rerun + gate + margin (60 min) before the 07:00 stop', () => {
    expect(canStartVerify(at(1).getTime(), at(5, 59))).toBe(true);
    expect(canStartVerify(at(1).getTime(), at(6, 1))).toBe(false);
  });
  it('verifyVerdict: all todo green and no new red', () => {
    const v = verifyVerdict({ child: { code: 0 }, json: join2(pass(a), pass(b)), todo: [a, b], baseline: [a, b], known: [] });
    expect(v).toMatchObject({ ran: true, green: true, greenCount: 2, newReds: [] });
  });
  it('verifyVerdict: exit 0 with a todo not passed is not green; a red outside the baseline is new', () => {
    const c = { file: 'c.spec.ts', title: 'c' };
    const v = verifyVerdict({ child: { code: 1 }, json: join2(pass(a), fail(b), fail(c)), todo: [a, b], baseline: [a, b], known: [] });
    expect(v.green).toBe(false);
    expect(v.greenCount).toBe(1);
    expect(v.newReds).toEqual([c]);
    expect(verifyVerdict({ child: { code: 0 }, json: { suites: [] }, todo: [a], baseline: [a], known: [] }).green).toBe(false);
  });
  it('verifyVerdict: router stop, signal, timeout, or no JSON is not ran', () => {
    for (const child of [{ code: 95 }, { code: 0, signal: 'SIGTERM' }, { code: 1, timedOut: true }, { code: 2 }]) expect(verifyVerdict({ child, json: pass(a), todo: [a], baseline: [], known: [] }).ran).toBe(false);
    expect(verifyVerdict({ child: { code: 0 }, json: undefined, todo: [a], baseline: [], known: [] }).ran).toBe(false);
  });
  it('needsFullRun: only when the diff leaves the re-run spec files', () => {
    expect(needsFullRun(['tests/e2e/a.spec.ts'], ['a.spec.ts'])).toBe(false);
    expect(needsFullRun(['tests/e2e/a.spec.ts', 'src/game/x.ts'], ['tests/e2e/a.spec.ts'])).toBe(true);
    expect(needsFullRun(['tests/e2e/other.spec.ts'], ['a.spec.ts'])).toBe(true);
    expect(needsFullRun([], ['a.spec.ts'])).toBe(false);
  });
  it('integrationRefusals: empty when all is well, one reason per violated condition', () => {
    const ok = { msLeft: 3600_000, mainCheckedOutHere: true, headIsMain: true, trackedClean: true, operationsInProgress: [], testedIsAncestor: true, mergeTreeClean: true, markersClean: true, forbidden: [] };
    expect(integrationRefusals(ok)).toEqual([]);
    expect(integrationRefusals({ ...ok, mergeTreeClean: undefined, markersClean: undefined })).toEqual([]);
    expect(integrationRefusals({ ...ok, msLeft: 1000 })).toHaveLength(1);
    expect(integrationRefusals({ ...ok, trackedClean: false, headIsMain: false })).toHaveLength(2);
    expect(integrationRefusals({ ...ok, operationsInProgress: ['MERGE_HEAD'] })[0]).toContain('MERGE_HEAD');
    expect(integrationRefusals({ ...ok, testedIsAncestor: false, mergeTreeClean: false, markersClean: false, mainCheckedOutHere: false })).toHaveLength(4);
    expect(integrationRefusals({ ...ok, forbidden: ['tools/x.ts'] })[0]).toContain('tools/x.ts');
  });
  it('landBlockers: empty when every condition holds, each failing one blocks', () => {
    const ok: LandInput = { shaIsHex: true, noEnvOverride: true, beforeDeadline: true, sameSpecsGreen: true, gateCommitOk: true, collateralOk: true, mergeOk: true, integrated: true, originIsAncestor: true, hasCommits: true };
    expect(landBlockers(ok)).toEqual([]);
    for (const k of Object.keys(ok) as (keyof LandInput)[]) expect(landBlockers({ ...ok, [k]: false }), k).toHaveLength(1);
    expect(landBlockers({ ...ok, originIsAncestor: false })[0]).toContain('never forced');
  });
  it('mergedBranchName: base, then -2 .. -19, then undefined', () => {
    expect(mergedBranchName('2026-11-25', () => false)).toBe('nightly-fix-merged/2026-11-25');
    const taken = new Set(['nightly-fix-merged/2026-11-25', 'nightly-fix-merged/2026-11-25-2']);
    expect(mergedBranchName('2026-11-25', (n) => taken.has(n))).toBe('nightly-fix-merged/2026-11-25-3');
    expect(mergedBranchName('2026-11-25', () => true)).toBeUndefined();
  });
  it('morningReport headline prefers pushedSha over sha', () => {
    const f: FixStatus = { schema: 1, state: 'fixed-pushed', sha: 'a'.repeat(40), finishedAt: '2026-11-25T03:00:00.000Z', pushed: true, results: [], blockers: [], pushedSha: 'b'.repeat(40), mergeSha: 'b'.repeat(40) };
    expect(morningReport({ status: undefined, fix: f, push: undefined, nowMs: 0 })[0]).toBe('PUSHED bbbbbbb to origin/main');
    const noPushed: FixStatus = { schema: 1, state: 'fixed-pushed', sha: f.sha, finishedAt: f.finishedAt, pushed: true, results: [], blockers: [] };
    expect(morningReport({ status: undefined, fix: noPushed, push: undefined, nowMs: 0 })[0]).toBe('PUSHED aaaaaaa to origin/main');
  });
});
