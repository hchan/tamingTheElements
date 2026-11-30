import { describe, expect, it } from 'vitest';
import { EXIT_IDEAS_CHECK, IDEAS_TESTS, ideasCheck, ideasOnly } from '../../tools/ci/mq-ideas-check-pure';
import { mqAdd, parseMqArgs, type MqDeps } from '../../tools/ci/mq-add';

const mk = (files: string[], ideasRun: MqDeps['ideasCheck'], calls: string[] = []): MqDeps => ({
  lint: () => 0,
  pnpm: (a) => { calls.push(a.join(' ')); return 0; },
  diff: () => files,
  ahead: () => 1,
  ideasCheck: ideasRun,
  log: () => undefined,
});
const args = parseMqArgs(['b', 's']) as NonNullable<ReturnType<typeof parseMqArgs>>;

describe('mq-add ideas check', () => {
  it('ideasOnly', () => {
    expect(ideasOnly(['ideas/brainstorm/a.md'])).toBe(true);
    expect(ideasOnly([])).toBe(false);
    expect(ideasOnly(['ideas/a.md', 'tools/x.ts'])).toBe(false);
  });
  it('runs both ideas tests and refuses on failure before merge:queue', () => {
    const ran: string[][] = [];
    const calls: string[] = [];
    const rc = mqAdd(args, mk(['ideas/brainstorm/a.md'], (t) => { ran.push(t); return 1; }, calls));
    expect(rc).toBe(EXIT_IDEAS_CHECK);
    expect(ran).toEqual([[...IDEAS_TESTS]]);
    expect(calls).toEqual([]);
  });
  it('passes when green', () => {
    expect(mqAdd(args, mk(['ideas/brainstorm/a.md'], () => 0))).toBe(0);
  });
  it('does not run for mixed diffs', () => {
    let n = 0;
    expect(mqAdd(args, mk(['ideas/a.md', 'tools/ci/x.ts'], () => { n++; return 1; }))).toBe(0);
    expect(n).toBe(0);
    expect(ideasCheck('b', ['tools/x.ts'], () => 1, () => undefined)).toBe(0);
  });
});
