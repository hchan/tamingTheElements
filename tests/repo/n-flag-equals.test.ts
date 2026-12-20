import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { main as e2eRuns } from '../../tools/ci/e2e-runs';
import { main as pcGreens } from '../../tools/ci/pc-greens';
import { gitInit } from './helpers/git-fixture';

const SCRATCH = resolve(import.meta.dirname, '../../.scratch');
const sha = (c: string): string => c.repeat(40);
const nightlyRow = (i: number): string => JSON.stringify({ schema: 1, state: 'pass', sha: sha('a'), rawId: '', startedAt: `2026-11-2${String(i)}T06:00:00.000Z`, finishedAt: `2026-11-2${String(i)}T07:00:00.000Z`, ranOn: 'pc', failed: [], flaky: [], unrecorded: [] });
const ledgerRow = (i: number): string => JSON.stringify({ runId: `2026112${String(i)}-045344-gate-3c70b2`, kind: 'gate', machine: 'pc', sha: sha('b'), verdict: 'ok', stage: null, failing: [], finishedAt: `2026-11-2${String(i)}T05:00:00.000Z` });

let dir: string;
let out: string[];
let err: string[];
beforeEach(() => {
  mkdirSync(SCRATCH, { recursive: true });
  dir = mkdtempSync(join(SCRATCH, 'n-flag-equals-'));
  gitInit(dir, [], { ...process.env, GIT_CEILING_DIRECTORIES: SCRATCH });
  mkdirSync(join(dir, '.git', 'tte-gate'), { recursive: true });
  writeFileSync(join(dir, '.git', 'tte-gate', 'pc-runs.jsonl'), `${[1, 2, 3, 4, 5].map(ledgerRow).join('\n')}\n`);
  out = []; err = [];
  vi.spyOn(process.stdout, 'write').mockImplementation((s) => { out.push(String(s)); return true; });
  vi.spyOn(process.stderr, 'write').mockImplementation((s) => { err.push(String(s)); return true; });
});
afterEach(() => { vi.useRealTimers(); rmSync(dir, { recursive: true, force: true }); vi.restoreAllMocks(); });

const io = { git: (_c: string, a: string[]): string | null => (a[0] === 'rev-parse' ? '/fx/.git' : ''), readFile: (): string => `${[1, 2, 3, 4, 5].map(nightlyRow).join('\n')}\n` };
const runs = (argv: string[]): { code: number; text: string } => { out.length = 0; const code = e2eRuns(argv, '/fx', io); return { code, text: out.join('') }; };
const greens = (argv: string[]): { code: number; text: string } => { out.length = 0; const code = pcGreens(argv, dir); return { code, text: out.join('') }; };

describe('--n=3 equals form', () => {
  it('e2e-runs: --n=3 and --n 3 give 3 rows, bad values exit 2', () => {
    const eq = runs(['--n=3', '--json']);
    expect((JSON.parse(eq.text) as { runs: unknown[] }).runs).toHaveLength(3);
    expect(runs(['--n', '3', '--json']).text).toBe(eq.text);
    expect(runs(['--n=0']).code).toBe(2);
    expect(runs(['--n=x']).code).toBe(2);
    expect(runs(['--n']).code).toBe(2);
  });
  it('pc-greens: --n=3 and --n 3 give 3 rows, bad values exit 2', () => {
    // Pin the wall clock: newestAgeH derives from Date.now(), so two runs a moment apart differ under load.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-30T12:00:00.000Z') });
    const eq = greens(['--n=3', '--json']);
    expect((JSON.parse(eq.text) as { greens: unknown[] }).greens).toHaveLength(3);
    vi.setSystemTime(new Date('2026-11-30T12:00:00.000Z'));
    expect(greens(['--n', '3', '--json']).text).toBe(eq.text);
    expect(greens(['--n=0']).code).toBe(2);
    expect(greens(['--n=x']).code).toBe(2);
    expect(greens(['--n']).code).toBe(2);
  });
});
