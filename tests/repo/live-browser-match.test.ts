import { describe, expect, it } from 'vitest';
import { main } from '../../tools/live-browser-match';
import { parseArgs, USAGE, rateLines, tickLine, summarizeRuns, summaryLine, fpsVerdict, framesPerSec, mirrored } from '../../tools/live-browser-match-lib';
import { LIVE_BROWSER_MAX_RUNS } from '../../tools/live-browser-match-constants';
import { GRANT_FRAMES_PER_SEC } from '../../tools/live-match-constants';
import type { RateSummary } from '../../tools/live-rate';

const r = (total: number, mean: number, peak: number): RateSummary => ({ total, seconds: 1, peakPerSec: peak, meanPerSec: mean });

describe('live browser match helpers', () => {
  it('mirrored: end lines must describe one outcome from both sides', () => {
    expect(mirrored('It was a draw', 'It was a draw')).toBe(true);
    expect(mirrored('It was a draw', 'You won')).toBe(false);
    expect(mirrored('You won', 'It was a draw')).toBe(false);
    expect(mirrored('You won', 'The opponent won')).toBe(true);
    expect(mirrored('The opponent won', 'You won')).toBe(true);
    expect(mirrored('You won', 'You won')).toBe(false);
    expect(mirrored('The opponent won', 'The opponent won')).toBe(false);
    expect(mirrored('The match was a draw.', 'The match was a draw.')).toBe(true);
    expect(mirrored('You won the match!', 'Your opponent won the match.')).toBe(true);
    expect(mirrored('Your opponent won the match.', 'You won the match!')).toBe(true);
    // a page that never reached an end line is not a mirrored pair
    expect(mirrored('', 'You won the match!')).toBe(false);
    expect(mirrored('Waiting for opponent', 'You won the match!')).toBe(false);
    expect(mirrored('You won the match!', '')).toBe(false);
    expect(mirrored('', '')).toBe(false);
    expect(mirrored('', 'The match was a draw.')).toBe(false);
  });

  it('parses --runs, defaulting to 1 and ignoring other flags', () => {
    expect(parseArgs([])).toEqual({ runs: 1, help: false });
    expect(parseArgs(['--runs', '3'])).toEqual({ runs: 3, help: false });
    expect(parseArgs(['--runs', '12'])).toEqual({ runs: 12, help: false });
    expect(parseArgs(['--runs=3'])).toEqual({ runs: 3, help: false });
  });
  it('--help and -h set help, wherever they appear', () => {
    expect(parseArgs(['--help'])).toEqual({ runs: 1, help: true });
    expect(parseArgs(['-h'])).toEqual({ runs: 1, help: true });
    expect(parseArgs(['--runs', '2', '--help'])).toEqual({ runs: 2, help: true });
  });
  it('main on --help/-h prints usage, exits 0 and never runs a match', async () => {
    for (const argv of [['--help'], ['-h'], ['--runs', '3', '--help']]) {
      let calls = 0; const lines: string[] = [];
      const rc = await main({}, (l) => { lines.push(l); }, argv, () => { calls++; return Promise.resolve(0); });
      expect(rc).toBe(0); expect(calls).toBe(0); expect(lines).toEqual([USAGE]);
    }
  });
  it('main on an unknown flag prints usage, exits 2 and never runs a match', async () => {
    let calls = 0; const lines: string[] = [];
    const rc = await main({}, (l) => { lines.push(l); }, ['--bogus'], () => { calls++; return Promise.resolve(0); });
    expect(rc).toBe(2); expect(calls).toBe(0); expect(lines).toEqual(['unknown option --bogus', USAGE]);
  });
  it('main without --help still runs the injected match once', async () => {
    let calls = 0;
    const rc = await main({}, () => undefined, [], () => { calls++; return Promise.resolve(0); });
    expect(rc).toBe(0); expect(calls).toBe(1);
  });
  it('rejects an unknown option or stray positional', () => {
    expect(parseArgs(['--bogus'])).toBe('unknown option --bogus');
    expect(parseArgs(['foo'])).toBe('unknown option foo');
    expect(typeof parseArgs(['--runs', '2', '--mode', 'test'])).toBe('string');
  });
  it('rejects a bad --runs', () => {
    for (const bad of [['--runs'], ['--runs', 'x'], ['--runs', '0'], ['--runs', '1.5'], ['--runs', String(LIVE_BROWSER_MAX_RUNS + 1)]]) expect(typeof parseArgs(bad)).toBe('string');
  });
  it('summarizes run seconds (min, median, max) and labels it a measurement', () => {
    expect(summarizeRuns([30, 10, 20], 0)).toEqual({ runs: 3, failures: 0, minS: 10, medianS: 20, maxS: 30 });
    expect(summarizeRuns([10, 20, 30, 41], 1).medianS).toBe(25);
    expect(summarizeRuns([], 0).runs).toBe(0);
    expect(summaryLine(summarizeRuns([12.34], 0))).toContain('(measurement)');
  });
  it('prints per-side and total frame lines, with WARN only above the grant', () => {
    const ok = rateLines(r(300, 50, 60), r(310, 52, 60), r(610, 102, 120));
    expect(ok).toHaveLength(3);
    expect(ok.join('\n')).toContain('client A sent 300 frames');
    expect(ok.join('\n')).not.toContain('WARN');
    const mean = rateLines(r(1, 80, 80), r(1, 80, 80), r(2, GRANT_FRAMES_PER_SEC + 10, 160));
    expect(mean.at(-1)).toMatch(/^WARN: .*150\/s grant/);
    const peak = rateLines(r(1, 1, 1), r(1, 1, 1), r(2, 100, GRANT_FRAMES_PER_SEC + 1));
    expect(peak.at(-1)).toContain('WARN');
  });
  it('formats a per-second session line with ticks stepped and never an address', () => {
    expect(tickLine('A', { status: 'running', simTick: 150 }, { status: 'running', simTick: 100 }, 1000)).toBe('A session running: tick 150, stepped 50 in 1000 ms (50/s) (measurement)');
    expect(tickLine('B', { status: 'waiting', simTick: 7 }, null, 0)).toContain('stepped 7');
    expect(tickLine('B', null, null, 1000)).toBe('B session: none (measurement)');
    expect(tickLine('A', { status: 's', simTick: 1 }, null, 1000)).not.toMatch(/https?:|wss?:|\./);
  });
  it('computes fps and calls the rig too slow when either page is under 12 fps', () => {
    expect(framesPerSec(300, 10_000)).toBe(30);
    expect(framesPerSec(5, 0)).toBe(0);
    expect(fpsVerdict(30, 25).slow).toBe(false);
    expect(fpsVerdict(12, 60).slow).toBe(false);
    const slow = fpsVerdict(60, 8.5);
    expect(slow.slow).toBe(true);
    expect(slow.message).toBe('rig too slow, not a transport failure');
    expect(slow.lines.join('\n')).toContain('A 60, B 8.5');
  });
});
