import { describe, expect, it } from 'vitest';
import { statusProblem } from '../../tools/ci/pc-gate-notify';

describe('statusProblem', () => {
  it('returns the read error when the text is null', () => {
    expect(statusProblem(null, 'EACCES: denied')).toBe('EACCES: denied');
  });
  it('returns unreadable when the text is null and there is no error', () => {
    expect(statusProblem(null, null)).toBe('unreadable');
  });
  it.each(['[]', 'null', '3'])('rejects %s as not a JSON object', (text) => {
    expect(statusProblem(text, null)).toBe('not a JSON object');
  });
  it('accepts an empty object', () => {
    expect(statusProblem('{}', null)).toBeNull();
  });
  it('returns the parser message for invalid JSON', () => {
    const p = statusProblem('{nope', null);
    expect(p).toMatch(/JSON|token|property|position/i);
    expect(p).not.toBe('not a JSON object');
  });
});
