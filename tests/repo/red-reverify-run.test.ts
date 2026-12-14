import { describe, expect, it } from 'vitest';
import type { EvidenceRow } from '../../tools/ci/evidence';
import { parseReverifyArgs, reverify, routerEnv, type ReverifyStatus, type RunDeps } from '../../tools/ci/red-reverify-run';

const B = 'b'.repeat(40);
const S = 's'.repeat(40);

function mk(over: Partial<RunDeps> = {}, exit = 0): { d: RunDeps; rows: EvidenceRow[]; calls: { cmd: string; args: string[]; env: NodeJS.ProcessEnv }[]; status: ReverifyStatus[]; gits: string[][] } {
  const rows: EvidenceRow[] = [];
  const calls: { cmd: string; args: string[]; env: NodeJS.ProcessEnv }[] = [];
  const status: ReverifyStatus[] = [];
  const gits: string[][] = [];
  const d: RunDeps = {
    repo: '/repo', env: { PATH: 'p', TTE_ALLOW_MAC_E2E: '1', TTE_E2E_LOCAL: '1', CI: '1' },
    now: () => new Date('2026-12-14T12:00:00Z'), localMinutes: () => 12 * 60,
    readNightly: () => ({ state: 'red', sha: B, unrecorded: [{ file: 'tests/e2e/x.spec.ts' }] }),
    readLastGreen: () => S, readEvidence: () => [], appendEvidence: (r) => rows.push(r),
    // S is not an ancestor of origin/main (it is ahead of it); every other git call succeeds.
    git: (args) => { gits.push(args); return { code: args[0] === 'merge-base' && args[3] === 'origin/main' ? 1 : 0, stdout: args[0] === 'rev-parse' ? 'tree1\n' : '' }; },
    run: (cmd, args, _cwd, env) => { calls.push({ cmd, args, env }); return args.includes('tools/ci/e2e-route.ts') ? exit : 0; },
    readResult: () => ({ runSha: S, headSha: S, verdict: 'ok', machine: 'pc', knownRed: false }),
    writeStatus: (s) => status.push(s), out: () => undefined,
    ...over,
  };
  return { d, rows, calls, status, gits };
}

describe('reverify', () => {
  it('runs the router --pc-only with the Mac-forcing env removed, and records an ok row', () => {
    const { d, rows, calls, gits } = mk();
    expect(reverify(d, { deadline: false, dryRun: false })).toBe(0);
    const r = calls.find((c) => c.args.includes('tools/ci/e2e-route.ts'));
    expect(r?.args).toContain('--pc-only');
    expect(calls.flatMap((c) => c.args)).not.toContain('--local');
    for (const k of ['TTE_ALLOW_MAC_E2E', 'TTE_E2E_LOCAL', 'CI']) expect(r?.env).not.toHaveProperty(k);
    expect(r?.args.slice(-1)).toEqual(['tests/e2e/x.spec.ts']);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ check: 'e2e-specs', sha: S, tree: 'tree1', verdict: 'ok', ranOn: 'pc', reverifyOf: B, specs: ['tests/e2e/x.spec.ts'] });
    expect(gits.filter((g) => g[0] === 'worktree' && g[1] === 'remove').length).toBeGreaterThan(1);
  });
  it('records not-run for a Mac result', () => {
    const { d, rows } = mk({ readResult: () => ({ runSha: S, headSha: S, verdict: 'ok', machine: 'mac', knownRed: false }) });
    expect(reverify(d, { deadline: false, dryRun: false })).toBe(1);
    expect(rows[0]).toMatchObject({ verdict: 'not-run', ranOn: 'mac' });
  });
  it('records not-run for exit 99 and for another head sha', () => {
    const a = mk({}, 99);
    reverify(a.d, { deadline: false, dryRun: false });
    expect(a.rows[0]?.verdict).toBe('not-run');
    const b = mk({ readResult: () => ({ runSha: 'z'.repeat(40), headSha: 'y'.repeat(40), verdict: 'ok', machine: 'pc', knownRed: false }) });
    reverify(b.d, { deadline: false, dryRun: false });
    expect(b.rows[0]?.verdict).toBe('not-run');
  });
  it('records ok when the PC tested a same-tree snapshot (runSha differs, headSha is S)', () => {
    const a = mk({ readResult: () => ({ runSha: '1f9ecf9'.padEnd(40, '1'), headSha: S, verdict: 'ok', machine: 'pc', knownRed: false }) });
    expect(reverify(a.d, { deadline: false, dryRun: false })).toBe(0);
    expect(a.rows[0]).toMatchObject({ verdict: 'ok', ranOn: 'pc' });
    expect(a.rows[0]?.logRef).toContain('runSha=1f9ecf9');
  });
  it('records a PC red, with knownRed when the result says so', () => {
    const a = mk({ readResult: () => ({ runSha: S, headSha: S, verdict: 'ok', machine: 'pc', knownRed: true }) }, 1);
    reverify(a.d, { deadline: false, dryRun: false });
    expect(a.rows[0]).toMatchObject({ verdict: 'red', knownRed: true });
    const b = mk({}, 1);
    reverify(b.d, { deadline: false, dryRun: false });
    expect(b.rows[0]?.verdict).toBe('red');
    expect(b.rows[0]?.knownRed).toBeUndefined();
  });
  it('dry run and skip run nothing and write a status', () => {
    const a = mk();
    expect(reverify(a.d, { deadline: false, dryRun: true })).toBe(0);
    expect(a.calls).toEqual([]);
    expect(a.status[0]?.outcome).toBe('dry-run');
    const b = mk({ localMinutes: () => 60 });
    reverify(b.d, { deadline: false, dryRun: false });
    expect(b.calls).toEqual([]);
    expect(b.status[0]?.outcome).toBe('skipped');
  });
  it('routerEnv strips the three variables only', () => {
    expect(routerEnv({ A: '1', CI: '1', TTE_E2E_LOCAL: '1', TTE_ALLOW_MAC_E2E: '1' })).toEqual({ A: '1' });
  });
  it('parseReverifyArgs is strict', () => {
    const usage = { ok: false, error: 'usage: red-reverify-run.ts [--deadline] [--dry-run]' };
    expect(parseReverifyArgs(['--dryrun'])).toEqual(usage);
    expect(parseReverifyArgs(['--help'])).toEqual(usage);
    expect(parseReverifyArgs(['--deadline', '--dry-run'])).toEqual({ ok: true, deadline: true, dryRun: true });
    expect(parseReverifyArgs(['--', '--dry-run'])).toEqual({ ok: true, deadline: false, dryRun: true });
    expect(parseReverifyArgs([])).toEqual({ ok: true, deadline: false, dryRun: false });
  });
  it('a throwing readResult is a not-run row, outcome not-run and exit 1', () => {
    const { d, rows, status } = mk({ readResult: () => { throw new SyntaxError('Unexpected end of JSON input'); } });
    expect(reverify(d, { deadline: false, dryRun: false })).toBe(1);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ verdict: 'not-run' });
    expect(status.at(-1)?.outcome).toBe('not-run');
  });
});
