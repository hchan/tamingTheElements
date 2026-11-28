import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseReady } from '../../tools/ci/coord-state';
import { doneReason, EXIT_DONE, lockVerdict, readClaims, writeClaims, type Brief } from '../../tools/ci/pool-check';
import { appendPoolLog, DRY_THRESHOLD, dryReport, launchableIdeas, parseLogArgs, pickNext, poolReport, readPoolLog } from '../../tools/ci/pool-check-next';

let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'pool-next-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

const T0 = 1_000_000_000;
const READY = [
  '- claimed | size:S | files:a | shared:package.json | sim:no | probe:',
  '- finished | size:S | files:b | shared: | sim:no | probe:',
  '- free | size:M | files:c | shared: | sim:no | probe:',
].join('\n');

describe('pool:check --next', () => {
  const claims = () => { writeClaims(root, { slug: 'other', files: [], shared: ['package.json'], sim: false }, '/w', T0); return readClaims(root, T0); };
  const verdict = (c: ReturnType<typeof claims>) => (r: { slug: string; files: string[]; shared: string[]; sim: boolean; probe: string[] }) => {
    const b: Brief = { slug: r.slug, files: r.files, shared: r.shared, sim: r.sim };
    return doneReason(r.slug, r.probe, () => '', (p) => p === 'ideas/done/finished.md') ? EXIT_DONE : lockVerdict(b, c).code;
  };

  it('skips claimed and done entries, returns the first free one', () => {
    expect(pickNext(parseReady(READY), verdict(claims()))?.slug).toBe('free');
  });
  it('returns undefined for an empty or fully blocked list', () => {
    expect(pickNext([], () => 0)).toBeUndefined();
    expect(pickNext(parseReady(READY), () => 11)).toBeUndefined();
  });
});

describe('pool:log and --report', () => {
  it('appends lines and reports the last 24 h only', () => {
    const e = (a: string[], ts: number) => parseLogArgs(a, ts) as NonNullable<ReturnType<typeof parseLogArgs>>;
    appendPoolLog(root, e(['a', '--tool-calls', '10', '--files', '2', '--outcome', 'merged'], T0));
    appendPoolLog(root, e(['b', '--tool-calls', '30', '--already-done', 'y', '--outcome', 'dup'], T0 + 1000));
    appendPoolLog(root, e(['c', '--tool-calls', '20', '--checks', 'gate:fast'], T0 + 2000));
    appendPoolLog(root, e(['old', '--tool-calls', '999'], T0 - 48 * 3600_000));
    const log = readPoolLog(root);
    expect(log).toHaveLength(4);
    expect(poolReport(log, T0 + 3000)).toEqual({ launches: 3, duplicates: 1, dupRate: 0.33, medianToolCalls: 20, medianFiles: 0 });
  });
  it('rejects bad args', () => {
    expect(parseLogArgs([], T0)).toBeUndefined();
    expect(parseLogArgs(['a', '--tool-calls', 'x'], T0)).toBeUndefined();
  });
});

describe('pool:check --ideas (running dry)', () => {
  const idea = (slug: string, status = 'idea') => ({ slug, text: `---\nstatus: ${status}\n---\n# x` });
  it('counts only unclaimed, untaken, unheld brainstorm ideas', () => {
    const bs = [idea('a'), idea('b'), idea('c'), idea('d', 'held'), idea('roster24-x'), idea('e')];
    expect(launchableIdeas(bs, new Set(['b']), new Set(['c']))).toEqual(['a', 'e']);
  });
  it('prints RUNNING DRY only under the threshold', () => {
    expect(dryReport(4)).toEqual(['launchable ideas left: 4', expect.stringContaining('RUNNING DRY: file follow-ups')]);
    expect(dryReport(DRY_THRESHOLD)).toEqual([`launchable ideas left: ${String(DRY_THRESHOLD)}`]);
  });
});
