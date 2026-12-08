import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { appendEvidence, type EvidenceRow } from '../../tools/ci/evidence';
import { pushToMain, type PusherDeps } from '../../tools/ci/pusher';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('a');
const TREE = 'b'.repeat(40);
const ok = { code: 0, stdout: '', stderr: '' };
const scratch = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', 'pusher-shadow-'));
};
const row = (check: EvidenceRow['check']): EvidenceRow => ({ sha: SHA, tree: TREE, check, verdict: 'ok', coverage: 'full', ranOn: 'pc', at: 'now', logRef: 'l' });

async function run(e: EvidenceRow[] | 'throw' | 'notree', bind?: boolean, expectKind = 'pushed', noPath = false): Promise<{ lines: string; pushes: number; reasons?: string[]; dir: string; revParses: number }> {
  const dir = scratch();
  const path = join(dir, 'evidence.jsonl');
  if (Array.isArray(e)) for (const r of e) appendEvidence(r, path);
  let pushes = 0;
  let revParses = 0;
  let lines = '';
  const runner: PusherDeps['run'] = (_c, args) => {
    if (args[0] === 'rev-parse') {
      revParses += 1;
      if (e === 'throw') throw new Error('boom');
      return { ...ok, stdout: e === 'notree' ? '\n' : `${TREE}\n` };
    }
    if (args[0] === 'merge-base') return args[3] === 'origin/main' ? { ...ok, code: 1 } : ok;
    if (args[0] === 'push') pushes += 1;
    return ok;
  };
  const out = await pushToMain({
    env: {}, repo: '.', leaseDir: join(dir, 'locks'), run: runner, now: () => 1_000_000, sleep: () => Promise.resolve(), hardStopMs: 1_000_000,
    pidAlive: () => true, evidencePath: noPath ? undefined : path, bindEvidence: bind, out: (s) => { lines += s; },
  }, SHA, 'x');
  expect(out.kind).toBe(expectKind);
  return { lines, pushes, reasons: out.reasons, dir, revParses };
}

const shadowRows = (dir: string): Array<Record<string, unknown>> => readFileSync(join(dir, 'evidence-shadow.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Record<string, unknown>);

describe('pusher shadow evidence log', () => {
  it('appends a durable allow row beside the ledger', async () => {
    const r = await run([row('gate-commit'), row('e2e-full')]);
    expect(shadowRows(r.dir)).toMatchObject([{ sha: SHA, tree: TREE, verdict: 'allow', reasons: [], bound: false }]);
  });
  it('appends a durable refuse row with reasons, and bound when binding is on', async () => {
    const r = await run([], true, 'blocked');
    const rows = shadowRows(r.dir);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ verdict: 'refuse', bound: true });
    expect(JSON.stringify(rows[0]?.reasons)).toContain('gate-commit: no evidence');
  });
  it('no evidencePath: no row', async () => {
    const r = await run([], false, 'pushed', true);
    expect(existsSync(join(r.dir, 'evidence-shadow.jsonl'))).toBe(false);
  });
  it('an unwritable shadow log never changes the push', async () => {
    const dir = scratch();
    mkdirSync(join(dir, 'evidence-shadow.jsonl'));
    let pushes = 0;
    const runner: PusherDeps['run'] = (_c, args) => {
      if (args[0] === 'rev-parse') return { ...ok, stdout: `${TREE}\n` };
      if (args[0] === 'merge-base') return args[3] === 'origin/main' ? { ...ok, code: 1 } : ok;
      if (args[0] === 'push') pushes += 1;
      return ok;
    };
    const out = await pushToMain({ env: {}, repo: '.', leaseDir: join(dir, 'locks'), run: runner, now: () => 1_000_000, sleep: () => Promise.resolve(), hardStopMs: 1_000_000, pidAlive: () => true, evidencePath: join(dir, 'evidence.jsonl') }, SHA, 'x');
    expect(out.kind).toBe('pushed');
    expect(pushes).toBe(1);
  });
});

describe('pusher shadow evidence', () => {
  it('prints would refuse without evidence, and still pushes', async () => {
    const r = await run([]);
    expect(r.lines).toContain('evidence (shadow): would refuse');
    expect(r.lines).toContain('gate-commit: no evidence');
    expect(r.pushes).toBe(1);
  });
  it('prints would allow with full ok evidence', async () => {
    const r = await run([row('gate-commit'), row('e2e-full')]);
    expect(r.lines).toContain('would allow this push');
    expect(r.pushes).toBe(1);
  });
  it('a failing probe never blocks the push', async () => {
    const r = await run('throw');
    expect(r.lines).toContain('evidence (shadow): unavailable (boom)');
    expect(r.pushes).toBe(1);
  });
  it('bindEvidence true plus a refusing ledger: no push, reasons returned', async () => {
    const r = await run([], true, 'blocked');
    expect(r.pushes).toBe(0);
    expect(r.reasons?.join(';')).toContain('gate-commit: no evidence');
  });
  it('bindEvidence false plus the same ledger: still pushes', async () => {
    const r = await run([], false);
    expect(r.pushes).toBe(1);
    expect(r.reasons).toBeUndefined();
  });
  it('bindEvidence true plus a clean ledger: pushes', async () => {
    const r = await run([row('gate-commit'), row('e2e-full')], true);
    expect(r.pushes).toBe(1);
  });
  it('bindEvidence true plus an unknown tree: blocked with a named reason', async () => {
    const r = await run('notree', true, 'blocked');
    expect(r.pushes).toBe(0);
    expect(r.reasons?.join(';')).toContain('tree unknown');
  });
  it('bindEvidence true plus a throwing ledger read: blocked with a named reason', async () => {
    const r = await run('throw', true, 'blocked');
    expect(r.pushes).toBe(0);
    expect(r.reasons?.join(';')).toContain('ledger read failed');
  });
  it('bindEvidence true plus a missing evidencePath: blocked with a named reason', async () => {
    const r = await run([], true, 'blocked', true);
    expect(r.pushes).toBe(0);
    expect(r.reasons?.join(';')).toContain('evidencePath missing');
  });
  it('bindEvidence false: unknown tree, throwing read and missing path all still push', async () => {
    expect((await run('notree', false)).pushes).toBe(1);
    expect((await run('throw', false)).pushes).toBe(1);
    expect((await run([], false, 'pushed', true)).pushes).toBe(1);
  });
  it('resolves the tree once per push when binding and evidencePath are both set', async () => {
    expect((await run([row('gate-commit'), row('e2e-full')], true)).revParses).toBe(1);
    expect((await run([], true, 'blocked')).revParses).toBe(1);
    expect((await run('throw', true, 'blocked')).revParses).toBe(1);
    expect((await run('notree', true, 'blocked')).revParses).toBe(1);
  });
  it('does not resolve the tree when evidencePath is unset', async () => {
    expect((await run([], false, 'pushed', true)).revParses).toBe(0);
  });
});
