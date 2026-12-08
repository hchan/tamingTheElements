import { describe, expect, it } from 'vitest';
import { briefLine, dedupeByTitle, refWhere, type TestRef } from '../../tools/ci/nightly-status';

const ref = (error: string): TestRef => ({ file: 'a', title: 't', line: 3, error });

describe('dedupeByTitle keeps differing errors', () => {
  const raw = [ref('first boom'), ref('second boom'), ref('first boom'), ref('second boom')];
  it('keeps the first error and lists each distinct later error once', () => {
    const out = dedupeByTitle(raw);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ times: 4, error: 'first boom', otherErrors: ['second boom'] });
  });
  it('adds no otherErrors when all repeats agree', () => {
    const out = dedupeByTitle([ref('same'), ref('same')]);
    expect(out[0]).not.toHaveProperty('otherErrors');
  });
  it('survives a second dedupe pass (merged otherErrors are kept)', () => {
    const out = dedupeByTitle([...dedupeByTitle(raw), ref('third boom')]);
    expect(out[0]?.otherErrors).toEqual(['second boom', 'third boom']);
  });
  it('shows the other errors, clipped to 120 chars, in refWhere and briefLine', () => {
    const out = dedupeByTitle([ref('first boom'), ref('x'.repeat(200))]);
    const o = out[0] as TestRef;
    expect(refWhere(o)).toBe(`a:3 first boom (+1 other error: ${'x'.repeat(120)})`);
    expect(briefLine(o)).toContain(`first error: first boom (+1 other error: ${'x'.repeat(120)})`);
  });
});
