import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { endLine, startLine, stepLine, timedStep } from '../../tools/ci/mq-row-timings';

describe('mq row timings', () => {
  it('formats start, end and step lines', () => {
    expect(startLine('b1', 0)).toBe('mq-time: b1 start=1970-01-01T00:00:00.000Z');
    expect(endLine('b1', 90_500, 0)).toBe('mq-time: b1 end=1970-01-01T00:01:30.500Z total=90.5s');
    expect(stepLine('b1', 'repo-tests', 12_340)).toBe('mq-step: b1 repo-tests 12.3s');
  });

  it('timedStep emits one line after the step with the injected clock and returns the value', () => {
    const times = [1000, 4500];
    const out: string[] = [];
    const v = timedStep('b2', 'merge', () => { out.push('ran'); return 7; }, (l) => out.push(l), () => times.shift() as number);
    expect(v).toBe(7);
    expect(out).toEqual(['ran', 'mq-step: b2 merge 3.5s']);
  });

  it('timedStep still emits when the step throws', () => {
    const times = [0, 2000];
    const out: string[] = [];
    expect(() => timedStep('b3', 'revert', () => { throw new Error('x'); }, (l) => out.push(l), () => times.shift() as number)).toThrow('x');
    expect(out).toEqual(['mq-step: b3 revert 2.0s']);
  });

  it('a waiting row (rc 6) prints a start line and a matching end line with its rc', () => {
    const out: string[] = [];
    out.push(startLine('b4', 0));
    out.push(endLine('b4', 30_000, 0, 6));
    expect(out[1]).toBe('mq-time: b4 end=1970-01-01T00:00:30.000Z total=30.0s rc=6');
    expect(out[0]?.split(' ')[1]).toBe(out[1]?.split(' ')[1]);
  });

  it('every pass of the runner that follows a start line emits an end line with the rc', () => {
    const src = readFileSync('tools/ci/mq-runner.ts', 'utf8');
    expect(src.match(/emit\(endLine\(branch, Date\.now\(\), rowStart, (mergeRc|rc)\)\)/g)).toHaveLength(4); // the held (kept-row) pass ends through heldLog.held (mq-held-log.ts)
  });
});
