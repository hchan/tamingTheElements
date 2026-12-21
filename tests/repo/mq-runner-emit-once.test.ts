import { describe, expect, it } from 'vitest';
import { emitRunnerLine } from '../../tools/ci/mq-runner-pure';

describe('emitRunnerLine', () => {
  it('prints once and does not append when stdout already is the log', () => {
    const out: string[] = [];
    const log: string[] = [];
    emitRunnerLine('mq: b rc=21 red=x', true, (l) => out.push(l), (l) => log.push(l));
    expect(out).toEqual(['mq: b rc=21 red=x']);
    expect(log).toEqual([]);
  });
  it('appends when stdout is elsewhere', () => {
    const log: string[] = [];
    emitRunnerLine('mq: b rc=0', false, () => undefined, (l) => log.push(l));
    expect(log).toEqual(['mq: b rc=0\n']);
  });
});
