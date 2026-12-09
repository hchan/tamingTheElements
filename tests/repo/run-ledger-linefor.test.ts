import { describe, expect, it } from 'vitest';
import { lineFor, MAX_LINE_BYTES, type RunRow } from '../../tools/ci/run-ledger';

const base: RunRow = { v: 1, runId: 'r1', event: 'start', kind: 'gate', machine: 'mac', sha: 'abc', startedAt: '2026-12-01T00:00:00.000Z' };
const parse = (s: string): Partial<RunRow> => JSON.parse(s) as Partial<RunRow>;
const size = (s: string): number => Buffer.byteLength(s);

describe('lineFor', () => {
  it('renders a minimal row as exactly its JSON, one line, no optional keys', () => {
    const line = lineFor(base);
    expect(line).toBe(JSON.stringify(base));
    expect(line).not.toContain('\n');
    expect(Object.keys(parse(line))).toEqual(['v', 'runId', 'event', 'kind', 'machine', 'sha', 'startedAt']);
  });

  it.each(['start', 'end', 'note'] as const)('keeps the %s event and its fields intact', (event) => {
    const row: RunRow = { ...base, event, verdict: 'green', code: 0, pushed: true, counts: { total: 3, passed: 3, failed: 0, flaky: 0, skipped: 0, knownRed: 0, unrecorded: 0 }, note: { ack: 'x' }, blockers: ['b'], failing: ['f'], reason: 'why' };
    expect(parse(lineFor(row))).toEqual(row);
  });

  it('does not mutate the input row', () => {
    const row: RunRow = { ...base, failing: Array.from({ length: 12 }, () => 'f'.repeat(300)), reason: 'r'.repeat(900) };
    const copy = structuredClone(row);
    lineFor(row);
    expect(row).toEqual(copy);
  });

  it('keeps at most 10 failing entries and clips each to 200 chars with an ellipsis', () => {
    const out = parse(lineFor({ ...base, failing: Array.from({ length: 12 }, () => 'f'.repeat(300)) }));
    expect(out.failing).toHaveLength(10);
    expect(out.failing?.[0]).toBe(`${'f'.repeat(199)}…`);
  });

  it('leaves a failing entry of exactly 200 chars and a reason of exactly 500 chars unclipped', () => {
    const out = parse(lineFor({ ...base, failing: ['f'.repeat(200)], reason: 'r'.repeat(500) }));
    expect(out.failing).toEqual(['f'.repeat(200)]);
    expect(out.reason).toBe('r'.repeat(500));
  });

  it('clips reason to 500 chars with an ellipsis, and keeps an empty reason', () => {
    expect(parse(lineFor({ ...base, reason: 'r'.repeat(501) })).reason).toBe(`${'r'.repeat(499)}…`);
    expect(parse(lineFor({ ...base, reason: '' })).reason).toBe('');
  });

  it('drops only failing first when that is enough', () => {
    const out = parse(lineFor({ ...base, failing: Array.from({ length: 10 }, () => 'f'.repeat(200)), blockers: ['b'.repeat(2500)], reason: 'why' }));
    expect(out.failing).toBeUndefined();
    expect(out.blockers).toEqual(['b'.repeat(2500)]);
    expect(out.reason).toBe('why');
  });

  it('drops blockers after failing, keeping reason', () => {
    const line = lineFor({ ...base, failing: ['f'], blockers: ['b'.repeat(5000)], reason: 'why' });
    const out = parse(line);
    expect(out.failing).toBeUndefined();
    expect(out.blockers).toBeUndefined();
    expect(out.reason).toBe('why');
    expect(size(line)).toBeLessThan(MAX_LINE_BYTES);
  });

  it('drops reason last', () => {
    const out = parse(lineFor({ ...base, failing: ['f'], blockers: ['b'], reason: 'r'.repeat(500), logRef: 'l'.repeat(3800) }));
    expect(out.reason).toBeUndefined();
    expect(out.logRef).toBe('l'.repeat(3800));
  });

  it('counts bytes, not characters', () => {
    const out = parse(lineFor({ ...base, blockers: ['é'.repeat(2100)], reason: 'why' }));
    expect(out.blockers).toBeUndefined();
    expect(out.reason).toBe('why');
  });

  it('throws when the row is still too big after dropping everything droppable', () => {
    expect(() => lineFor({ ...base, runId: 'big', logRef: 'l'.repeat(MAX_LINE_BYTES) })).toThrow(/big exceeds 4096 bytes/);
  });
});
