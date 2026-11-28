import { describe, expect, it } from 'vitest';
import { parseReady } from '../../tools/ci/coord-state';
import { briefSlug, dedupeQueue, resolveBrief } from '../../tools/ci/mq-runner-pure';

describe('mq-runner dedupe', () => {
  it('keeps the first line per branch and drops blanks', () => {
    expect(dedupeQueue(['a\tone', '', 'b\ttwo', 'a\tone again', 'b\tx'])).toEqual(['a\tone', 'b\ttwo']);
  });
});

describe('mq-runner resolve brief', () => {
  it('writes a parseable ready row for rc 4 and 7', () => {
    for (const rc of [4, 7]) {
      const t = resolveBrief('wt/x', 'Do x (x)', rc, '');
      expect(parseReady(t).map((r) => r.slug)).toEqual([briefSlug('wt/x')]);
      expect(t).toContain(`rc ${String(rc)}`);
    }
  });
  it('writes nothing for other codes or when already listed', () => {
    for (const rc of [0, 1, 5, 6]) expect(resolveBrief('b', 's', rc, '')).toBe('');
    expect(resolveBrief('b', 's', 4, resolveBrief('b', 's', 4, ''))).toBe('');
  });
});
