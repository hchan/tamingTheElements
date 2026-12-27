// @vitest-environment node
/** balance:pc seed chunks: sizing, the over-limit guard, the count merge (equal to the unsplit run), failure and resume. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  LIMIT_SEC, REFERENCE_SEC_PER_MATCH, TARGET_SEC, chunkSizeFor, mergeChunks, missingText, nextRange, pairCount, secPerMatchFrom,
} from '../../tools/ci/balance-pc-chunks';
import { passThrough, runBalancePc, type BalancePcDeps } from '../../tools/ci/balance-pc';
import { LANES } from '../../tools/ci/pc-job';
import { runTournament } from '../../tools/sim/run-match';
import {
  ARCADE_PARAMS, parseBalanceArgs, parseSeedRange, selectRun, toReport, withForcedFlags,
  type BalanceReport, type ChunkCounts, type ReportParams,
} from '../../tools/sim/balance';
import { scratchDir } from './helpers/scratch-root';

/** Made-up but seed-index dependent counts, so a wrong range or a double count changes the totals. */
function fakeChunk(command: string): { target: string; chunk: ChunkCounts } {
  const words = command.split(' ').map((w) => w.replace(/^'|'$/g, ''));
  const args = words.slice(words.indexOf('tools/sim/balance.ts') + 1);
  const values = parseBalanceArgs(args);
  const { params, races } = selectRun(values);
  const { from, count } = parseSeedRange(values['seed-range'] ?? '', params.seeds);
  const pairs = races.flatMap((a, i) => races.slice(i + 1).map((b, j) => {
    let winsA = 0;
    for (let s = from; s < from + count; s++) winsA += (i + j + s) % 3 === 0 ? 1 : 0;
    return { a, b, matches: count, winsA, winsB: count - winsA, draws: 0, endReasons: { ko: count, timeout: 0, stalemate: 0 } };
  }));
  return { target: values['counts-out'] ?? '', chunk: { params: withForcedFlags(params), from, count, elapsedSec: pairs.length * count * 0.2, pairs } };
}

const BIG = ['--ruleset', 'arcade', '--team-size', '2', '--seeds', '64'];

/** What the fake PC would report for BIG played in one piece (also the baseline it is compared with). */
function unsplit(): BalanceReport {
  const { params, races } = selectRun(parseBalanceArgs(BIG));
  const all = fakeChunk(`tsx tools/sim/balance.ts ${BIG.join(' ')} --seed-range 0:64 --counts-out x`).chunk;
  return mergeChunks([all], withForcedFlags(params), races);
}

/** Arcade params with another seed count and match length (the report types keep the defaults as literals). */
const small = (seeds: number, maxTicks = ARCADE_PARAMS.maxTicks): ReportParams => ({ ...ARCADE_PARAMS, seeds, maxTicks }) as unknown as ReportParams;

/** A fake PC: `rcs[n]` is the n-th submitted job's exit code (default 0, with its counts). */
function fakePc(o: { rcs?: number[]; dir?: string } = {}) {
  const lines: string[] = [];
  const commands: string[] = [];
  const dir = o.dir ?? scratchDir('balance-pc-chunks-');
  let n = o.dir === undefined ? 0 : 100;
  const jobs = new Map<string, { command: string; rc: number }>();
  const prepared = new Map<string, string>();
  const deps: BalancePcDeps = {
    queue: {
      ready: () => Promise.resolve(true),
      submit: (id) => {
        const command = prepared.get(id) ?? '';
        jobs.set(`raw-${id}`, { command, rc: o.rcs?.[commands.length] ?? 0 });
        commands.push(command);
        return Promise.resolve(`raw-${id}`);
      },
      poll: (raw) => Promise.resolve(jobs.get(raw)?.rc),
      fetch: (raw, dest) => {
        const job = jobs.get(raw);
        if (job?.rc === 0) {
          const { target, chunk } = fakeChunk(job.command);
          const file = join(dest, 'fetch', target);
          mkdirSync(dirname(file), { recursive: true });
          writeFileSync(file, JSON.stringify(chunk));
        }
        return Promise.resolve();
      },
      cancel: () => Promise.resolve(),
    },
    prepare: (id, _jobDir, command) => { prepared.set(id, command); },
    dirty: () => [],
    sha: 'a'.repeat(40),
    dir,
    newId: () => `u${String(n++)}`,
    out: (s) => { lines.push(s); },
    readBaseline: () => JSON.stringify(unsplit()),
  };
  return { deps, commands, lines, dir, text: () => lines.join('') };
}

const ranges = (commands: readonly string[]): string[] => commands.map((c) => /--seed-range\W+(\d+:\d+)/.exec(c)?.[1] ?? '');
const reportPathOf = (text: string): string => /balance:pc: report (\S+)/.exec(text)?.[1] ?? '';

describe('chunk sizing', () => {
  it('takes the limit from pc-job.ts and aims at 60% of it', () => {
    expect(LIMIT_SEC).toBe(LANES.unit.hardSec);
    expect(TARGET_SEC).toBe(Math.floor(LANES.unit.hardSec * 0.6));
  });

  it('sizes a chunk under the target, at least one seed', () => {
    const size = chunkSizeFor(276, REFERENCE_SEC_PER_MATCH.team);
    expect(276 * size * REFERENCE_SEC_PER_MATCH.team).toBeLessThanOrEqual(TARGET_SEC);
    expect(276 * (size + 1) * REFERENCE_SEC_PER_MATCH.team).toBeGreaterThan(TARGET_SEC);
    expect(chunkSizeFor(276, 1000)).toBe(1);
    expect(pairCount(24)).toBe(276);
  });

  it('walks the uncovered seeds, gaps included', () => {
    const done = [{ from: 0, count: 4 }, { from: 8, count: 4 }];
    expect(nextRange(done, 16, 3)).toEqual({ from: 4, count: 3 });
    expect(nextRange(done, 16, 99)).toEqual({ from: 4, count: 4 });
    expect(missingText(done, 16)).toBe('4..7, 12..15');
    expect(nextRange([{ from: 0, count: 16 }], 16, 4)).toBeUndefined();
  });

  it('uses the slowest measured rate and never goes below what a timeout proved', () => {
    const chunk = (elapsedSec: number): ChunkCounts => ({ params: ARCADE_PARAMS, from: 0, count: 2, elapsedSec, pairs: [] });
    expect(secPerMatchFrom([], [], 10, 0.3)).toBe(0.3);
    expect(secPerMatchFrom([chunk(2), chunk(4)], [], 10, 0.3)).toBeCloseTo(0.2);
    expect(secPerMatchFrom([chunk(2)], [{ from: 2, count: 50 }], 10, 0.3)).toBeCloseTo(LIMIT_SEC / 500);
  });
});

describe('split and merge', () => {
  it('gives the same report as the unsplit run (real sim, uneven chunks, out of order)', () => {
    const races = selectRun(parseBalanceArgs(['--ruleset', 'arcade'])).races.slice(0, 3);
    const params = small(5, 900 as typeof ARCADE_PARAMS.maxTicks);
    const whole = toReport(runTournament(params, races, true), params);
    const chunks = [{ from: 3, count: 2 }, { from: 0, count: 3 }].map(({ from, count }): ChunkCounts => ({
      params, from, count, elapsedSec: 1, pairs: runTournament({ ...params, seeds: count, seedFrom: from }, races).pairs,
    }));
    expect(mergeChunks(chunks, params, races)).toEqual(whole);
    expect(whole.matches).toBe(15);
  });

  it('refuses a partial or doubled set of chunks', () => {
    const params = small(4);
    const chunk = (from: number, count: number): ChunkCounts => ({ params, from, count, elapsedSec: 1, pairs: [] });
    expect(() => mergeChunks([chunk(0, 2)], params, [])).toThrow('incomplete: 2 of 4 seeds, missing 2..3');
    expect(() => mergeChunks([chunk(0, 4), chunk(0, 4)], params, [])).toThrow('incomplete');
  });
});

describe('the over-limit guard', () => {
  it('refuses a run over the limit without submitting and names the way out', async () => {
    const pc = fakePc();
    expect(await runBalancePc(BIG, pc.deps)).toBe(2);
    expect(pc.commands).toEqual([]);
    expect(pc.text()).toContain('refused, not submitted');
    expect(pc.text()).toContain('--chunk-seeds auto');
    expect(pc.text()).toContain(`${String(Math.round(LIMIT_SEC / 60))} min limit`);
  });

  it('warns close to the limit and still submits; a measured rate replaces the reference', async () => {
    const pairs = pairCount(selectRun(parseBalanceArgs(['--ruleset', 'arcade'])).races.length);
    const seeds = String(Math.ceil((TARGET_SEC + 60) / (pairs * REFERENCE_SEC_PER_MATCH.solo)));
    const near = fakePc({ rcs: [94] });
    expect(await runBalancePc(['--ruleset', 'arcade', '--seeds', seeds], near.deps)).toBe(94);
    expect(near.text()).toContain('WARN');
    expect(near.commands).toHaveLength(1);
    const measured = fakePc({ rcs: [94] });
    expect(await runBalancePc([...BIG, '--sec-per-match', '0.01'], measured.deps)).toBe(94);
    expect(measured.commands[0]).not.toContain('--sec-per-match');
  });

  it('refuses an explicit chunk that is itself over the limit, and bad values', async () => {
    const pc = fakePc();
    expect(await runBalancePc([...BIG, '--chunk-seeds', '64'], pc.deps)).toBe(2);
    expect(await runBalancePc([...BIG, '--chunk-seeds', '0'], pc.deps)).toBe(2);
    expect(await runBalancePc([...BIG, '--sec-per-match', '0'], pc.deps)).toBe(2);
    expect(pc.commands).toEqual([]);
  });

  it('keeps its own flags away from balance.ts', () => {
    expect(passThrough(['--', '--record', '--chunk-seeds', 'auto', '--sec-per-match=0.2', '--seed', 'x'])).toEqual(['--seed', 'x']);
  });
});

describe('a chunked run', () => {
  it('covers every seed once and reports the merged counts', async () => {
    const pc = fakePc();
    const code = await runBalancePc([...BIG, '--chunk-seeds', 'auto'], pc.deps);
    expect([0, 1]).toContain(code);
    expect(pc.commands.length).toBeGreaterThan(1);
    const covered = ranges(pc.commands).map((r) => r.split(':').map(Number));
    covered.reduce((at, [from = -1, count = 0]) => { expect(from).toBe(at); return from + count; }, 0);
    expect(covered.reduce((n, [, count = 0]) => n + count, 0)).toBe(64);
    expect(pc.commands.every((c) => c.includes('--counts-out') && !c.includes(' --out ') && !c.includes('--record'))).toBe(true);
    const merged = (JSON.parse(readFileSync(reportPathOf(pc.text()), 'utf8')) as { current: BalanceReport }).current;
    expect(merged).toEqual(unsplit());
  });

  it('names the failed chunk, keeps the finished ones and resumes with only the missing seeds', async () => {
    const first = fakePc({ rcs: [0, 1] });
    expect(await runBalancePc([...BIG, '--chunk-seeds', '8'], first.deps)).toBe(1);
    expect(first.text()).toContain('INCOMPLETE, no report: chunk seeds 8..15 failed with job exit 1');
    expect(first.text()).toContain('8 of 64 seeds kept');
    expect(first.text()).toContain('missing 8..63');
    expect(reportPathOf(first.text())).toBe('');
    const second = fakePc({ dir: first.dir });
    await runBalancePc([...BIG, '--chunk-seeds', '8'], second.deps);
    expect(ranges(second.commands)).toEqual(['8:8', '16:8', '24:8', '32:8', '40:8', '48:8', '56:8']);
    expect(existsSync(reportPathOf(second.text()))).toBe(true);
    const third = fakePc({ dir: first.dir });
    await runBalancePc([...BIG, '--chunk-seeds', 'auto'], third.deps);
    expect(third.commands).toEqual([]);
    expect(reportPathOf(third.text())).not.toBe('');
  });

  it('does not submit a timed-out size again: auto goes smaller, the same N is refused', async () => {
    const first = fakePc({ rcs: [124] });
    expect(await runBalancePc([...BIG, '--chunk-seeds', '8'], first.deps)).toBe(1);
    expect(first.text()).toContain('chunk seeds 0..7 timed out');
    const same = fakePc({ dir: first.dir });
    expect(await runBalancePc([...BIG, '--chunk-seeds', '8'], same.deps)).toBe(2);
    expect(same.commands).toEqual([]);
    const auto = fakePc({ dir: first.dir, rcs: [94] });
    expect(await runBalancePc([...BIG, '--chunk-seeds', 'auto'], auto.deps)).toBe(94);
    expect(Number(ranges(auto.commands)[0]?.split(':')[1])).toBeLessThan(8);
    expect(auto.text()).toContain('did not run');
  });
});

describe('a chunked 3v3 run', () => {
  const TRIO = ['--ruleset', 'arcade', '--team-size', '3', '--roster', 'released', '--seeds-3v3', '64'];
  const missing = (): string => { throw Object.assign(new Error('no such file'), { code: 'ENOENT' }); };

  it('sizes its chunks from the 3v3 rate', async () => {
    const pc = fakePc({ rcs: [94] });
    expect(await runBalancePc([...TRIO, '--chunk-seeds', 'auto'], { ...pc.deps, readBaseline: missing })).toBe(94);
    expect(ranges(pc.commands)).toEqual([`0:${String(chunkSizeFor(pairCount(24), REFERENCE_SEC_PER_MATCH.team3))}`]);
    expect(pc.commands[0]).toContain("'--seeds-3v3' '64'");
  });

  it('without a baseline prints the merged win rates, exits 0 and writes no baseline', async () => {
    const pc = fakePc();
    const written: string[] = [];
    const deps = { ...pc.deps, readBaseline: missing, writeBaseline: (p: string) => { written.push(p); } };
    expect(await runBalancePc([...TRIO, '--chunk-seeds', 'auto'], deps)).toBe(0);
    expect(pc.text()).toContain('no baseline: nothing compared');
    expect(pc.text()).toMatch(/lavax +\d+\.\d%\n/);
    const report = JSON.parse(readFileSync(reportPathOf(pc.text()), 'utf8')) as { noBaseline: boolean; current: BalanceReport };
    expect(report.noBaseline).toBe(true);
    expect(report.current.matches).toBe(pairCount(24) * 64);
    expect(written).toEqual([]);
  });

  it('still exits 2 on a missing --baseline file, and on a missing 2v2 baseline', async () => {
    const pc = fakePc();
    const deps = { ...pc.deps, readBaseline: missing };
    expect(await runBalancePc([...TRIO, '--baseline', 'gone.json', '--chunk-seeds', 'auto'], deps)).toBe(2);
    expect(await runBalancePc([...BIG, '--chunk-seeds', 'auto'], deps)).toBe(2);
    expect(pc.commands).toEqual([]);
  });
});
