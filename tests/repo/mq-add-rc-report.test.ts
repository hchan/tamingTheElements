import { describe, expect, it } from 'vitest';
import { mqAdd, parseMqArgs, type MqAddArgs, type MqDeps } from '../../tools/ci/mq-add';
import { findResult, rcMeaning, rcReport, waitForResult } from '../../tools/ci/mq-wait-pure';

const args = (argv: string[]): MqAddArgs => parseMqArgs(argv) as MqAddArgs;
const mk = (briefRc?: MqDeps['briefRc']): { d: MqDeps; out: string[] } => {
  const out: string[] = [];
  return { out, d: { lint: () => 0, pnpm: () => 8, diff: () => [], ahead: () => 1, log: (l) => out.push(l), briefRc } };
};

describe('mq-add runner rc report', () => {
  it('maps rc to plain meaning', () => {
    expect(rcMeaning(0)).toBe('merged');
    expect(rcMeaning(4)).toBe('conflict');
    expect(rcMeaning(8)).toBe('behind main');
  });
  it('prints the runner line with meaning from an injected log', () => {
    const log = 'mq: other rc=4\nmq: b rc=8\n';
    const { d, out } = mk((b) => ({ enabled: true, result: findResult(log, b) }));
    mqAdd(args(['b', 's']), d);
    expect(out).toContain('mq: b rc=8 (behind main)');
  });
  it('prints queued, runner not done on timeout', () => {
    let t = 0;
    const { d, out } = mk((b) => ({ enabled: true, result: waitForResult(b, 10, { readLog: () => '', now: () => (t += 10), sleep: () => undefined }, 1) }));
    mqAdd(args(['b', 's']), d);
    expect(out).toContain('queued b, runner not done');
    expect(rcReport('b', undefined)).toBe('queued b, runner not done');
  });
  it('prints nothing extra when disabled', () => {
    const { d, out } = mk(() => ({ enabled: false, result: undefined }));
    mqAdd(args(['b', 's']), d);
    expect(out).toEqual(['queued b', 'rc 8']);
  });
});
