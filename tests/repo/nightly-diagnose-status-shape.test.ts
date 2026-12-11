import { describe, expect, it } from 'vitest';
import { statusShapeError } from '../../tools/ci/nightly-diagnose';

describe('statusShapeError', () => {
  it('rejects null', () => {
    expect(statusShapeError(null)).toBe('expected a JSON object, got null');
  });
  it('rejects an array', () => {
    expect(statusShapeError([])).toBe('expected a JSON object, got array');
  });
  it('rejects a number', () => {
    expect(statusShapeError(3)).toBe('expected a JSON object, got number');
  });
  it('rejects a string', () => {
    expect(statusShapeError('x')).toBe('expected a JSON object, got string');
  });
  it('rejects a missing or non-boolean pushed', () => {
    const msg = 'missing or non-boolean "pushed"';
    expect(statusShapeError({ finishedAt: '2026-12-09T01:00:00Z' })).toBe(msg);
    expect(statusShapeError({ pushed: 'true', finishedAt: '2026-12-09T01:00:00Z' })).toBe(msg);
  });
  it('rejects a missing, non-string or unparsable finishedAt', () => {
    const msg = 'missing or invalid "finishedAt"';
    expect(statusShapeError({ pushed: true })).toBe(msg);
    expect(statusShapeError({ pushed: false, finishedAt: 5 })).toBe(msg);
    expect(statusShapeError({ pushed: false, finishedAt: 'not a date' })).toBe(msg);
  });
  it('checks pushed before finishedAt', () => {
    expect(statusShapeError({})).toBe('missing or non-boolean "pushed"');
  });
  it('accepts a valid object', () => {
    expect(statusShapeError({ pushed: false, finishedAt: '2026-12-09T01:00:00Z' })).toBeUndefined();
  });
});
