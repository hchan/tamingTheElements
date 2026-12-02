import { describe, expect, it } from 'vitest';
import { failingLocations, statusProblem, type NotifyInput } from '../../tools/ci/pc-gate-notify';

type S = NotifyInput['status'];
const status = (o: Record<string, unknown>): S => ({ state: 'red', failed: [], ...o }) as unknown as S;

describe('statusProblem', () => {
  it('returns null for a valid status object', () => {
    expect(statusProblem('{"state":"pass","sha":"abc"}', null)).toBeNull();
  });
  it('reports the read error when the file could not be read', () => {
    expect(statusProblem(null, 'EACCES: denied')).toBe('EACCES: denied');
    expect(statusProblem(null, null)).toBe('unreadable');
  });
  it('reports empty text as a parse problem', () => {
    expect(statusProblem('', null)).not.toBeNull();
  });
  it('reports torn JSON as a parse problem', () => {
    expect(statusProblem('{"state":"pa', null)).not.toBeNull();
  });
  it('reports a non-object', () => {
    expect(statusProblem('[1]', null)).toBe('not a JSON object');
    expect(statusProblem('null', null)).toBe('not a JSON object');
    expect(statusProblem('"x"', null)).toBe('not a JSON object');
  });
  it('reports an empty object as missing state (was accepted before a907f526; now intentionally a problem)', () => {
    expect(statusProblem('{}', null)).toBe('missing state');
  });
  it('reports an object without a state', () => {
    expect(statusProblem('{"sha":"abc"}', null)).not.toBeNull();
  });
});

describe('failingLocations', () => {
  it('shows the first e2e file:line with a (+N) count', () => {
    const s = status({ e2e: { code: 1, failing: ['tests/e2e/a.spec.ts:10', 'tests/e2e/b.spec.ts:5'] } });
    expect(failingLocations(s)).toBe('tests/e2e/a.spec.ts:10 (+1)');
  });
  it('falls back to detail lines and dedupes', () => {
    const s = status({ failure: { detail: ['', 'at src/core/x.ts:42 boom', 'again src/core/x.ts:42'], tail: [] } });
    expect(failingLocations(s)).toBe('src/core/x.ts:42');
  });
  it('returns null for a red without locations', () => {
    expect(failingLocations(status({ failed: ['lint'], failure: { detail: ['no location here'], tail: [] } }))).toBeNull();
  });
  it('returns null for a green status', () => {
    expect(failingLocations(status({ state: 'pass' }))).toBeNull();
  });
  it('ignores the failed list, even a malformed one', () => {
    expect(failingLocations(status({ failed: [null, 7, 'a.ts:1'] }))).toBeNull();
  });
  it('tolerates a non-string detail entry', () => {
    expect(failingLocations(status({ failure: { detail: [7, 'a/b.ts:3'], tail: [] } }))).toBe('a/b.ts:3');
  });
});
