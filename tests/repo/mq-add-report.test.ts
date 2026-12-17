import { describe, expect, it } from 'vitest';
import { lastRc, queuePosition, reportLines, requeueWarning, resultGrepLine } from '../../tools/ci/mq-add-report';

const log = 'mq: a rc=0\nmq: b rc=4\nmq: b rc=8\n';
describe('mq-add report', () => {
  it('position counts rows up to the branch', () => {
    expect(queuePosition('x\tS\nb\tS\n', 'b')).toBe(2);
    expect(queuePosition('x\tS\n', 'b')).toBe(0);
  });
  it('prints the exact grep line', () => {
    expect(resultGrepLine('b')).toBe("grep 'mq: b ' ~/claudetmp/mq-runner.log");
  });
  it('lastRc is the newest result', () => {
    expect(lastRc(log, 'b')).toBe(8);
    expect(lastRc(log, 'z')).toBeUndefined();
  });
  it('warns on unchanged head after non-zero rc only', () => {
    expect(requeueWarning(log, 'b\tabc123456789\n', 'b', 'abc123456789')).toContain('rc=8');
    expect(requeueWarning(log, 'b\tabc123456789\n', 'b', 'def')).toBeUndefined();
    expect(requeueWarning(log, 'a\tabc\n', 'a', 'abc')).toBeUndefined();
  });
  it('reportLines orders warning, position, grep', () => {
    const l = reportLines({ queue: 'b\tS\n', log, heads: 'b\th1\n', branch: 'b', headSha: 'h1' });
    expect(l).toHaveLength(3);
    expect(l[0]).toContain('WARNING');
    expect(l[1]).toBe('mq-add: queue position 1');
  });
});
