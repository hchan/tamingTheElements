import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { exemptRedShas } from '../../tools/ci/nightly-pc-gate';

const base = join(process.cwd(), '.scratch', 'nightly-pc-gate-exempt-red-shas-test');
mkdirSync(base, { recursive: true });

/** Fresh directory under the worktree .scratch with the given raw pc-gate-status.json content (none = no file). */
function dirWith(raw?: string): string {
  const dir = mkdtempSync(join(base, 'case-'));
  if (raw !== undefined) writeFileSync(join(dir, 'pc-gate-status.json'), raw);
  return dir;
}
const status = (o: unknown): string => JSON.stringify(o);

describe('exemptRedShas', () => {
  it('returns an empty set for a missing file', () => {
    expect(exemptRedShas(dirWith())).toEqual(new Set());
  });
  it('returns an empty set for unparseable JSON', () => {
    expect(exemptRedShas(dirWith('{not json'))).toEqual(new Set());
  });
  it.each([['array', '[1]'], ['null', 'null'], ['number', '5'], ['string', '"abc"']])('returns an empty set for a non-object value (%s)', (_n, raw) => {
    expect(exemptRedShas(dirWith(raw))).toEqual(new Set());
  });
  it('returns an empty set when sha is missing or not a string', () => {
    expect(exemptRedShas(dirWith(status({ redClass: { verdict: 'flaky' } })))).toEqual(new Set());
    expect(exemptRedShas(dirWith(status({ sha: 5, redClass: { verdict: 'flaky' } })))).toEqual(new Set());
  });
  it('returns an empty set when redClass is missing or null', () => {
    expect(exemptRedShas(dirWith(status({ sha: 'abc123' })))).toEqual(new Set());
    expect(exemptRedShas(dirWith(status({ sha: 'abc123', redClass: null })))).toEqual(new Set());
    expect(exemptRedShas(dirWith(status({ sha: 'abc123', redClass: {} })))).toEqual(new Set());
  });
  it('returns an empty set when the verdict is not a string', () => {
    expect(exemptRedShas(dirWith(status({ sha: 'abc123', redClass: { verdict: 1 } })))).toEqual(new Set());
    expect(exemptRedShas(dirWith(status({ sha: 'abc123', redClass: { verdict: null } })))).toEqual(new Set());
  });
  it('does not exempt a real red', () => {
    expect(exemptRedShas(dirWith(status({ sha: 'abc123', redClass: { verdict: 'real' } })))).toEqual(new Set());
  });
  it('does not exempt an unknown verdict', () => {
    expect(exemptRedShas(dirWith(status({ sha: 'abc123', redClass: { verdict: 'FLAKY' } })))).toEqual(new Set());
  });
  it('exempts exactly the status sha for a flaky red', () => {
    const r = exemptRedShas(dirWith(status({ sha: 'abc123', redClass: { verdict: 'flaky' } })));
    expect(r).toEqual(new Set(['abc123']));
    expect(r.size).toBe(1);
  });
});
